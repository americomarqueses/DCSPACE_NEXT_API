import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET ?? "replace-with-long-random-secret";

export type AuthPayload = {
  user_id: string;
  email: string;
  role_code: "admin" | "faculty" | "student";
};

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "8h" });
}

export function verifyToken(token: string): AuthPayload {
  return jwt.verify(token, JWT_SECRET) as AuthPayload;
}
