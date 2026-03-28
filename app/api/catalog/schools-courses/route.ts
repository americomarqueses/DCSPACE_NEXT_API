import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/require-auth";
import { handleApiError } from "@/lib/api-errors";

/** Lists schools and courses for organize form resolution (IDs + codes). */
export async function GET(request: NextRequest) {
  try {
    requireAuth(request);

    const schools = await prisma.school.findMany({
      where: { is_deleted: false },
      orderBy: { school_name: "asc" },
      include: {
        courses: {
          where: { is_deleted: false },
          orderBy: { course_name: "asc" },
          select: {
            course_id: true,
            course_code: true,
            course_name: true,
            school_id: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: schools });
  } catch (error) {
    return handleApiError(error);
  }
}
