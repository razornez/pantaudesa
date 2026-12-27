import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: null as { user: { id: string } } | null,
  author: { id: "u1", nama: null as string | null, username: null as string | null, email: "budi@example.id" },
  notifications: vi.fn(async () => undefined),
}));

vi.mock("@/lib/auth", () => ({ auth: async () => mocks.session }));
vi.mock("@/lib/notifications/create-notification", () => ({
  createNotifications: mocks.notifications,
  NOTIF_TYPE: { VOICE_CREATED: "VOICE_CREATED", VOICE_REPLY_CREATED: "VOICE_REPLY_CREATED" },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    desa: { findFirst: async () => ({ id: "d1", slug: "desa-1", nama: "Desa", kabupaten: "Kab" }) },
    desaAdminMember: {
      findFirst: async () => ({ id: "m1", status: "VERIFIED" }),
      findMany: async () => [{ userId: "admin" }],
    },
    voiceHelpful: { count: async () => 0 },
    voice: {
      count: async () => 1,
      findUnique: async () => ({ id: "v1", desaId: "d1", authorId: "other" }),
      create: async ({ data }: { data: Record<string, unknown> }) => ({
        id: "v1", createdAt: new Date(), resolvedAt: null, status: "OPEN", votes: [], helpfuls: [], replies: [],
        ...data, author: data.authorId ? mocks.author : null,
      }),
    },
    voiceReply: {
      create: async ({ data }: { data: Record<string, unknown> }) => ({
        id: "r1", createdAt: new Date(), ...data, author: data.authorId ? mocks.author : null,
      }),
    },
  },
}));

import { POST as postVoice } from "@/app/api/voices/route";
import { POST as postReply } from "@/app/api/voices/[id]/replies/route";

const request = (body: unknown) => new Request("http://test/api", { method: "POST", body: JSON.stringify(body) });
const voice = (isAnon?: boolean) =>
  postVoice(request({ desaId: "d1", category: "anggaran", text: "Jalan desa rusak parah", isAnon })).then((r) => r.json());
const reply = (isAnon?: boolean) =>
  postReply(request({ text: "Setuju sekali", isAnon }), { params: Promise.resolve({ id: "v1" }) }).then((r) => r.json());

beforeEach(() => {
  mocks.session = { user: { id: "u1" } };
  mocks.author.nama = "Budi";
  mocks.notifications.mockClear();
});

describe("anonymous voices", () => {
  it("keeps a signed-in author hidden when they choose anonymous", async () => {
    const saved = await voice(true);
    expect(saved).toMatchObject({ isAnon: true, author: "Anonim", authorId: null, authorIsAdminDesa: false });
    await vi.waitFor(() => expect(mocks.notifications).toHaveBeenCalled());
    expect(JSON.stringify(mocks.notifications.mock.calls)).not.toMatch(/Budi|u1/);
  });

  it("shows the name when they do not", async () => {
    expect(await voice(false)).toMatchObject({ isAnon: false, author: "Budi", authorId: "u1" });
  });

  it("never publishes an email address", async () => {
    mocks.author.nama = null;
    expect(JSON.stringify([await voice(false), await reply(false)])).not.toContain("@");
  });

  it("treats visitors without a session as anonymous", async () => {
    mocks.session = null;
    expect(await voice(false)).toMatchObject({ isAnon: true, author: "Anonim" });
  });

  it("hides the author and official badge of an anonymous reply", async () => {
    expect(await reply(true)).toMatchObject({ isAnon: true, author: "Anonim", isOfficialDesa: false });
    await vi.waitFor(() => expect(mocks.notifications).toHaveBeenCalled());
    expect(JSON.stringify(mocks.notifications.mock.calls)).not.toMatch(/Budi|u1/);
    expect(await reply(false)).toMatchObject({ isAnon: false, author: "Budi", isOfficialDesa: true });
  });
});
