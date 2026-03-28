import { NextResponse } from "next/server";
import { ForbiddenError, UnauthorizedError } from "./require-auth";

export function handleApiError(error: unknown) {
  if (error instanceof UnauthorizedError) {
    return NextResponse.json({ success: false, message: error.message }, { status: 401 });
  }
  if (error instanceof ForbiddenError) {
    return NextResponse.json({ success: false, message: error.message }, { status: 403 });
  }
  console.error(error);
  return NextResponse.json({ success: false, message: "Internal Server Error" }, { status: 500 });
}
