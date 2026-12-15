import { useEffect, useState } from "react";
import { Eye, History, Search } from "lucide-react";
import { api } from "../api/client";
import { CopyButton, DemoBadge, StatusBadge } from "../components/UIPrimitives";
import type { VerificationLog } from "../types";
import { formatDateTime, formatINR } from "../utils/format";

interface VerificationHistoryPageProps {
  refreshTrigger: number;
  onInspectVerification: (verificationId: string) => void;
}

const STATUS_FILTERS = ["All", "Verified", "Rejected", "Pending"] as const;

export function VerificationHistoryPage({
  refreshTrigger,
  onInspectVerification,
}: VerificationHistoryPageProps) {
  const [status, setStatus] = useState<(typeof STATUS_FILTERS)[number]>("All");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [logs, setLogs] = useState<VerificationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getVerifications({ status, search: debouncedSearch })
      .then((res) => {
        if (!cancelled) setLogs(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load verification history");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, debouncedSearch, refreshTrigger]);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0071E3]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0071E3]">
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            Immutable SQLite Audit Trail
          </span>
          <DemoBadge isDemo />
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-white">
          Verification History
        </h1>
        <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#98A0B3]">
          Complete log of transaction signing, manual re-verifications, and attack simulator audit attempts. Click any row to inspect full cryptographic proof.
        </p>
      </div>

      <section className="rounded-2xl border border-[#E5E5EA] bg-white shadow-card dark:border-[#262C3A] dark:bg-[#141821]">
        <div className="flex flex-col gap-4 border-b border-[#E5E5EA] p-5 dark:border-[#262C3A] sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Filter verification attempts"
            className="inline-flex rounded-xl border border-[#E5E5EA] bg-[#F5F5F7] p-0.5 dark:border-[#262C3A] dark:bg-[#1B202C]"
          >
            {STATUS_FILTERS.map((tab) => {
              const active = status === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatus(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? "bg-white text-[#1D1D1F] shadow-sm dark:bg-[#2A3244] dark:text-white"
                      : "text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#98A0B3] dark:hover:text-white"
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          <search>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E8E93]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search verification ID, TXN ID, bank..."
                aria-label="Search verification history"
                className="h-9 w-64 rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] pl-8 pr-3 text-xs outline-none transition-colors focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
            </div>
          </search>
        </div>

        {error ? (
          <div className="p-8 text-center text-xs text-rose-600 dark:text-rose-400">{error}</div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Verification history table" className="table-wrapper">
            <table className="w-full min-w-[980px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E5EA] bg-[#F9FAFB] text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:border-[#262C3A] dark:bg-[#1B202C] dark:text-[#98A0B3]">
                  <th className="px-5 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Sender Bank</th>
                  <th className="px-4 py-3">Receiver Bank</th>
                  <th className="px-4 py-3">SHA-256 Result</th>
                  <th className="px-4 py-3">RSA Signature Result</th>
                  <th className="px-4 py-3">HMAC Result</th>
                  <th className="px-4 py-3">Final Status</th>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5EA] dark:divide-[#262C3A]">
                {loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td colSpan={9} className="px-5 py-4">
                        <div className="h-4 rounded bg-[#F0F0F5] dark:bg-[#1F2533]" />
                      </td>
                    </tr>
                  ))
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-10 text-center text-xs text-[#6E6E73]">
                      No verification attempts match the current filter.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr
                      key={log.verification_id}
                      onClick={() => onInspectVerification(log.verification_id)}
                      className="cursor-pointer transition-colors hover:bg-[#F9FAFB] dark:hover:bg-[#1B202C]/70"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-[#0071E3]">
                            {log.transaction_id}
                          </span>
                          <CopyButton value={log.transaction_id} label="ID" compact />
                        </div>
                        <span className="mt-0.5 block text-[10px] text-[#8E8E93]">
                          {log.event_type} · {formatINR(log.amount_inr)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-medium">{log.sender_bank}</td>
                      <td className="px-4 py-3.5 font-medium">{log.receiver_bank}</td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={log.sha256_result} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={log.rsa_result} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={log.hmac_result} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={log.final_status} />
                      </td>
                      <td className="px-4 py-3.5 text-[#6E6E73] dark:text-[#98A0B3]">
                        <span>{formatDateTime(log.created_at)}</span>
                        <span className="mt-0.5 block font-mono text-[10px] text-[#8E8E93]">
                          {log.verification_time_ms.toFixed(2)} ms
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectVerification(log.verification_id);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5EA] bg-[#F9FAFB] px-2.5 py-1 text-[11px] font-medium hover:bg-[#EFEFF4] dark:border-[#2C3344] dark:bg-[#1B202C] dark:hover:bg-[#252C3C]"
                        >
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
