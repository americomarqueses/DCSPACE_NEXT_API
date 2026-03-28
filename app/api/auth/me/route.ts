import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

/** Current user profile (no password hash). */
export async function GET(request: NextRequest) {
  try {
    const auth = requireAuth(request);

    const user = await prisma.user.findFirst({
      where: { user_id: auth.user_id, is_deleted: false },
      select: {
        user_id: true,
        email: true,
        first_name: true,
        last_name: true,
        role_code: true,
        profile_image: true,
        school_id: true,
        created_at: true,
        updated_at: true,
        school: true,
      },
    });

    if (!user) {
      return NextResponse.json({ success: false, message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    return handleApiError(error);
  }
}
