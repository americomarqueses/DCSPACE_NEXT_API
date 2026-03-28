import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { event_status_code } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const MAX_FILE_BYTES = 15 * 1024 * 1024;

export const ASSET_FORM_FIELDS = [
  { field: "poster", asset_type_code: "poster_pubmat" },
  { field: "registration", asset_type_code: "registration_form" },
  { field: "survey", asset_type_code: "survey_form" },
  { field: "certificate_template", asset_type_code: "e_certificate_template" },
] as const;

export type CreateEventInput = {
  event_name: string;
  event_description?: string;
  event_date: string;
  venue_name: string;
  event_type_code: string;
  organizer_user_id: string;
  school_id: string;
  course_id: string;
  start_time: string;
  end_time: string;
  minimum_attendance_minutes: number;
};

export function minutesBetween(start: string, end: string): number {
  const [sh, sm = "0"] = start.trim().split(":");
  const [eh, em = "0"] = end.trim().split(":");
  const s = parseInt(sh, 10) * 60 + parseInt(sm, 10);
  const e = parseInt(eh, 10) * 60 + parseInt(em, 10);
  if (Number.isNaN(s) || Number.isNaN(e)) return 0;
  return Math.max(0, e - s);
}

export async function createDraftEvent(input: CreateEventInput) {
  const total_duration_minutes = minutesBetween(input.start_time, input.end_time);

  return prisma.event.create({
    data: {
      reference_code: `EVT-${Date.now()}`,
      event_name: input.event_name,
      event_description: input.event_description,
      event_date: new Date(input.event_date),
      venue_name: input.venue_name,
      event_type_code: input.event_type_code,
      event_status_code: event_status_code.draft,
      organizer_user_id: input.organizer_user_id,
      school_id: input.school_id,
      course_id: input.course_id,
      start_time: input.start_time,
      end_time: input.end_time,
      total_duration_minutes,
      minimum_attendance_minutes: input.minimum_attendance_minutes,
      created_by: input.organizer_user_id,
      updated_by: input.organizer_user_id,
    },
  });
}

function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]+/g, "_");
  return base.length > 0 ? base.slice(0, 180) : "file";
}

export async function persistEventAssets(
  event_id: string,
  files: Map<string, File>,
  created_by: string,
) {
  const uploadRoot = path.join(process.cwd(), "public", "uploads", "event-assets", event_id);
  await mkdir(uploadRoot, { recursive: true });

  const created: { asset_type_code: string; asset_url: string }[] = [];

  for (const { field, asset_type_code } of ASSET_FORM_FIELDS) {
    const file = files.get(field);
    if (!file || !(file instanceof File) || file.size === 0) continue;
    if (file.size > MAX_FILE_BYTES) {
      throw new Error(`File too large: ${field} (max ${MAX_FILE_BYTES / 1024 / 1024}MB)`);
    }

    const safeName = `${Date.now()}-${sanitizeFilename(file.name)}`;
    const diskPath = path.join(uploadRoot, safeName);
    const buf = Buffer.from(await file.arrayBuffer());
    await writeFile(diskPath, buf);

    const publicPath = `/uploads/event-assets/${event_id}/${safeName}`;

    await prisma.event_asset.create({
      data: {
        event_id,
        asset_type_code,
        asset_url: publicPath,
        created_by,
        updated_by: created_by,
      },
    });

    created.push({ asset_type_code, asset_url: publicPath });
  }

  return created;
}
