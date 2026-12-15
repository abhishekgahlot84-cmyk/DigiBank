import React, { useState } from "react";
import { Check, CheckCircle2, Clock, Copy, ShieldAlert, XCircle } from "lucide-react";

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-[#E5E5EA] bg-white p-5 shadow-card transition-shadow duration-200 hover:shadow-cardHover dark:border-[#262C3A] dark:bg-[#141821] ${className}`}
    >
      {children}
    </section>
  );
}

export function CopyButton({
  value,
  label = "Copy",
  compact = false,
}: {
  value: string;
  label?: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? `Copied ${label}` : `Copy ${label}`}
      className={`inline-flex items-center gap-1 rounded-lg border border-[#E5E5EA] bg-[#F9FAFB] text-xs font-medium text-[#1D1D1F] transition-colors hover:bg-[#EFEFF4] dark:border-[#2C3344] dark:bg-[#1B202C] dark:text-[#E5E7EB] dark:hover:bg-[#252C3C] ${
        compact ? "px-1.5 py-1" : "px-2.5 py-1.5"
      }`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          {!compact && <span className="text-emerald-600 dark:text-emerald-400">Copied</span>}
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5 text-[#6E6E73] dark:text-[#98A0B3]" aria-hidden="true" />
          {!compact && <span>{label}</span>}
        </>
      )}
    </button>
  );
}

export function StatusBadge({
  status,
  size = "sm",
}: {
  status: string;
  size?: "sm" | "md";
}) {
  const normalized = status.trim();
  const isPass =
    normalized === "Verified" ||
    normalized === "Valid" ||
    normalized === "Authenticated" ||
    normalized === "Valid Signature" ||
    normalized === "Completed";
  const isFail =
    normalized === "Rejected" ||
    normalized === "Invalid" ||
    normalized.startsWith("Invalid") ||
    normalized.startsWith("Rejected");

  const sizing = size === "md" ? "px-3 py-1 text-xs" : "px-2.5 py-0.5 text-[11px]";

  if (isPass) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 ${sizing}`}
      >
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{normalized}</span>
      </span>
    );
  }

  if (isFail) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 ${sizing}`}
      >
        <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{normalized}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 font-medium text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300 ${sizing}`}
    >
      <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{normalized}</span>
    </span>
  );
}

export function DemoBadge({ isDemo = true }: { isDemo?: boolean }) {
  if (!isDemo) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#0071E3] dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
        Live Ledger
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-[#E5E5EA] bg-[#F5F5F7] px-2 py-0.5 text-[11px] font-medium text-[#6E6E73] dark:border-[#2A3040] dark:bg-[#1C212E] dark:text-[#98A0B3]">
      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
      Demo Data
    </span>
  );
}
