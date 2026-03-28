import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

export async function GET(request: NextRequest) {
  try {
    const auth = requireAuth(request);

    const certificates = await prisma.certificate.findMany({
      where: {
        is_deleted: false,
        ...(auth.role_code !== "admin" ? { user_id: auth.user_id } : {}),
      },
      include: {
        user: true,
        event: true,
        template: true,
        course: true,
      },
      orderBy: { issued_at_utc: "desc" },
    });

    return NextResponse.json({ success: true, data: certificates });
  } catch (error) {
    return handleApiError(error);
  }
}
