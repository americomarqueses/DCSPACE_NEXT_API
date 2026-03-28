import { NextRequest, NextResponse } from "next/server";
import { event_status_code } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

type Params = { params: Promise<{ event_id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const auth = requireAuth(request);
    const { event_id } = await params;

    const base = await prisma.event.findFirst({
      where: { event_id, is_deleted: false },
      include: {
        school: true,
        course: true,
        organizer: true,
        assets: true,
      },
    });

    if (!base) {
      return NextResponse.json({ success: false, message: "Event not found" }, { status: 404 });
    }

    const isAdmin = auth.role_code === "admin";
    const isOrganizer = base.organizer_user_id === auth.user_id;
    if (
      !isAdmin &&
      base.event_status_code !== event_status_code.published &&
      !isOrganizer
    ) {
      return NextResponse.json({ success: false, message: "Event not found" }, { status: 404 });
    }

    const attendanceWhere =
      isAdmin || isOrganizer
        ? { is_deleted: false }
        : { is_deleted: false, user_id: auth.user_id };

    const certWhere =
      isAdmin || isOrganizer
        ? { is_deleted: false }
        : { is_deleted: false, user_id: auth.user_id };

    const event = await prisma.event.findFirst({
      where: { event_id, is_deleted: false },
      include: {
        school: true,
        course: true,
        organizer: true,
        assets: true,
        attendance_records: {
          where: attendanceWhere,
          include: { user: true, course: true },
        },
        certificates: {
          where: certWhere,
          include: { user: true, template: true, course: true },
        },
      },
    });

    if (!event) {
      return NextResponse.json({ success: false, message: "Event not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: event });
  } catch (error) {
    return handleApiError(error);
  }
}
