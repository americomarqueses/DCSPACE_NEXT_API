import { event_status_code } from "@prisma/client";
import { prisma } from "@/lib/prisma";

function startOfWeek(date: Date) {
  const copy = new Date(date);
  const day = copy.getDay();
  const diff = copy.getDate() - day + (day === 0 ? -6 : 1);
  copy.setDate(diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function toDateLabel(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(value);
}

function toTimeLabel(start: Date, end: Date | null) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  if (!end) return formatter.format(start);
  return `${formatter.format(start)} - ${formatter.format(end)}`;
}

export async function buildAdminDashboardResponse() {
  const now = new Date();
  const weekStart = startOfWeek(now);

  const totalEventsDone = await prisma.event.count({
    where: {
      is_deleted: false,
      OR: [{ event_status_code: event_status_code.archived }, { event_date: { lt: now } }],
    },
  });

  const completedThisWeek = await prisma.event.count({
    where: {
      is_deleted: false,
      event_status_code: event_status_code.archived,
      updated_at: { gte: weekStart },
    },
  });

  const pendingApprovalItems = await prisma.event.findMany({
    where: {
      is_deleted: false,
      event_status_code: event_status_code.draft,
    },
    include: { school: true, course: true },
    take: 100,
  });

  const pendingApprovals = pendingApprovalItems.length;
  const pendingByOrganization = pendingApprovalItems.reduce<Record<string, number>>((acc, item) => {
    const name = item.school?.school_name ?? item.course?.course_name ?? "N/A";
    acc[name] = (acc[name] ?? 0) + 1;
    return acc;
  }, {});
  const top = Object.entries(pendingByOrganization).sort((a, b) => b[1] - a[1])[0];

  const attendanceRows = await prisma.attendance_record.findMany({
    where: { is_deleted: false },
    select: { event_id: true },
  });
  const totalAttendees = attendanceRows.length;
  const attendedEvents = new Set(attendanceRows.map((r) => r.event_id)).size;

  const certificatesIssued = await prisma.certificate.count({
    where: { is_deleted: false },
  });

  const queueItems = await prisma.certificate.findMany({
    where: {
      is_deleted: false,
      issued_at_utc: { gte: new Date(0) },
    },
    orderBy: { updated_at: "desc" },
    take: 10,
    include: { user: true, event: true },
  });

  const certificateQueue = queueItems.map((item) => ({
    name: `${item.user.first_name} ${item.user.last_name}`.trim(),
    event: item.event.event_name,
    attendancePercent: 100,
    status: "Ready" as const,
  }));

  const upcoming = await prisma.event.findMany({
    where: {
      is_deleted: false,
      event_date: { gte: now },
      event_status_code: { in: [event_status_code.published, event_status_code.draft] },
    },
    orderBy: { event_date: "asc" },
    take: 3,
    include: { school: true, course: true },
  });

  const upcomingEvents = upcoming.map((event) => {
    const start = event.event_date;
    const end = null;
    return {
      title: event.event_name,
      date: toDateLabel(start),
      time: toTimeLabel(start, end),
      school: event.school?.school_name ?? "N/A",
      participants: event.course?.course_name ?? "N/A",
      venue: event.venue_name,
    };
  });

  return {
    totalEventsDone,
    totalEventsDoneNote: `+${completedThisWeek} this week`,
    pendingApprovals,
    pendingApprovalsNote: top
      ? `${top[1]} events from ${top[0]}`
      : "No pending approvals",
    totalAttendees,
    totalAttendeesNote: `Across ${attendedEvents} Events`,
    certificatesIssued,
    certificateQueue,
    upcomingEvents,
  };
}
