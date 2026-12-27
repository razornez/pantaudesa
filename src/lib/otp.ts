import bcrypt from "bcryptjs";
import { randomInt } from "crypto";
import { db } from "@/lib/db";

const OTP_EXPIRY_MINUTES = 10;
const OTP_RESEND_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_PER_HOUR = 5;
const HOUR_MS = 60 * 60 * 1000;

export function generateCode(): string {
  return String(randomInt(100000, 1000000)); // 6 digits
}

export async function createOtp(email: string, purpose: "REGISTER" | "RESET_PIN" | "UNFREEZE"): Promise<{
  code: string;
  canResendAt: Date;
}> {
  // Check if a recent OTP was already sent (throttle)
  const recent = await db.otpCode.findFirst({
    where: {
      email,
      purpose,
      usedAt:    null,
      expiresAt: { gt: new Date() },
      createdAt: { gt: new Date(Date.now() - OTP_RESEND_SECONDS * 1000) },
    },
  });

  if (recent) {
    const canResendAt = new Date(recent.createdAt.getTime() + OTP_RESEND_SECONDS * 1000);
    // Return a dummy code — actual code was already sent
    return { code: "", canResendAt };
  }

  // Every new code gives a guesser fresh attempts, so cap codes per hour too.
  const lastHour = await db.otpCode.findMany({
    where:   { email, purpose, createdAt: { gt: new Date(Date.now() - HOUR_MS) } },
    orderBy: { createdAt: "desc" },
    take:    OTP_MAX_PER_HOUR,
    select:  { createdAt: true },
  });
  if (lastHour.length >= OTP_MAX_PER_HOUR) {
    const oldest = lastHour[lastHour.length - 1].createdAt;
    return { code: "", canResendAt: new Date(oldest.getTime() + HOUR_MS) };
  }

  const code     = generateCode();
  const codeHash = await bcrypt.hash(code, 10);

  await db.otpCode.create({
    data: {
      email,
      codeHash,
      purpose,
      expiresAt: new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000),
    },
  });

  return { code, canResendAt: new Date(Date.now() + OTP_RESEND_SECONDS * 1000) };
}

export async function verifyOtp(
  email: string,
  code: string,
  purpose: "REGISTER" | "RESET_PIN" | "UNFREEZE"
): Promise<{ ok: boolean; error?: string }> {
  const record = await db.otpCode.findFirst({
    where: {
      email,
      purpose,
      usedAt:    null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!record) return { ok: false, error: "Kode tidak ditemukan atau sudah kedaluwarsa." };

  // Count the attempt before comparing, so parallel guesses cannot share one slot.
  const counted = await db.otpCode.updateMany({
    where: { id: record.id, usedAt: null, attempts: { lt: OTP_MAX_ATTEMPTS } },
    data:  { attempts: { increment: 1 } },
  });
  if (counted.count === 0) {
    return { ok: false, error: "Terlalu banyak percobaan. Minta kode baru." };
  }

  const match = await bcrypt.compare(code, record.codeHash);
  if (!match)  return { ok: false, error: "Kode salah. Periksa kembali email kamu." };

  const used = await db.otpCode.updateMany({
    where: { id: record.id, usedAt: null },
    data:  { usedAt: new Date() },
  });
  if (used.count === 0) return { ok: false, error: "Kode sudah dipakai. Minta kode baru." };
  return { ok: true };
}
