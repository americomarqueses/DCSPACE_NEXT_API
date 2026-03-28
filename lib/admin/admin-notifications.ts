import { event_status_code } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function buildAdminNotificationsFeed() {
  const [eventItems, reportItems] = await Promise.all([
    prisma.event.findMany({
      where: {
        is_deleted: false,
        event_status_code: { in: [event_status_code.draft, event_status_code.published] },
      },
      include: {
        organizer: true,
        school: true,
        course: true,
      },
      orderBy: { created_at: "desc" },
      take: 25,
    }),
    prisma.incident_report.findMany({
      where: { is_deleted: false },
      include: {
        event: true,
        reporter: true,
        assignee: true,
      },
      orderBy: { created_at: "desc" },
      take: 25,
    }),
  ]);

  const feed = [
    ...eventItems.map((item) => ({
      type: "event" as const,
      title: item.event_name,
      organizer: `${item.organizer.first_name} ${item.organizer.last_name}`.trim(),
      organization: item.course?.course_name ?? "N/A",
      school: item.school?.school_name ?? "N/A",
    })),
    ...reportItems.map((item) => ({
      type: "report" as const,
      reportType: item.report_type_code,
      event: item.event.event_name,
      reporter: `${item.reporter.first_name} ${item.reporter.last_name}`.trim(),
      organizer: item.assignee
        ? `${item.assignee.first_name} ${item.assignee.last_name}`.trim()
        : "Unassigned",
    })),
  ];

  return { feed };
}
