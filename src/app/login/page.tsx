import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { MedQRLogo } from "@/components/brand/logo";
import { LoginForm } from "@/components/auth/login-form";
import { getSessionUser } from "@/lib/local-auth";
import { DEMO_ACCOUNTS } from "@/lib/local-store";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect(user.role === "super_admin" ? "/admin" : "/dashboard");
  }

  return (
    <div className="min-h-dvh bg-[var(--color-paper)] flex flex-col">
      <header
        className="bg-[color-mix(in_oklab,var(--color-paper)_92%,transparent)] backdrop-blur-sm border-b border-[var(--color-rule)]"
      >
        <div className="page-container flex h-16 items-center justify-between gap-3">
          <MedQRLogo showSubtitle />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium no-underline hover:underline whitespace-nowrap"
            style={{ color: "var(--color-ink)" }}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Back to home</span>
            <span className="sm:hidden">Home</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8 sm:py-12">
        <div className="mb-6 pb-3 text-center">
          <h1
            className="text-2xl sm:text-3xl font-semibold"
            style={{ color: "var(--color-ink)", fontFamily: "var(--font-display)" }}
          >
            Sign in to MedQR
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: "var(--color-muted)" }}>
            Manage your rate card, medicine stock, and QR standee.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="h-72 sheet animate-pulse" />
          }
        >
          <LoginForm demoAccounts={DEMO_ACCOUNTS} />
        </Suspense>

        <p className="mt-6 text-center text-xs space-x-3" style={{ color: "var(--color-muted)" }}>
          <Link href="/demo-clinic" className="link">
            Clinic
          </Link>
          <Link href="/demo-pharmacy" className="link">
            Pharmacy
          </Link>
          <Link href="/apex-lab" className="link">
            Diagnostic lab
          </Link>
        </p>
      </main>
    </div>
  );
}
