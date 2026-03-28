import { NextRequest, NextResponse } from "next/server";

const DEFAULT_ORIGINS = ["http://localhost:3000"];

function allowedOrigins(): string[] {
  const raw = process.env.FRONTEND_ORIGIN ?? process.env.CORS_ORIGINS;
  if (!raw) return DEFAULT_ORIGINS;
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

function pickAllowOrigin(request: NextRequest): string {
  const origin = request.headers.get("origin");
  const allowed = allowedOrigins();
  if (origin && allowed.includes(origin)) return origin;
  return allowed[0] ?? "*";
}

export function middleware(request: NextRequest) {
  const allowOrigin = pickAllowOrigin(request);
  const headers = {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
  };

  if (request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers });
  }

  const res = NextResponse.next();
  for (const [k, v] of Object.entries(headers)) {
    res.headers.set(k, v);
  }
  return res;
}

export const config = {
  matcher: "/api/:path*",
};
