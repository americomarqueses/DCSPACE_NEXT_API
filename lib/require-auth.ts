import type { NextRequest } from "next/server";
import { verifyToken, type AuthPayload } from "./auth";

export class UnauthorizedError extends Error {
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export function getBearerToken(request: NextRequest): string | null {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  return auth.slice(7).trim();
}

export function requireAuth(request: NextRequest): AuthPayload {
  const token = getBearerToken(request);
  if (!token) throw new UnauthorizedError();
  try {
    return verifyToken(token);
  } catch {
    throw new UnauthorizedError("Invalid token");
  }
}

export function requireAdmin(request: NextRequest): AuthPayload {
  const auth = requireAuth(request);
  if (auth.role_code !== "admin") throw new ForbiddenError();
  return auth;
}
