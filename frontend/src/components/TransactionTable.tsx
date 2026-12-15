import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Eye, RotateCcw, Search, Trash2 } from "lucide-react";
import { api } from "../api/client";
import type { PaginatedTransactions, Transaction } from "../types";
import { formatINR, formatShortDate, truncateMiddle } from "../utils/format";
import { ConfirmDialog } from "./ConfirmDialog";
import { CopyButton, DemoBadge, StatusBadge } from "./UIPrimitives";

interface TransactionTableProps {
  title?: string;
  subtitle?: string;
  dateRange?: string;
  bankFilter?: string;
  pageSize?: number;
  refreshTrigger?: number;
  onInspectTransaction: (transactionId: string) => void;
  onCreateNew?: () => void;
  onDataMutated?: () => void;
}

const STATUS_TABS = ["All", "Verified", "Rejected", "Pending"] as const;

export function TransactionTable({
  title = "Recent Transactions",
  subtitle = "Simulated banking records verified using SHA-256, RSA-PSS, and HMAC-SHA256.",
  dateRange = "all",
  bankFilter = "All",
  pageSize = 6,
  refreshTrigger = 0,
  onInspectTransaction,
  onCreateNew,
  onDataMutated,
}: TransactionTableProps) {
  const [status, setStatus] = useState<(typeof STATUS_TABS)[number]>("All");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedTransactions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<
    { kind: "delete"; transactionId: string } | { kind: "reset" } | null
  >(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 200);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [dateRange, bankFilter, status]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getTransactions({
        status,
        search: debouncedSearch,
        sender_bank: bankFilter,
        date_range: dateRange,
        page,
        page_size: pageSize,
      })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load transactions");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, debouncedSearch, bankFilter, dateRange, page, pageSize, refreshTrigger]);

  const exportUrl = api.getExportCsvUrl({
    status,
    search: debouncedSearch,
    sender_bank: bankFilter,
    date_range: dateRange,
  });

  async function handleConfirmedAction() {
    if (!confirmState) return;
    setActionBusy(true);
    setActionError(null);
    try {
      if (confirmState.kind === "delete") {
        await api.deleteTransaction(confirmState.transactionId);
      } else {
        await api.resetAllTransactions();
        setPage(1);
      }
      setConfirmState(null);
      onDataMutated?.();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Action failed.");
      setConfirmState(null);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRestoreDemo() {
    setActionBusy(true);
    setActionError(null);
    try {
      await api.restoreDemoData();
      setPage(1);
      onDataMutated?.();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to restore demo data.");
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#E5E5EA] bg-white shadow-card dark:border-[#262C3A] dark:bg-[#141821]">
      {/* Table header & controls */}
      <div className="flex flex-col gap-4 border-b border-[#E5E5EA] p-5 dark:border-[#262C3A] lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 id="txn-table-heading" className="text-base font-semibold tracking-tight">
              {title}
            </h2>
            <DemoBadge isDemo />
          </div>
          <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98A0B3]">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Status filter pills */}
          <div
            role="tablist"
            aria-label="Filter transactions by verification status"
            className="inline-flex rounded-xl border border-[#E5E5EA] bg-[#F5F5F7] p-0.5 dark:border-[#262C3A] dark:bg-[#1B202C]"
          >
            {STATUS_TABS.map((tab) => {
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
                placeholder="Search ID, bank, hash..."
                aria-label="Filter transactions"
                className="h-9 w-52 rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] pl-8 pr-3 text-xs outline-none transition-colors focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
            </div>
          </search>

          <a
            href={exportUrl}
            download
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E5EA] bg-white px-3 text-xs font-medium text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:bg-[#1B202C] dark:text-[#F5F5F7] dark:hover:bg-[#252C3C]"
          >
            <Download className="h-3.5 w-3.5 text-[#6E6E73]" aria-hidden="true" />
            Export CSV
          </a>

          <button
            type="button"
            disabled={actionBusy}
            onClick={() => {
              setActionError(null);
              setConfirmState({ kind: "reset" });
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Reset all
          </button>

          <button
            type="button"
            disabled={actionBusy}
            onClick={handleRestoreDemo}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E5EA] bg-white px-3 text-xs font-medium text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] disabled:opacity-50 dark:border-[#262C3A] dark:bg-[#1B202C] dark:text-[#F5F5F7] dark:hover:bg-[#252C3C]"
          >
            <RotateCcw className={`h-3.5 w-3.5 text-[#0071E3] ${actionBusy ? "animate-spin" : ""}`} aria-hidden="true" />
            Restore demo data
          </button>

          {onCreateNew && (
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex h-9 items-center rounded-xl bg-[#0071E3] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0062C4]"
            >
              + New Transaction
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mx-5 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {actionError}
        </div>
      )}

      {/* Table body */}
      {error ? (
        <div className="p-8 text-center text-xs text-rose-600 dark:text-rose-400">{error}</div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="txn-table-heading"
          className="table-wrapper"
        >
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E5EA] bg-[#F9FAFB] text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:border-[#262C3A] dark:bg-[#1B202C] dark:text-[#98A0B3]">
                <th className="px-5 py-3">Transaction ID</th>
                <th className="px-4 py-3">Sender</th>
                <th className="px-4 py-3">Receiver</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">SHA-256 Status</th>
                <th className="px-4 py-3">RSA Signature Status</th>
                <th className="px-4 py-3">Final Result</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5EA] dark:divide-[#262C3A]">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={9} className="px-5 py-4">
                      <div className="h-4 rounded bg-[#F0F0F5] dark:bg-[#1F2533]" />
                    </td>
                  </tr>
                ))
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-xs text-[#6E6E73]">
                    No transactions match the selected filters.
                  </td>
                </tr>
              ) : (
                data.items.map((txn: Transaction) => (
                  <tr
                    key={txn.transaction_id}
                    onClick={() => onInspectTransaction(txn.transaction_id)}
                    className="cursor-pointer transition-colors hover:bg-[#F9FAFB] dark:hover:bg-[#1B202C]/70"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-[#0071E3]">
                          {txn.transaction_id}
                        </span>
                        <CopyButton value={txn.transaction_id} label="ID" compact />
                      </div>
                      <span className="mt-0.5 block font-mono text-[10px] text-[#8E8E93]">
                        SHA: {truncateMiddle(txn.sha256_hash, 8, 6)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {txn.sender_bank}
                      <span className="mt-0.5 block text-[10px] font-normal text-[#8E8E93]">
                        {txn.is_demo ? "Simulated Demo" : "Live Signed"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {txn.receiver_bank}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] text-[#8E8E93]">
                        {txn.receiver_account}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                      {formatINR(txn.amount_inr)}
                    </td>
                    <td className="px-4 py-3.5 text-[#6E6E73] dark:text-[#98A0B3]">
                      {formatShortDate(txn.created_at)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={txn.sha256_status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={txn.rsa_status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={txn.final_result} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectTransaction(txn.transaction_id);
                          }}
                          aria-label={`Inspect ${txn.transaction_id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5EA] bg-[#F9FAFB] px-2.5 py-1 text-[11px] font-medium text-[#1D1D1F] transition-colors hover:bg-[#EFEFF4] dark:border-[#2C3344] dark:bg-[#1B202C] dark:text-[#F5F5F7] dark:hover:bg-[#252C3C]"
                        >
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          Audit
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActionError(null);
                            setConfirmState({ kind: "delete", transactionId: txn.transaction_id });
                          }}
                          aria-label={`Delete ${txn.transaction_id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {data && data.total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E5EA] px-5 py-3 text-xs text-[#6E6E73] dark:border-[#262C3A] dark:text-[#98A0B3]">
          <span>
            Showing page <strong className="text-[#1D1D1F] dark:text-white">{data.page}</strong> of{" "}
            <strong className="text-[#1D1D1F] dark:text-white">{data.total_pages}</strong> ({data.total} records)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5EA] px-2.5 py-1 font-medium text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] disabled:opacity-40 dark:border-[#2C3344] dark:text-[#F5F5F7] dark:hover:bg-[#1B202C]"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= data.total_pages}
              onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5EA] px-2.5 py-1 font-medium text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] disabled:opacity-40 dark:border-[#2C3344] dark:text-[#F5F5F7] dark:hover:bg-[#1B202C]"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmState !== null}
        title={
          confirmState?.kind === "reset"
            ? "Reset all transactions?"
            : "Delete transaction?"
        }
        message={
          confirmState?.kind === "reset"
            ? "This will permanently delete every transaction and its verification history from SQLite. You can restore demo data afterwards."
            : `Delete ${confirmState?.transactionId ?? ""}? Its verification history logs will also be deleted.`
        }
        confirmLabel={confirmState?.kind === "reset" ? "Reset all" : "Delete"}
        busy={actionBusy}
        onCancel={() => setConfirmState(null)}
        onConfirm={handleConfirmedAction}
      />
    </section>
  );
}
