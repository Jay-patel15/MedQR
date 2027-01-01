import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/local-auth";
import { readStore } from "@/lib/local-store";
import { isPharmacyType } from "@/lib/utils";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/dashboard");
  }

  // Super Admin sells & monitors the platform via /admin, not an owner dashboard.
  if (user.role === "super_admin") {
    redirect("/admin");
  }

  const store = await readStore();
  const establishment =
    store.establishments.find((e) => e.owner_id === user.id) ?? null;

  const subscription = establishment
    ? store.subscriptions.find((s) => s.establishment_id === establishment.id) ?? null
    : null;

  const rateItems =
    establishment && !isPharmacyType(establishment.type)
      ? store.rate_items
          .filter((r) => r.establishment_id === establishment.id)
          .sort(
            (a, b) =>
              a.category.localeCompare(b.category) ||
              a.name_en.localeCompare(b.name_en)
          )
      : [];

  const medicines =
    establishment && isPharmacyType(establishment.type)
      ? store.medicines
          .filter((m) => m.establishment_id === establishment.id)
          .sort((a, b) => a.brand_name.localeCompare(b.brand_name))
      : [];

  return (
    <DashboardShell
      userId={user.id}
      userEmail={user.email ?? ""}
      initialEstablishment={establishment}
      initialSubscription={subscription}
      initialRateItems={rateItems}
      initialMedicines={medicines}
    />
  );
}