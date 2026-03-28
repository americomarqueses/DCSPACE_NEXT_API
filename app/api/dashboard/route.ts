import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

export async function GET(request: NextRequest) {
  try {
    requireAuth(request);

    const latest = await prisma.dashboard_snapshot.findFirst({
      where: { snapshot_code: "latest", is_deleted: false },
      orderBy: { created_at: "desc" },
    });

    const upcomingEvents = await prisma.event.findMany({
      where: { is_deleted: false },
      orderBy: { event_date: "asc" },
      take: 5,
    });

    return NextResponse.json({
      success: true,
      data: {
        metrics: latest,
        upcoming_events: upcomingEvents,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
