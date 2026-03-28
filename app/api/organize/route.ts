import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ForbiddenError, requireAuth } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";
import {
  ASSET_FORM_FIELDS,
  createDraftEvent,
  persistEventAssets,
  type CreateEventInput,
} from "@/lib/organize-event";

const organizeSchema = z
  .object({
    event_name: z.string().min(3),
    event_description: z.string().optional(),
    event_date: z.string(),
    venue_name: z.string().min(2),
    event_type_code: z.string().min(2),
    organizer_user_id: z.string().min(8),
    school_id: z.string().min(8).optional(),
    course_id: z.string().min(8).optional(),
    school_code: z.string().min(1).optional(),
    course_code: z.string().min(1).optional(),
    start_time: z.string(),
    end_time: z.string(),
    minimum_attendance_minutes: z.number().int().min(0),
  })
  .refine(
    (d) =>
      (Boolean(d.school_id) && Boolean(d.course_id)) ||
      (Boolean(d.school_code?.trim()) && Boolean(d.course_code?.trim())),
    { message: "Provide school_id and course_id, or school_code and course_code" },
  );

function parseMinAttendanceText(s: string): number {
  const t = s.trim().toLowerCase();
  if (/none|^0\s*$|tba/.test(t)) return 0;
  const hour = t.match(/(\d+)\s*hours?/);
  if (hour) return parseInt(hour[1], 10) * 60;
  const min = t.match(/(\d+)\s*min/);
  if (min) return parseInt(min[1], 10);
  const d = t.match(/\d+/);
  return d ? parseInt(d[0], 10) : 0;
}

function normalizeEventTypeCode(raw: string): string {
  const t = raw.trim().toLowerCase().replace(/\s+/g, "_");
  return t.length >= 2 ? t : "event";
}

async function resolveSchoolCourseIds(body: {
  school_id?: string;
  course_id?: string;
  school_code?: string;
  course_code?: string;
}): Promise<{ schoolId: string; courseId: string } | NextResponse> {
  let schoolId = body.school_id ?? "";
  let courseId = body.course_id ?? "";

  if (body.school_code?.trim()) {
    const school = await prisma.school.findFirst({
      where: { school_code: body.school_code.trim().toUpperCase(), is_deleted: false },
    });
    if (!school) {
      return NextResponse.json({ success: false, message: "Unknown school_code" }, { status: 400 });
    }
    schoolId = school.school_id;
  }

  if (body.course_code?.trim()) {
    const course = await prisma.course.findFirst({
      where: { course_code: body.course_code.trim().toUpperCase(), is_deleted: false },
    });
    if (!course) {
      return NextResponse.json({ success: false, message: "Unknown course_code" }, { status: 400 });
    }
    courseId = course.course_id;
    if (schoolId && course.school_id !== schoolId) {
      return NextResponse.json(
        { success: false, message: "course_code does not belong to the selected school" },
        { status: 400 },
      );
    }
    if (!schoolId) {
      schoolId = course.school_id;
    }
  }

  if (!schoolId || !courseId) {
    return NextResponse.json(
      { success: false, message: "school and course could not be resolved" },
      { status: 400 },
    );
  }

  return { schoolId, courseId };
}

export async function POST(request: NextRequest) {
  try {
    const auth = requireAuth(request);
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();

      const event_name = String(form.get("event_name") ?? "").trim();
      const event_date = String(form.get("event_date") ?? "").trim();
      const venue_name = String(form.get("venue") ?? "").trim();
      const start_time = String(form.get("start_time") ?? "").trim();
      const end_time = String(form.get("end_time") ?? "").trim();
      const event_type_raw = String(form.get("event_type") ?? "").trim();
      const min_attendance = String(form.get("min_attendance") ?? "");
      const desc = String(form.get("course_organizer_combined") ?? "").trim();
      const organizer_user_id = String(form.get("organizer_user_id") ?? "").trim();
      const school_code = String(form.get("school_code") ?? "").trim();
      const course_code = String(form.get("course_code") ?? "").trim();

      if (auth.role_code !== "admin" && organizer_user_id !== auth.user_id) {
        throw new ForbiddenError("organizer_user_id must match authenticated user");
      }

      const resolved = await resolveSchoolCourseIds({
        school_code: school_code || undefined,
        course_code: course_code || undefined,
      });
      if (resolved instanceof NextResponse) return resolved;
      const { schoolId, courseId } = resolved;

      const input: CreateEventInput = {
        event_name,
        event_description: desc || undefined,
        event_date,
        venue_name,
        event_type_code: normalizeEventTypeCode(event_type_raw),
        organizer_user_id,
        school_id: schoolId,
        course_id: courseId,
        start_time,
        end_time,
        minimum_attendance_minutes: parseMinAttendanceText(min_attendance),
      };

      if (input.event_name.length < 3 || input.venue_name.length < 2) {
        return NextResponse.json(
          { success: false, message: "event_name and venue are required" },
          { status: 400 },
        );
      }

      const created = await createDraftEvent(input);

      const files = new Map<string, File>();
      for (const { field } of ASSET_FORM_FIELDS) {
        const v = form.get(field);
        if (v instanceof File && v.size > 0) {
          files.set(field, v);
        }
      }

      let assets: { asset_type_code: string; asset_url: string }[] = [];
      if (files.size > 0) {
        assets = await persistEventAssets(created.event_id, files, organizer_user_id);
      }

      const withAssets = await prisma.event.findFirst({
        where: { event_id: created.event_id },
        include: { assets: true },
      });

      return NextResponse.json(
        { success: true, data: { event: withAssets ?? created, assets } },
        { status: 201 },
      );
    }

    const body = organizeSchema.parse(await request.json());

    if (auth.role_code !== "admin" && body.organizer_user_id !== auth.user_id) {
      throw new ForbiddenError("organizer_user_id must match authenticated user");
    }

    const resolved = await resolveSchoolCourseIds({
      school_id: body.school_id,
      course_id: body.course_id,
      school_code: body.school_code,
      course_code: body.course_code,
    });
    if (resolved instanceof NextResponse) return resolved;
    const { schoolId, courseId } = resolved;

    const created = await createDraftEvent({
      event_name: body.event_name,
      event_description: body.event_description,
      event_date: body.event_date,
      venue_name: body.venue_name,
      event_type_code: body.event_type_code,
      organizer_user_id: body.organizer_user_id,
      school_id: schoolId,
      course_id: courseId,
      start_time: body.start_time,
      end_time: body.end_time,
      minimum_attendance_minutes: body.minimum_attendance_minutes,
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
