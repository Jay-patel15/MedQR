import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { MedQRLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <MedQRLogo />
        </div>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-primary mb-4">
          <FileQuestion className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Compliance page not found</h1>
        <p className="mt-2 max-w-sm text-sm text-slate-600">
          This QR link may have been updated or the establishment hasn&apos;t published its page yet.
        </p>
        <div className="mt-6 flex gap-3">
          <Button asChild variant="outline">
            <Link href="/">Go Home</Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard">Open Dashboard</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
