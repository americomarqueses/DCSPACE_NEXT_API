import { NextResponse } from "next/server";
import { NextRequest } from "next/server";
import { buildAdminDashboardResponse } from "@/lib/admin/admin-dashboard";
import { requireAdmin } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const body = await buildAdminDashboardResponse();
    return NextResponse.json(body);
  } catch (error) {
    return handleApiError(error);
  }
}
