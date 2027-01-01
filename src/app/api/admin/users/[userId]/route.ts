import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/local-auth";
import { mutateStore, toPublicProfile } from "@/lib/local-store";
import type { UserRole } from "@/lib/database.types";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const currentUser = await getSessionUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (currentUser.role !== "super_admin") {
    return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  }

  const { userId } = await params;
  try {
    const body = (await request.json()) as { role?: UserRole };
    if (body.role !== "super_admin" && body.role !== "establishment_admin") {
      return NextResponse.json({ error: "Invalid role." }, { status: 400 });
    }
    if (userId === currentUser.id && body.role !== "super_admin") {
      return NextResponse.json(
        { error: "You cannot remove super_admin access from your own account." },
        { status: 400 }
      );
    }

    const result = await mutateStore((data) => {
      const target = data.users.find((u) => u.id === userId);
      if (!target) return { error: "User not found.", status: 404 as const };
      target.role = body.role!;
      target.updated_at = new Date().toISOString();
      return { profile: toPublicProfile(target), status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ profile: result.profile });
  } catch {
    return NextResponse.json({ error: "Failed to update role." }, { status: 500 });
  }
}
