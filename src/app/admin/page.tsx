import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSessionUser } from "@/lib/local-auth";
import { readStore, toPublicProfile } from "@/lib/local-store";
import type { Subscription } from "@/lib/database.types";
import { MedQRLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  AdminConsole,
  type AdminEstablishmentRow,
} from "@/components/admin/admin-console";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/admin");
  }

  if (user.role !== "super_admin") {
    return (
      <div className="min-h-screen bg-[var(--color-paper)] flex flex-col">
        <header className="border-b border-[var(--color-rule)] bg-[var(--color-paper)]">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
            <MedQRLogo showSubtitle />
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard">Go to Dashboard</Link>
            </Button>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-12">
          <div className="card w-full p-8 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-accent-soft)]" style={{ color: 'var(--color-accent-deep)' }}>
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-semibold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)' }}>
              Access restricted
            </h1>
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              Your account (<strong>{user.email}</strong>) does not have
              administrator access to this page.
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <Button asChild variant="outline">
                <Link href="/dashboard">Back to dashboard</Link>
              </Button>
              <Button asChild>
                <Link href="/login">Switch account</Link>
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const store = await readStore();
  const subsByEstab = new Map<string, Subscription>();
  for (const sub of store.subscriptions) {
    subsByEstab.set(sub.establishment_id, sub);
  }

  const allProfiles = store.users
    .map(toPublicProfile)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const emailByUser = new Map<string, string>();
  for (const profile of allProfiles) {
    if (profile.email) emailByUser.set(profile.id, profile.email);
  }

  const itemCounts = new Map<string, number>();
  for (const row of store.rate_items) {
    itemCounts.set(row.establishment_id, (itemCounts.get(row.establishment_id) ?? 0) + 1);
  }
  for (const row of store.medicines) {
    itemCounts.set(row.establishment_id, (itemCounts.get(row.establishment_id) ?? 0) + 1);
  }

  const rows: AdminEstablishmentRow[] = [...store.establishments]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((est) => ({
      ...est,
      ownerEmail: emailByUser.get(est.owner_id) ?? "",
      itemCount: itemCounts.get(est.id) ?? 0,
      subscription: subsByEstab.get(est.id) ?? null,
    }));

  return (
    <AdminConsole
      currentUserId={user.id}
      currentUserEmail={user.email ?? ""}
      initialEstablishments={rows}
      initialProfiles={allProfiles}
    />
  );
}