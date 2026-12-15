import React, { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Lock, RefreshCw, ShieldCheck } from "lucide-react";
import { api } from "../api/client";
import { Card, CopyButton, StatusBadge } from "../components/UIPrimitives";
import type { Account, TransactionDetailResponse } from "../types";
import { formatINR } from "../utils/format";

interface CreateTransactionPageProps {
  accounts: Account[];
  initialSenderBank?: string;
  onTransactionCreated: () => void;
}

export function CreateTransactionPage({
  accounts,
  initialSenderBank,
  onTransactionCreated,
}: CreateTransactionPageProps) {
  const defaultSender = initialSenderBank || accounts[0]?.bank_name || "DigiBank India Core";
  const defaultReceiverAcct =
    accounts.find((a) => a.bank_name !== defaultSender) ?? accounts[1] ?? accounts[0];

  const [senderBank, setSenderBank] = useState(defaultSender);
  const [receiverBank, setReceiverBank] = useState(defaultReceiverAcct?.bank_name ?? "HDFC Institutional Treasury");
  const [receiverAccount, setReceiverAccount] = useState(defaultReceiverAcct?.account_number ?? "HDFC-9920-4418-02");
  const [amount, setAmount] = useState("250000");
  const [description, setDescription] = useState("Institutional treasury settlement batch");
  const [reference, setReference] = useState(() => `DGBK-${Math.floor(100000 + Math.random() * 900000)}`);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TransactionDetailResponse | null>(null);

  useEffect(() => {
    if (initialSenderBank) {
      setSenderBank(initialSenderBank);
      const other = accounts.find((a) => a.bank_name !== initialSenderBank);
      if (other) {
        setReceiverBank(other.bank_name);
        setReceiverAccount(other.account_number);
      }
    }
  }, [initialSenderBank, accounts]);

  function handleReceiverBankChange(bank: string) {
    setReceiverBank(bank);
    const found = accounts.find((a) => a.bank_name === bank);
    if (found) setReceiverAccount(found.account_number);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Please enter a valid positive INR amount.");
      return;
    }
    if (senderBank === receiverBank) {
      setError("Sender Bank and Receiver Bank must be different institutions.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createTransaction({
        sender_bank: senderBank,
        receiver_bank: receiverBank,
        receiver_account: receiverAccount,
        amount_inr: parsedAmount,
        description,
        reference,
      });
      setResult(created);
      onTransactionCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transaction creation failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-white">
          Create &amp; Sign Transaction
        </h1>
        <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#98A0B3]">
          Construct a canonical transaction payload, compute its SHA-256 digest, sign server-side with the sender bank's RSA-PSS private key, and verify authenticity.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Banking Transaction Form */}
        <Card className="lg:col-span-6">
          <h2 className="text-base font-semibold tracking-tight">Transaction Details</h2>
          <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98A0B3]">
            Private RSA signing keys remain in server custody and are never transmitted to the browser.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="tx-sender-bank" className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E5E7EB]">
                  Sender Bank
                </label>
                <select
                  id="tx-sender-bank"
                  name="sender_bank"
                  required
                  value={senderBank}
                  onChange={(e) => setSenderBank(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-sm outline-none transition-colors focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                >
                  {accounts.map((a) => (
                    <option key={a.bank_name} value={a.bank_name}>
                      {a.bank_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="tx-receiver-bank" className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E5E7EB]">
                  Receiver Bank
                </label>
                <select
                  id="tx-receiver-bank"
                  name="receiver_bank"
                  required
                  value={receiverBank}
                  onChange={(e) => handleReceiverBankChange(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-sm outline-none transition-colors focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                >
                  {accounts.map((a) => (
                    <option key={a.bank_name} value={a.bank_name}>
                      {a.bank_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="tx-receiver-acct" className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E5E7EB]">
                  Receiver Account
                </label>
                <input
                  id="tx-receiver-acct"
                  name="receiver_account"
                  type="text"
                  required
                  minLength={4}
                  value={receiverAccount}
                  onChange={(e) => setReceiverAccount(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-sm outline-none transition-colors focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>

              <div>
                <label htmlFor="tx-amount" className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E5E7EB]">
                  Amount (INR)
                </label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-[#6E6E73]">
                    ₹
                  </span>
                  <input
                    id="tx-amount"
                    name="amount_inr"
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] pl-7 pr-3 text-sm font-medium tabular-nums outline-none transition-colors focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[25000, 150000, 500000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmount(String(preset))}
                      className="rounded-lg border border-[#E5E5EA] bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] dark:border-[#262C3A] dark:bg-[#1B202C] dark:text-[#98A0B3]"
                    >
                      {formatINR(preset)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="tx-reference" className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E5E7EB]">
                  Transaction Reference
                </label>
                <button
                  type="button"
                  onClick={() => setReference(`DGBK-${Math.floor(100000 + Math.random() * 900000)}`)}
                  className="text-[11px] font-medium text-[#0071E3] hover:underline"
                >
                  Generate Ref
                </button>
              </div>
              <input
                id="tx-reference"
                name="reference"
                type="text"
                required
                minLength={2}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-sm outline-none transition-colors focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
            </div>

            <div>
              <label htmlFor="tx-description" className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E5E7EB]">
                Description
              </label>
              <textarea
                id="tx-description"
                name="description"
                rows={3}
                required
                minLength={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 text-sm outline-none transition-colors focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
            </div>

            {error && (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0071E3] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0062C4] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Signing &amp; Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Create &amp; Sign Transaction
                </>
              )}
            </button>
          </form>
        </Card>

        {/* Cryptographic Details Panel */}
        <Card className="lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight">Cryptographic Details Panel</h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E5EA] bg-[#F9FAFB] px-2.5 py-0.5 text-[11px] font-medium text-[#6E6E73] dark:border-[#262C3A] dark:bg-[#1B202C] dark:text-[#98A0B3]">
              <Lock className="h-3 w-3 text-[#0071E3]" />
              RSA-PSS-SHA256
            </span>
          </div>

          {!result ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-dashed border-[#D1D1D6] bg-[#F9FAFB] p-5 text-center dark:border-[#2C3344] dark:bg-[#1B202C]">
                <KeyRound className="mx-auto h-7 w-7 text-[#0071E3]" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold">Ready for Cryptographic Signing</p>
                <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#98A0B3]">
                  Submit the form to execute real server-side SHA-256 hashing, RSA-PSS digital signing, HMAC-SHA256 authentication, and verification logging.
                </p>
              </div>

              <ol className="space-y-2.5 text-xs text-[#6E6E73] dark:text-[#98A0B3]">
                {[
                  "Validate transaction fields & institutional limits",
                  "Serialize canonical JSON payload with sorted keys",
                  "Compute deterministic SHA-256 integrity hash",
                  "Sign payload with sender bank's server-only RSA-2048 private key (RSA-PSS)",
                  "Authenticate request with server-managed HMAC-SHA256 tag",
                  "Verify all cryptographic layers and commit to SQLite audit log",
                ].map((step, idx) => (
                  <li key={step} className="flex items-center gap-2.5 rounded-xl border border-[#E5E5EA] px-3 py-2 dark:border-[#262C3A]">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0071E3]/10 font-mono text-[11px] font-semibold text-[#0071E3]">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <div className="mt-4 space-y-3.5" role="status" aria-live="polite">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                    Transaction Signed &amp; Cryptographically Verified ({result.transaction.verification_time_ms} ms)
                  </span>
                </div>
                <StatusBadge status={result.transaction.final_result} size="md" />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">Transaction ID</span>
                    <CopyButton value={result.transaction.transaction_id} label="ID" compact />
                  </div>
                  <p className="mt-1 font-mono text-xs font-semibold text-[#0071E3]">
                    {result.transaction.transaction_id}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                  <span className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">Public Key Identifier</span>
                  <p className="mt-1 font-mono text-xs font-semibold">
                    {result.transaction.public_key_id}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E5EA] p-3 dark:border-[#262C3A]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98A0B3]">
                    SHA-256 Hash
                  </span>
                  <CopyButton value={result.transaction.sha256_hash} label="Hash" compact />
                </div>
                <p className="mt-1 break-all font-mono text-xs">{result.transaction.sha256_hash}</p>
              </div>

              <div className="rounded-xl border border-[#E5E5EA] p-3 dark:border-[#262C3A]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98A0B3]">
                    RSA-PSS Signature (Base64)
                  </span>
                  <CopyButton value={result.transaction.rsa_signature_b64} label="Signature" compact />
                </div>
                <p className="mt-1 max-h-24 overflow-y-auto break-all font-mono text-[11px] text-[#3A3A3C] dark:text-[#CBD5E1]">
                  {result.transaction.rsa_signature_b64}
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E5EA] p-3 dark:border-[#262C3A]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98A0B3]">
                    Verification Status Checks
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <div className="rounded-lg border border-[#E5E5EA] bg-[#F9FAFB] p-2 dark:border-[#262C3A] dark:bg-[#1B202C]">
                    <p className="mb-1 text-[10px] font-medium text-[#6E6E73]">SHA-256</p>
                    <StatusBadge status={result.transaction.sha256_status} />
                  </div>
                  <div className="rounded-lg border border-[#E5E5EA] bg-[#F9FAFB] p-2 dark:border-[#262C3A] dark:bg-[#1B202C]">
                    <p className="mb-1 text-[10px] font-medium text-[#6E6E73]">RSA-PSS</p>
                    <StatusBadge status={result.transaction.rsa_status} />
                  </div>
                  <div className="rounded-lg border border-[#E5E5EA] bg-[#F9FAFB] p-2 dark:border-[#262C3A] dark:bg-[#1B202C]">
                    <p className="mb-1 text-[10px] font-medium text-[#6E6E73]">HMAC-SHA256</p>
                    <StatusBadge status={result.transaction.hmac_status} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
