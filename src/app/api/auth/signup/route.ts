import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/local-auth";
import {
  hashPassword,
  makeId,
  mutateStore,
  toPublicProfile,
} from "@/lib/local-store";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      full_name?: string;
    };
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const fullName = String(body.full_name ?? "").trim() || null;

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const createdUser = await mutateStore((data) => {
      if (data.users.some((u) => u.email.toLowerCase() === email)) {
        return null;
      }
      const { salt, hash } = hashPassword(password);
      const now = new Date().toISOString();
      const user = {
        id: makeId("user"),
        email,
        full_name: fullName,
        role: "establishment_admin" as const,
        password_salt: salt,
        password_hash: hash,
        created_at: now,
        updated_at: now,
      };
      data.users.push(user);
      return user;
    });

    if (!createdUser) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const token = await createSessionToken(createdUser.id);
    const response = NextResponse.json(
      { user: toPublicProfile(createdUser) },
      { status: 201 }
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return response;
  } catch {
    return NextResponse.json({ error: "Sign up failed." }, { status: 500 });
  }
}
