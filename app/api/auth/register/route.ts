import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { user_role_code } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { signToken } from "@/lib/auth";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  role_code: z.enum(["faculty", "student"]).default("student"),
  school_id: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = bodySchema.parse(await request.json());
    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) {
      return NextResponse.json({ success: false, message: "Email already exists" }, { status: 409 });
    }

    const password_hash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: {
        email: body.email,
        password_hash,
        first_name: body.first_name,
        last_name: body.last_name,
        role_code: body.role_code === "faculty" ? user_role_code.faculty : user_role_code.student,
        school_id: body.school_id,
        created_by: "self-register",
        updated_by: "self-register",
      },
    });

    const token = signToken({
      user_id: user.user_id,
      email: user.email,
      role_code: user.role_code,
    });

    return NextResponse.json({
      success: true,
      data: {
        token,
        user: {
          user_id: user.user_id,
          email: user.email,
          first_name: user.first_name,
          last_name: user.last_name,
          role_code: user.role_code,
        },
      },
    });
  } catch {
    return NextResponse.json({ success: false, message: "Bad request" }, { status: 400 });
  }
}
