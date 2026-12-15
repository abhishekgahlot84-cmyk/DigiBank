import { useEffect, useState } from "react";
import { ArrowUpRight, KeyRound, Landmark, Lock, ShieldCheck } from "lucide-react";
import { api } from "../api/client";
import type { Account } from "../types";
import { formatINR } from "../utils/format";
import { Card, CopyButton, DemoBadge, StatusBadge } from "../components/UIPrimitives";

interface AccountsPageProps {
  onCreateFromBank: (bankName: string) => void;
}

export function AccountsPage({ onCreateFromBank }: AccountsPageProps) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getAccounts()
      .then(setAccounts)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load accounts"))
      .finally(() => setLoading(false));
  }, []);

  const totalLiquidity = accounts.reduce((acc, a) => acc + a.balance_inr, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Institutional Accounts & Public Key Registry
            </h1>
            <DemoBadge isDemo />
          </div>
          <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#98A0B3]">
            Simulated corporate treasury accounts with server-custodied RSA-2048 signing keys.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5E5EA] bg-white px-4 py-2.5 shadow-card dark:border-[#262C3A] dark:bg-[#141821]">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#6E6E73] dark:text-[#98A0B3]">
            Combined Simulated Liquidity
          </p>
          <p className="text-lg font-semibold tabular-nums">{formatINR(totalLiquidity)}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-2xl border border-[#E5E5EA] bg-white dark:border-[#262C3A] dark:bg-[#141821]"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {accounts.map((acct) => (
            <Card key={acct.key_id} className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0071E3]/10 text-[#0071E3]">
                      <Landmark className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-base font-semibold tracking-tight">{acct.bank_name}</h2>
                      <p className="text-xs text-[#6E6E73] dark:text-[#98A0B3]">
                        {acct.account_holder}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={acct.status === "Active" ? "Verified" : acct.status} />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3.5 dark:border-[#262C3A] dark:bg-[#1B202C]">
                  <div>
                    <p className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">Account Balance</p>
                    <p className="mt-0.5 text-lg font-semibold tabular-nums">
                      {formatINR(acct.balance_inr)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">Account Number</p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span className="font-mono text-xs font-medium">{acct.account_number}</span>
                      <CopyButton value={acct.account_number} label="Account" compact />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">Institution Code</p>
                    <p className="mt-0.5 font-mono text-xs">{acct.bank_code}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">Account Class</p>
                    <p className="mt-0.5 text-xs font-medium">{acct.account_type}</p>
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-[#E5E5EA] p-3 dark:border-[#262C3A]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                      <KeyRound className="h-3.5 w-3.5 text-[#0071E3]" aria-hidden="true" />
                      {acct.key_algorithm} ({acct.key_size}-bit)
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                      Private Key Server-Only
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">
                    <span className="truncate">Key ID: {acct.key_id}</span>
                    <CopyButton value={acct.key_id} label="Key ID" compact />
                  </div>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-medium text-[#0071E3] hover:underline">
                      Inspect Public Key PEM
                    </summary>
                    <div className="mt-2 flex justify-end">
                      <CopyButton value={acct.public_key_pem} label="Copy PEM" />
                    </div>
                    <pre className="mt-1.5 max-h-36 overflow-auto rounded-lg bg-[#F5F5F7] p-2.5 font-mono text-[10px] leading-relaxed dark:bg-[#0B0D12]">
                      {acct.public_key_pem}
                    </pre>
                  </details>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#E5E5EA] pt-3 dark:border-[#262C3A]">
                <span className="flex items-center gap-1.5 text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0071E3]" aria-hidden="true" />
                  SHA-256 Fingerprint: {acct.key_fingerprint.slice(0, 14)}...
                </span>
                <button
                  type="button"
                  onClick={() => onCreateFromBank(acct.bank_name)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0071E3] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0062C4]"
                >
                  Send Transfer
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
