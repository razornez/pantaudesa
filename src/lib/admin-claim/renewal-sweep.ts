import { db } from "@/lib/db";
import { writeAuditEvent } from "@/lib/admin-claim/audit";
import { AUDIT_EVENT } from "@/lib/admin-claim/audit-events";
import {
  RENEWAL_FINAL_REMINDER_DAYS,
  RENEWAL_REMINDER_DAYS,
  daysUntilRenewal,
} from "@/lib/admin-claim/renewal";
import { sendRenewalExpiredEmail, sendRenewalReminderEmail } from "@/lib/email/admin-claim-email";
import { createNotification, NOTIF_TYPE } from "@/lib/notifications/create-notification";

const DAY_MS = 86_400_000;
const MAX_PER_RUN = 200;

const MEMBER_SELECT = {
  id: true,
  userId: true,
  desaId: true,
  renewalDueAt: true,
  desa: { select: { nama: true } },
  user: { select: { email: true } },
} as const;

export interface SweepActor {
  actorUserId?: string;
  actorRole: "INTERNAL_ADMIN" | "SYSTEM";
  ipAddress?: string;
  userAgent?: string;
}

/** Ends access of every VERIFIED admin whose renewal date has passed. Safe to repeat. */
export async function expireOverdueMembers(actor: SweepActor, now = new Date()) {
  const overdue = await db.desaAdminMember.findMany({
    where: { status: "VERIFIED", renewalDueAt: { lt: now, not: null } },
    select: MEMBER_SELECT,
    take: MAX_PER_RUN,
  });

  let expired = 0;
  const failures: Array<{ memberId: string; reason: string }> = [];

  for (const member of overdue) {
    try {
      // Same conditions again: a renewal approved a moment ago must not be undone.
      const updated = await db.desaAdminMember.updateMany({
        where: { id: member.id, status: "VERIFIED", renewalDueAt: { lt: now } },
        data: {
          status: "EXPIRED",
          revokedAt: now,
          revokedReason: "Renewal not completed before due date",
          updatedAt: now,
        },
      });
      if (updated.count === 0) continue;

      const emailResult = await sendRenewalExpiredEmail({
        toEmail: member.user.email,
        desaName: member.desa.nama,
        reason: "Perpanjangan verifikasi tidak diselesaikan sebelum tanggal jatuh tempo",
      });

      await writeAuditEvent({
        eventType: AUDIT_EVENT.RENEWAL_EXPIRED,
        ...actor,
        desaId: member.desaId,
        targetUserId: member.userId,
        entityType: "DesaAdminMember",
        entityId: member.id,
        previousStatus: "VERIFIED",
        nextStatus: "EXPIRED",
        metadata: {
          renewalDueAt: member.renewalDueAt?.toISOString() ?? null,
          sweepRunAt: now.toISOString(),
          emailSent: emailResult.ok,
          emailError: emailResult.ok ? undefined : emailResult.code,
          desaName: member.desa.nama,
          userEmail: member.user.email,
        },
      });
      expired++;
    } catch (e) {
      failures.push({ memberId: member.id, reason: e instanceof Error ? e.message : String(e) });
    }
  }

  return { candidates: overdue.length, expired, failures };
}

/** Reminds once when 30 days are left and once when 7 days are left. */
export async function sendRenewalReminders(actor: SweepActor, now = new Date()) {
  const dueSoon = await db.desaAdminMember.findMany({
    where: {
      status: "VERIFIED",
      renewalDueAt: { gte: now, lte: new Date(now.getTime() + RENEWAL_REMINDER_DAYS * DAY_MS) },
    },
    select: MEMBER_SELECT,
    orderBy: { renewalDueAt: "asc" },
    take: MAX_PER_RUN,
  });

  let reminded = 0;
  for (const member of dueSoon) {
    const dueAt = member.renewalDueAt!;
    const daysRemaining = daysUntilRenewal(dueAt, now)!;
    const stageDays = daysRemaining <= RENEWAL_FINAL_REMINDER_DAYS ? RENEWAL_FINAL_REMINDER_DAYS : RENEWAL_REMINDER_DAYS;

    const alreadySent = await db.adminDesaNotification.findFirst({
      where: {
        userId: member.userId,
        desaId: member.desaId,
        type: NOTIF_TYPE.RENEWAL_REMINDER,
        createdAt: { gte: new Date(dueAt.getTime() - stageDays * DAY_MS) },
      },
      select: { id: true },
    });
    if (alreadySent) continue;

    const emailResult = await sendRenewalReminderEmail({
      toEmail: member.user.email,
      desaName: member.desa.nama,
      renewalDueAt: dueAt,
      daysRemaining,
    });
    if (!emailResult.ok) continue; // not recorded, so the next run tries again

    await createNotification({
      userId: member.userId,
      desaId: member.desaId,
      type: NOTIF_TYPE.RENEWAL_REMINDER,
      title: "Masa berlaku Admin Desa hampir habis",
      body: `Verifikasi Admin Desa ${member.desa.nama} berakhir dalam ${daysRemaining} hari. Hubungi admin PantauDesa untuk perpanjangan.`,
      metadata: { daysRemaining },
    });
    await writeAuditEvent({
      eventType: AUDIT_EVENT.RENEWAL_REMINDER_SENT,
      ...actor,
      desaId: member.desaId,
      targetUserId: member.userId,
      entityType: "DesaAdminMember",
      entityId: member.id,
      metadata: { daysRemaining },
    });
    reminded++;
  }
  return { reminded };
}
