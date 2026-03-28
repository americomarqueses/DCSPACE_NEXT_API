import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { user_role_code } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ListUsersQuery = {
  search?: string | null;
  role?: string | null;
  status?: string | null;
  organization?: string | null;
};

function normalizeFilter(value: string | null | undefined) {
  if (!value) return undefined;
  const cleaned = value.trim();
  if (!cleaned) return undefined;
  if (cleaned === "All Roles" || cleaned === "All Statuses" || cleaned === "All Organization") {
    return undefined;
  }
  return cleaned;
}

function mapUser(u: {
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  role_code: user_role_code;
  is_deleted: boolean;
  school?: { school_name: string } | null;
}) {
  return {
    id: u.user_id,
    name: `${u.first_name} ${u.last_name}`.trim(),
    email: u.email,
    role: u.role_code,
    status: u.is_deleted ? "inactive" : "active",
    organization: u.school != null ? u.school.school_name : "Unassigned",
    studentId: null as string | null,
    createdAt: null as string | null,
    updatedAt: null as string | null,
  };
}

export async function listUsers(params: ListUsersQuery) {
  const search = normalizeFilter(params.search);
  const role = normalizeFilter(params.role);
  const status = normalizeFilter(params.status);
  const organization = normalizeFilter(params.organization);

  const whereParts: object[] = [];

  if (search) {
    whereParts.push({
      OR: [
        { first_name: { contains: search, mode: "insensitive" as const } },
        { last_name: { contains: search, mode: "insensitive" as const } },
        { email: { contains: search, mode: "insensitive" as const } },
      ],
    });
  }

  if (role) {
    whereParts.push({
      role_code: role as user_role_code,
    });
  }

  if (status) {
    whereParts.push({
      is_deleted: status.toLowerCase() !== "active",
    });
  }

  if (organization) {
    whereParts.push({
      school: {
        school_name: { contains: organization, mode: "insensitive" },
      },
    });
  }

  const where = whereParts.length > 0 ? { AND: whereParts } : {};

  const users = await prisma.user.findMany({
    where,
    include: { school: true },
    orderBy: { created_at: "desc" },
  });

  return {
    users: users.map(mapUser),
    total: users.length,
  };
}

export async function createAdminUser(input: {
  name: string;
  email: string;
  role: string;
  organization?: string | null;
  studentId?: string | null;
  isActive?: boolean;
  password?: string;
}) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    const err = new Error("A user with that email already exists");
    err.name = "ValidationError";
    throw err;
  }

  const parts = input.name.trim().split(/\s+/);
  const first_name = parts[0] ?? "User";
  const last_name = parts.slice(1).join(" ") || first_name;

  let school_id: string | undefined;
  if (input.organization) {
    const school = await prisma.school.findFirst({
      where: {
        school_name: { contains: input.organization, mode: "insensitive" },
        is_deleted: false,
      },
    });
    if (school) school_id = school.school_id;
  }

  const roleLower = input.role.toLowerCase();
  const role_code =
    roleLower === "admin"
      ? user_role_code.admin
      : roleLower === "faculty"
        ? user_role_code.faculty
        : user_role_code.student;

  const password_hash = await bcrypt.hash(input.password ?? "ChangeMe123!", 10);

  const user = await prisma.user.create({
    data: {
      email: input.email,
      first_name,
      last_name,
      role_code,
      password_hash,
      school_id,
      is_deleted: input.isActive === false,
      created_by: "admin",
      updated_by: "admin",
    },
    include: { school: true },
  });

  return mapUser(user);
}

export async function updateAdminUser(
  id: string,
  input: Partial<{
    name: string;
    email: string;
    role: string;
    organization: string | null;
    studentId: string | null;
    isActive: boolean;
  }>,
) {
  const existing = await prisma.user.findUnique({
    where: { user_id: id },
    include: { school: true },
  });
  if (!existing) {
    const err = new Error("User not found");
    err.name = "NotFoundError";
    throw err;
  }

  let school_id: string | null | undefined = undefined;
  if (input.organization !== undefined) {
    if (!input.organization) {
      school_id = null;
    } else {
      const school = await prisma.school.findFirst({
        where: {
          school_name: { contains: input.organization, mode: "insensitive" },
          is_deleted: false,
        },
      });
      school_id = school?.school_id ?? null;
    }
  }

  let role_code: user_role_code | undefined;
  if (input.role !== undefined) {
    const r = input.role.toLowerCase();
    role_code =
      r === "admin"
        ? user_role_code.admin
        : r === "faculty"
          ? user_role_code.faculty
          : user_role_code.student;
  }

  const nameParts = input.name?.trim().split(/\s+/);
  const first_name = nameParts ? nameParts[0] ?? existing.first_name : undefined;
  const last_name = nameParts
    ? nameParts.slice(1).join(" ") || first_name || existing.last_name
    : undefined;

  const user = await prisma.user.update({
    where: { user_id: id },
    data: {
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(first_name !== undefined ? { first_name } : {}),
      ...(last_name !== undefined ? { last_name } : {}),
      ...(role_code !== undefined ? { role_code } : {}),
      ...(input.isActive !== undefined ? { is_deleted: !input.isActive } : {}),
      ...(school_id !== undefined ? { school_id } : {}),
    },
    include: { school: true },
  });

  return mapUser(user);
}

export async function deleteAdminUser(id: string) {
  const existing = await prisma.user.findUnique({ where: { user_id: id } });
  if (!existing) {
    const err = new Error("User not found");
    err.name = "NotFoundError";
    throw err;
  }
  await prisma.user.update({
    where: { user_id: id },
    data: { is_deleted: true, updated_at: new Date() },
  });
  return { id, deleted: true };
}

export async function toggleAdminUser(id: string, next?: boolean) {
  const existing = await prisma.user.findUnique({
    where: { user_id: id },
    include: { school: true },
  });
  if (!existing) {
    const err = new Error("User not found");
    err.name = "NotFoundError";
    throw err;
  }
  const is_deleted = next !== undefined ? !next : !existing.is_deleted;
  const user = await prisma.user.update({
    where: { user_id: id },
    data: { is_deleted },
    include: { school: true },
  });
  return mapUser(user);
}

export async function resetAdminUserPassword(id: string) {
  const existing = await prisma.user.findUnique({ where: { user_id: id } });
  if (!existing) {
    const err = new Error("User not found");
    err.name = "NotFoundError";
    throw err;
  }
  const temporaryPassword = randomBytes(6).toString("base64url");
  const password_hash = await bcrypt.hash(temporaryPassword, 10);
  await prisma.user.update({
    where: { user_id: id },
    data: { password_hash, updated_at: new Date() },
  });
  return { id, temporaryPassword };
}
