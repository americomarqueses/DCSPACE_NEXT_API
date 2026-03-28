import { NextRequest, NextResponse } from "next/server";
import {
  deleteAdminUser,
  resetAdminUserPassword,
  toggleAdminUser,
  updateAdminUser,
} from "@/lib/admin/admin-users";
import { requireAdmin } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request);
    const { id } = await context.params;
    const body = await request.json();
    const action = body?.action ? String(body.action) : "edit";

    if (!id) {
      return jsonError("User id is required", 400);
    }

    if (action === "toggle") {
      const user = await toggleAdminUser(
        id,
        body.isActive === undefined ? undefined : Boolean(body.isActive),
      );
      return NextResponse.json(user);
    }

    if (action === "resetPassword") {
      const result = await resetAdminUserPassword(id);
      return NextResponse.json(result);
    }

    const updatedUser = await updateAdminUser(id, {
      ...(body.name !== undefined ? { name: String(body.name) } : {}),
      ...(body.email !== undefined ? { email: String(body.email) } : {}),
      ...(body.role !== undefined ? { role: String(body.role) } : {}),
      ...(body.organization !== undefined
        ? { organization: body.organization ? String(body.organization) : null }
        : {}),
      ...(body.studentId !== undefined
        ? { studentId: body.studentId ? String(body.studentId) : null }
        : {}),
      ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
    });

    return NextResponse.json(updatedUser);
  } catch (error) {
    if (error instanceof Error && error.name === "NotFoundError") {
      return jsonError(error.message, 404);
    }
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request);
    const { id } = await context.params;
    if (!id) {
      return jsonError("User id is required", 400);
    }
    const result = await deleteAdminUser(id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && error.name === "NotFoundError") {
      return jsonError(error.message, 404);
    }
    return handleApiError(error);
  }
}
