import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ForbiddenError, requireAuth } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

function isValidObjectId(value: string) {
  return OBJECT_ID_REGEX.test(value);
}

function assertUserScope(authUserId: string, targetUserId: string, role: string) {
  if (role === "admin") return;
  if (authUserId !== targetUserId) throw new ForbiddenError("Cannot access another user's bookmarks");
}

export async function GET(request: NextRequest) {
  try {
    const auth = requireAuth(request);
    const userId = request.nextUrl.searchParams.get("user_id");
    if (!userId || !isValidObjectId(userId)) {
      return NextResponse.json(
        { success: false, error: "user_id is required and must be a valid id" },
        { status: 400 },
      );
    }
    assertUserScope(auth.user_id, userId, auth.role_code);

    const rows = await prisma.event_bookmark.findMany({
      where: { user_id: userId, is_deleted: false },
      select: { event_id: true },
    });

    return NextResponse.json({ success: true, data: rows.map((r) => r.event_id) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = requireAuth(request);
    let body: { user_id?: string; event_id?: string };
    try {
      body = (await request.json()) as { user_id?: string; event_id?: string };
    } catch {
      return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 });
    }

    const { user_id: userId, event_id: eventId } = body;
    if (!userId || !eventId || !isValidObjectId(userId) || !isValidObjectId(eventId)) {
      return NextResponse.json({ success: false, error: "user_id and event_id are required" }, { status: 400 });
    }
    assertUserScope(auth.user_id, userId, auth.role_code);

    const [eventRow, userRow] = await Promise.all([
      prisma.event.findFirst({ where: { event_id: eventId, is_deleted: false } }),
      prisma.user.findFirst({ where: { user_id: userId, is_deleted: false } }),
    ]);
    if (!eventRow) {
      return NextResponse.json({ success: false, error: "Event not found" }, { status: 404 });
    }
    if (!userRow) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    const existing = await prisma.event_bookmark.findFirst({
      where: { event_id: eventId, user_id: userId },
    });

    if (existing) {
      if (existing.is_deleted) {
        await prisma.event_bookmark.update({
          where: { event_bookmark_id: existing.event_bookmark_id },
          data: { is_deleted: false, updated_at: new Date() },
        });
      }
      return NextResponse.json({ success: true, data: { event_id: eventId } });
    }

    await prisma.event_bookmark.create({
      data: {
        event_id: eventId,
        user_id: userId,
      },
    });

    return NextResponse.json({ success: true, data: { event_id: eventId } });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = requireAuth(request);
    let body: { user_id?: string; event_id?: string };
    try {
      body = (await request.json()) as { user_id?: string; event_id?: string };
    } catch {
      return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 });
    }

    const { user_id: userId, event_id: eventId } = body;
    if (!userId || !eventId || !isValidObjectId(userId) || !isValidObjectId(eventId)) {
      return NextResponse.json({ success: false, error: "user_id and event_id are required" }, { status: 400 });
    }
    assertUserScope(auth.user_id, userId, auth.role_code);

    await prisma.event_bookmark.updateMany({
      where: { user_id: userId, event_id: eventId, is_deleted: false },
      data: { is_deleted: true, updated_at: new Date() },
    });

    return NextResponse.json({ success: true, data: { event_id: eventId } });
  } catch (error) {
    return handleApiError(error);
  }
}
