import { AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";

export function SetupNotice({ context = "this feature" }: { context?: string }) {
  return (
    <div className="card p-5 border-[var(--color-accent-soft)] bg-[var(--color-accent-soft)]/40" style={{ color: 'var(--color-accent-deep)' }}>
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
        <div className="space-y-2 text-sm">
          <p className="font-semibold">Supabase environment not configured yet</p>
          <p>
            To enable {context}, create a <code className="rounded bg-[var(--color-paper-2)] px-1.5 py-0.5 font-mono text-xs">.env.local</code>{" "}
            file from <code className="rounded bg-[var(--color-paper-2)] px-1.5 py-0.5 font-mono text-xs">.env.example</code> and run{" "}
            <code className="rounded bg-[var(--color-paper-2)] px-1.5 py-0.5 font-mono text-xs">schema.sql</code> in your Supabase SQL Editor.
          </p>
          <pre className="rounded-lg bg-[var(--color-ink)] p-3 text-xs overflow-x-auto" style={{ color: 'var(--color-paper)' }}>
{`NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key`}
          </pre>
        </div>
      </div>
    </div>
  );
}