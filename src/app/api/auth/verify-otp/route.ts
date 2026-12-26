import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyOtp } from "@/lib/otp";
import { hashPin } from "@/lib/pin";
import { handleApiError } from "@/lib/api-error";

// POST /api/auth/verify-otp
// Finishes registration: the right code activates the account with the PIN sent along.
export async function POST(req: Request) {
  try {
    const { email, code, purpose, pin } = await req.json();

    if (!email || !code || !purpose) {
      return NextResponse.json({ error: "Data tidak lengkap." }, { status: 400 });
    }

    if (purpose === "REGISTER" && !/^\d{6}$/.test(pin ?? "")) {
      return NextResponse.json({ error: "PIN harus 6 digit angka." }, { status: 400 });
    }

    const result = await verifyOtp(email.toLowerCase().trim(), code, purpose);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    if (purpose === "REGISTER") {
      const activated = await db.user.updateMany({
        where: { email: email.toLowerCase().trim(), emailVerified: null },
        data:  { emailVerified: new Date(), pinHash: await hashPin(pin), pinAttempts: 0, pinLockedUntil: null },
      });
      if (activated.count === 0) {
        return NextResponse.json({ error: "Akun ini sudah aktif. Silakan masuk." }, { status: 409 });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "POST /api/auth/verify-otp");
  }
}
