"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

type Mode = "signin" | "signup";

export interface DemoAccountCard {
  roleLabel: string;
  email: string;
  password: string;
  description: string;
}

export function LoginForm({
  demoAccounts,
}: {
  demoAccounts: readonly DemoAccountCard[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "";

  const [mode, setMode] = useState<Mode>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitCredentials(targetEmail: string, targetPassword: string) {
    setLoading(true);
    setError(null);
    try {
      const endpoint = mode === "signup" ? "/api/auth/signup" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail.trim(),
          password: targetPassword,
          ...(mode === "signup" ? { full_name: fullName.trim() } : {}),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        user?: { role: "super_admin" | "establishment_admin" };
      };
      if (!res.ok) {
        throw new Error(data.error || "Authentication failed.");
      }

      const fallbackDest =
        data.user?.role === "super_admin" ? "/admin" : "/dashboard";
      const dest =
        nextPath && nextPath.startsWith("/") ? nextPath : fallbackDest;
      router.push(dest);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitCredentials(email, password);
  }

  async function handleQuickLogin(acc: DemoAccountCard) {
    setMode("signin");
    setEmail(acc.email);
    setPassword(acc.password);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: acc.email, password: acc.password }),
      });
      const data = (await res.json()) as {
        error?: string;
        user?: { role: "super_admin" | "establishment_admin" };
      };
      if (!res.ok) {
        throw new Error(data.error || "Login failed.");
      }
      const fallbackDest =
        data.user?.role === "super_admin" ? "/admin" : "/dashboard";
      const dest =
        nextPath && nextPath.startsWith("/") ? nextPath : fallbackDest;
      router.push(dest);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="card p-5 sm:p-6">
        <div
          className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-[var(--color-paper-2)] p-1"
        >
          {(
            [
              { id: "signin", label: "Sign in" },
              { id: "signup", label: "Create account" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                mode === tab.id
                  ? "bg-[var(--color-sheet)] text-[var(--color-ink)] shadow-sm"
                  : "text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              }`}
              style={{ fontFamily: "var(--font-display)" }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && (
          <div
            className="mb-4 flex items-start gap-2 rounded-xl border p-3 text-sm"
            style={{
              background: "var(--color-error-bg)",
              borderColor: "var(--color-error)",
              color: "var(--color-error)",
            }}
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="full-name">Full name</Label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4"
                  style={{ color: "var(--color-muted)" }}
                />
                <Input
                  id="full-name"
                  placeholder="Dr. Asha Verma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={loading}
                  className="pl-10"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4"
                style={{ color: "var(--color-muted)" }}
              />
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="superadmin@medqr.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                className="pl-10"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4"
                style={{ color: "var(--color-muted)" }}
              />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                placeholder={
                  mode === "signup" ? "At least 6 characters" : "••••••••"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                className="pl-10 pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={loading}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-muted)] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-ink)] transition-colors disabled:opacity-50"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in
              </>
            ) : mode === "signup" ? (
              "Create account"
            ) : (
              "Sign in"
            )}
          </Button>
        </form>
      </div>

      {/* Sample accounts */}
      <div className="card p-4 sm:p-5">
        <div
          className="flex items-center justify-between gap-2 pb-3 mb-2 border-b border-[var(--color-rule)]"
        >
          <h2
            className="text-sm font-semibold"
            style={{ color: "var(--color-ink)", fontFamily: "var(--font-display)" }}
          >
            Demo accounts
          </h2>
          <span className="text-xs" style={{ color: "var(--color-muted)" }}>
            Select to sign in
          </span>
        </div>

        <div>
          {demoAccounts.map((acc) => (
            <button
              key={acc.email}
              type="button"
              disabled={loading}
              onClick={() => handleQuickLogin(acc)}
              className="w-full py-2.5 px-3 my-1 rounded-xl text-left border border-transparent hover:border-[var(--color-rule-2)] hover:bg-[var(--color-paper-2)] transition-colors disabled:opacity-50"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span
                  className="text-sm font-semibold"
                  style={{
                    color:
                      acc.roleLabel === "Super Admin"
                        ? "var(--color-accent)"
                        : "var(--color-ink)",
                    fontFamily: "var(--font-display)",
                  }}
                >
                  {acc.roleLabel}
                </span>
                <span
                  className="text-xs font-mono-num break-all"
                  style={{ color: "var(--color-ink-2)" }}
                >
                  {acc.password}
                </span>
              </div>
              <p
                className="text-xs font-mono-num break-all mt-0.5"
                style={{ color: "var(--color-muted)" }}
              >
                {acc.email}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
