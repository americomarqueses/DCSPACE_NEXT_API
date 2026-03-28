import { NextRequest, NextResponse } from "next/server";
import { createAdminUser, listUsers } from "@/lib/admin/admin-users";
import { requireAdmin } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const sp = request.nextUrl.searchParams;
    const result = await listUsers({
      search: sp.get("search"),
      role: sp.get("role"),
      status: sp.get("status"),
      organization: sp.get("organization"),
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const created = await createAdminUser({
      name: String(body.name ?? ""),
      email: String(body.email ?? ""),
      role: String(body.role ?? "student"),
      organization: body.organization ?? null,
      studentId: body.studentId ?? null,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      password: body.password ? String(body.password) : undefined,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === "ValidationError") {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return handleApiError(error);
  }
}
