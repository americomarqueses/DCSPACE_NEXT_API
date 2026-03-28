import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Lists non-sensitive user fields for local QA. Only active when NODE_ENV === 'development'
 * (e.g. `next dev`). Disabled for `next start` production.
 */
export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ success: false, message: "Not available" }, { status: 403 });
  }

  try {
    const users = await prisma.user.findMany({
      where: { is_deleted: false },
      select: {
        email: true,
        first_name: true,
        last_name: true,
        role_code: true,
      },
      orderBy: { email: "asc" },
      take: 50,
    });

    const password_hint = process.env.DEV_LOGIN_PASSWORD_HINT?.trim() || null;

    return NextResponse.json({
      success: true,
      data: { users, password_hint },
    });
  } catch (err) {
    console.error("[dev/login-hints] database error:", err);
    return NextResponse.json(
      {
        success: false,
        message:
          "Could not reach MongoDB. Check DATABASE_URL, Atlas Network Access (IP allowlist), VPN/firewall, and that the cluster is running.",
      },
      { status: 503 },
    );
  }
}
