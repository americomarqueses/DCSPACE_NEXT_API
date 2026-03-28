import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

export async function GET(request: NextRequest) {
  try {
    const auth = requireAuth(request);

    const records = await prisma.attendance_record.findMany({
      where: {
        is_deleted: false,
        ...(auth.role_code !== "admin" ? { user_id: auth.user_id } : {}),
      },
      include: {
        user: true,
        event: true,
        course: true,
      },
      orderBy: { updated_at: "desc" },
    });

    return NextResponse.json({ success: true, data: records });
  } catch (error) {
    return handleApiError(error);
  }
}
