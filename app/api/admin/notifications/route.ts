import { NextResponse } from "next/server";
import { NextRequest } from "next/server";
import { buildAdminNotificationsFeed } from "@/lib/admin/admin-notifications";
import { requireAdmin } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const data = await buildAdminNotificationsFeed();
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
