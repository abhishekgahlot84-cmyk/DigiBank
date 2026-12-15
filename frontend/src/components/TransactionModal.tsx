import { useEffect, useRef, useState } from "react";
import { KeyRound, RefreshCw, ShieldCheck, X } from "lucide-react";
import type { TransactionDetailResponse } from "../types";
import { api } from "../api/client";
import { formatDateTime, formatINR } from "../utils/format";
import { CopyButton, DemoBadge, StatusBadge } from "./UIPrimitives";

interface TransactionModalProps {
  detail: TransactionDetailResponse | null;
  onClose: () => void;
  onUpdated?: (updated: TransactionDetailResponse) => void;
}

export function TransactionModal({ detail, onClose, onUpdated }: TransactionModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [reverifying, setReverifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (detail) {
      setError(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [detail]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.addEventListener("close", handleClose);

    // Fallback light dismiss for browsers without closedby="any"
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [onClose]);

  async function handleReverify() {
    if (!detail) return;
    setReverifying(true);
    setError(null);
    try {
      const updated = await api.reverifyTransaction(detail.transaction.transaction_id);
      onUpdated?.(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Re-verification failed");
    } finally {
      setReverifying(false);
    }
  }

  const txn = detail?.transaction;
  const log = detail?.verification_log;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="txn-modal-title"
      className="m-auto w-[min(94vw,48rem)] rounded-2xl border border-[#E5E5EA] bg-white p-0 text-[#1D1D1F] shadow-2xl dark:border-[#262C3A] dark:bg-[#141821] dark:text-[#F5F5F7]"
    >
      {txn && log && (
        <div className="flex max-h-[88dvh] flex-col">
          <div className="flex items-start justify-between border-b border-[#E5E5EA] px-6 py-4 dark:border-[#262C3A]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 id="txn-modal-title" className="text-lg font-semibold tracking-tight">
                  Cryptographic Transaction Audit
                </h1>
                <StatusBadge status={txn.final_result} size="md" />
                <DemoBadge isDemo={txn.is_demo} />
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono text-xs text-[#6E6E73] dark:text-[#98A0B3]">
                <span>{txn.transaction_id}</span>
                <CopyButton value={txn.transaction_id} label="ID" compact />
                <span>·</span>
                <span>{formatDateTime(txn.created_at)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close audit dialog"
              className="rounded-lg p-1.5 text-[#6E6E73] transition-colors hover:bg-[#F5F5F7] hover:text-[#1D1D1F] dark:text-[#98A0B3] dark:hover:bg-[#1E2432] dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-5 overflow-y-auto px-6 py-5">
            {log.failure_reason && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                <p className="font-semibold">Verification Failure Reason</p>
                <p className="mt-0.5 text-xs leading-relaxed">{log.failure_reason}</p>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3.5 dark:border-[#262C3A] dark:bg-[#1B202C]">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#6E6E73] dark:text-[#98A0B3]">
                  Settlement Route
                </p>
                <p className="mt-1 text-sm font-semibold">{txn.sender_bank}</p>
                <p className="text-xs text-[#6E6E73] dark:text-[#98A0B3]">
                  → {txn.receiver_bank} ({txn.receiver_account})
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3.5 dark:border-[#262C3A] dark:bg-[#1B202C]">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#6E6E73] dark:text-[#98A0B3]">
                  Amount & Reference
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{formatINR(txn.amount_inr)}</p>
                <p className="font-mono text-xs text-[#6E6E73] dark:text-[#98A0B3]">
                  Ref: {txn.reference} · {txn.verification_time_ms.toFixed(2)} ms
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E5EA] p-4 dark:border-[#262C3A]">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <ShieldCheck className="h-4 w-4 text-[#0071E3]" aria-hidden="true" />
                  Cryptographic Layer Verification
                </h2>
                <span className="font-mono text-xs text-[#6E6E73] dark:text-[#98A0B3]">
                  Key ID: {txn.public_key_id}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                  <p className="text-xs text-[#6E6E73] dark:text-[#98A0B3]">SHA-256 Integrity</p>
                  <div className="mt-1.5">
                    <StatusBadge status={txn.sha256_status} />
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                  <p className="text-xs text-[#6E6E73] dark:text-[#98A0B3]">RSA-PSS Signature</p>
                  <div className="mt-1.5">
                    <StatusBadge status={txn.rsa_status} />
                  </div>
                </div>
                <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                  <p className="text-xs text-[#6E6E73] dark:text-[#98A0B3]">HMAC-SHA256 Auth</p>
                  <div className="mt-1.5">
                    <StatusBadge status={txn.hmac_status} />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl border border-[#E5E5EA] p-3.5 dark:border-[#262C3A]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98A0B3]">
                    SHA-256 Digest (Expected)
                  </span>
                  <CopyButton value={txn.sha256_hash} label="Hash" compact />
                </div>
                <p className="mt-1.5 break-all font-mono text-xs">{txn.sha256_hash}</p>
                {log.computed_sha256 !== log.expected_sha256 && (
                  <div className="mt-2 border-t border-[#E5E5EA] pt-2 dark:border-[#262C3A]">
                    <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      Recomputed Payload Hash (Mismatch Detected)
                    </span>
                    <p className="mt-1 break-all font-mono text-xs text-rose-600 dark:text-rose-400">
                      {log.computed_sha256}
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#E5E5EA] p-3.5 dark:border-[#262C3A]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98A0B3]">
                    RSA-PSS (SHA-256) Signature
                  </span>
                  <CopyButton value={txn.rsa_signature_b64} label="Signature" compact />
                </div>
                <p className="mt-1.5 max-h-20 overflow-y-auto break-all font-mono text-[11px] leading-relaxed text-[#3A3A3C] dark:text-[#CBD5E1]">
                  {txn.rsa_signature_b64}
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E5EA] p-3.5 dark:border-[#262C3A]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98A0B3]">
                    HMAC-SHA256 Tag
                  </span>
                  <CopyButton value={txn.hmac_digest} label="HMAC" compact />
                </div>
                <p className="mt-1.5 break-all font-mono text-xs">{txn.hmac_digest}</p>
              </div>

              <div className="rounded-xl border border-[#E5E5EA] p-3.5 dark:border-[#262C3A]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98A0B3]">
                    Canonical Signed Payload
                  </span>
                  <CopyButton value={txn.canonical_payload} label="Payload" compact />
                </div>
                <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] text-[#3A3A3C] dark:text-[#CBD5E1]">
                  {txn.canonical_payload}
                </pre>
              </div>

              {detail?.public_key_pem && (
                <details className="rounded-xl border border-[#E5E5EA] p-3.5 dark:border-[#262C3A]">
                  <summary className="flex cursor-pointer items-center justify-between text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                    <span className="flex items-center gap-1.5">
                      <KeyRound className="h-3.5 w-3.5 text-[#0071E3]" aria-hidden="true" />
                      Sender Bank RSA Public Key ({txn.public_key_id}) — Private Key Server-Only
                    </span>
                  </summary>
                  <div className="mt-2 flex justify-end">
                    <CopyButton value={detail.public_key_pem} label="Public PEM" />
                  </div>
                  <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed text-[#6E6E73] dark:text-[#98A0B3]">
                    {detail.public_key_pem}
                  </pre>
                </details>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#E5E5EA] bg-[#F9FAFB] px-6 py-3.5 dark:border-[#262C3A] dark:bg-[#1B202C]">
            <button
              type="button"
              onClick={handleReverify}
              disabled={reverifying}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0071E3] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0062C4] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reverifying ? "animate-spin" : ""}`} />
              {reverifying ? "Verifying..." : "Re-run Cryptographic Verification"}
            </button>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-xl border border-[#E5E5EA] bg-white px-4 py-2 text-xs font-medium text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] dark:border-[#2C3344] dark:bg-[#141821] dark:text-[#F5F5F7] dark:hover:bg-[#252C3C]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
