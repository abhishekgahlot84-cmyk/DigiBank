import { useEffect, useRef, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { api } from "../api/client";
import type { Transaction } from "../types";
import { formatINR } from "../utils/format";
import { StatusBadge } from "./UIPrimitives";

interface SearchDialogProps {
  open: boolean;
  onClose: () => void;
  onSelectTransaction: (transactionId: string) => void;
}

export function SearchDialog({ open, onClose, onSelectTransaction }: SearchDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => onClose();
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const handle = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.getTransactions({ search: query, page: 1, page_size: 6 });
        setResults(res.items);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(handle);
  }, [open, query]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="quick-search-title"
      className="m-auto mt-20 w-[min(92vw,38rem)] rounded-2xl border border-[#E5E5EA] bg-white p-0 text-[#1D1D1F] shadow-2xl dark:border-[#262C3A] dark:bg-[#141821] dark:text-[#F5F5F7]"
    >
      <div className="flex items-center gap-3 border-b border-[#E5E5EA] px-4 py-3 dark:border-[#262C3A]">
        <Search className="h-4 w-4 text-[#6E6E73]" aria-hidden="true" />
        <h1 id="quick-search-title" className="sr-only">
          Search transactions and hashes
        </h1>
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Transaction ID, bank name, reference, or SHA-256 hash..."
          aria-label="Search transactions"
          className="w-full bg-transparent text-sm outline-none placeholder:text-[#8E8E93]"
        />
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close search"
          className="rounded-lg p-1 text-[#6E6E73] hover:bg-[#F5F5F7] dark:hover:bg-[#1B202C]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="max-h-96 overflow-y-auto p-2">
        {loading ? (
          <p className="py-8 text-center text-xs text-[#6E6E73]">Searching cryptographic ledger...</p>
        ) : results.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#6E6E73]">No matching transactions found.</p>
        ) : (
          <div className="space-y-1">
            {results.map((txn) => (
              <button
                key={txn.transaction_id}
                type="button"
                onClick={() => {
                  dialogRef.current?.close();
                  onSelectTransaction(txn.transaction_id);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#F5F5F7] dark:hover:bg-[#1B202C]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#0071E3]">
                      {txn.transaction_id}
                    </span>
                    <StatusBadge status={txn.final_result} />
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#6E6E73] dark:text-[#98A0B3]">
                    {txn.sender_bank} → {txn.receiver_bank} · {txn.reference}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs font-semibold tabular-nums">
                    {formatINR(txn.amount_inr)}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#8E8E93]" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}
