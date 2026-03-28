import { NextRequest, NextResponse } from "next/server";
import { event_status_code } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

export async function GET(request: NextRequest) {
  try {
    const auth = requireAuth(request);

    const where =
      auth.role_code === "admin"
        ? { is_deleted: false }
        : {
            is_deleted: false,
            OR: [
              { event_status_code: event_status_code.published },
              { organizer_user_id: auth.user_id },
            ],
          };

    const events = await prisma.event.findMany({
      where,
      include: {
        school: true,
        course: true,
        organizer: true,
        assets: true,
      },
      orderBy: { event_date: "desc" },
    });

    return NextResponse.json({ success: true, data: events });
  } catch (error) {
    return handleApiError(error);
  }
}
