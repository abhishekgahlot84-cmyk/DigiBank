import { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  KeyRound,
  Play,
  ShieldAlert,
  ShieldX,
} from "lucide-react";
import { api } from "../api/client";
import { Card, CopyButton, StatusBadge } from "../components/UIPrimitives";
import type { Account, AttackSimulationResponse } from "../types";
import { formatINR } from "../utils/format";

interface AttackSimulatorPageProps {
  accounts: Account[];
  onSimulationLogged: () => void;
}

const SCENARIOS: Array<{
  id: "message_tampering" | "invalid_signature" | "invalid_hmac";
  title: string;
  subtitle: string;
  expected: string;
  icon: typeof AlertTriangle;
}> = [
  {
    id: "message_tampering",
    title: "Message Tampering",
    subtitle: "Modify transaction amount after server RSA-PSS signing and verify.",
    expected: "Expected: Rejected (SHA-256, RSA-PSS & HMAC fail)",
    icon: AlertTriangle,
  },
  {
    id: "invalid_signature",
    title: "Invalid Signature",
    subtitle: "Submit a forged or corrupted RSA-PSS signature for a valid payload.",
    expected: "Expected: Rejected (RSA-PSS check fails)",
    icon: KeyRound,
  },
  {
    id: "invalid_hmac",
    title: "Invalid HMAC",
    subtitle: "Submit a transaction with an incorrect HMAC-SHA256 authentication tag.",
    expected: "Expected: Rejected (HMAC check fails)",
    icon: ShieldX,
  },
];

export function AttackSimulatorPage({ accounts, onSimulationLogged }: AttackSimulatorPageProps) {
  const [attackType, setAttackType] = useState<"message_tampering" | "invalid_signature" | "invalid_hmac">(
    "message_tampering"
  );
  const [senderBank, setSenderBank] = useState("DigiBank India Core");
  const [receiverBank, setReceiverBank] = useState("HDFC Institutional Treasury");
  const [originalAmount, setOriginalAmount] = useState("50000");
  const [tamperedAmount, setTamperedAmount] = useState("500000");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AttackSimulationResponse | null>(null);

  async function handleRunSimulation(selectedType?: typeof attackType) {
    const mode = selectedType ?? attackType;
    setAttackType(mode);
    setError(null);
    setRunning(true);
    try {
      const receiverAcct =
        accounts.find((a) => a.bank_name === receiverBank)?.account_number ?? "HDFC-9920-4418-02";
      const res = await api.simulateAttack({
        attack_type: mode,
        sender_bank: senderBank,
        receiver_bank: receiverBank,
        receiver_account: receiverAcct,
        original_amount_inr: Math.max(1, Number(originalAmount) || 50000),
        tampered_amount_inr: Math.max(1, Number(tamperedAmount) || 500000),
        description: "Controlled local cryptographic security verification drill",
        reference: `SIM-${mode.slice(0, 4).toUpperCase()}-01`,
      });
      setResult(res);
      onSimulationLogged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            Controlled Local Security Testing
          </span>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-white">
            Attack Simulator
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#6E6E73] dark:text-[#98A0B3]">
            Verify how DigiBank&apos;s cryptographic engine detects and rejects message tampering, forged RSA-PSS signatures, and invalid HMAC tags in real time.
          </p>
        </div>
      </div>

      {/* Three Scenario Selector Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {SCENARIOS.map((sc) => {
          const Icon = sc.icon;
          const active = attackType === sc.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => handleRunSimulation(sc.id)}
              disabled={running}
              className={`rounded-2xl border p-5 text-left transition-all ${
                active
                  ? "border-[#0071E3] bg-[#0071E3]/5 shadow-cardHover dark:bg-[#0071E3]/10"
                  : "border-[#E5E5EA] bg-white shadow-card hover:border-[#C7C7CC] dark:border-[#262C3A] dark:bg-[#141821]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    active ? "bg-[#0071E3] text-white" : "bg-[#F5F5F7] text-[#1D1D1F] dark:bg-[#1B202C] dark:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                  Test Scenario
                </span>
              </div>
              <h2 className="mt-3 text-sm font-semibold">{sc.title}</h2>
              <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#98A0B3]">{sc.subtitle}</p>
              <p className="mt-2.5 text-[11px] font-medium text-[#0071E3]">{sc.expected}</p>
            </button>
          );
        })}
      </div>

      {/* Simulation Controls */}
      <Card>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <div>
            <label htmlFor="sim-sender" className="block text-[11px] font-medium text-[#6E6E73]">
              Sender Bank
            </label>
            <select
              id="sim-sender"
              value={senderBank}
              onChange={(e) => setSenderBank(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-xs outline-none dark:border-[#262C3A] dark:bg-[#1B202C]"
            >
              {accounts.map((a) => (
                <option key={a.bank_name} value={a.bank_name}>
                  {a.bank_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sim-receiver" className="block text-[11px] font-medium text-[#6E6E73]">
              Receiver Bank
            </label>
            <select
              id="sim-receiver"
              value={receiverBank}
              onChange={(e) => setReceiverBank(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-xs outline-none dark:border-[#262C3A] dark:bg-[#1B202C]"
            >
              {accounts.map((a) => (
                <option key={a.bank_name} value={a.bank_name}>
                  {a.bank_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sim-orig-amt" className="block text-[11px] font-medium text-[#6E6E73]">
              Original Amount (INR)
            </label>
            <input
              id="sim-orig-amt"
              type="number"
              min={1}
              value={originalAmount}
              onChange={(e) => setOriginalAmount(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-xs font-medium tabular-nums outline-none dark:border-[#262C3A] dark:bg-[#1B202C]"
            />
          </div>

          <div>
            <label htmlFor="sim-tamp-amt" className="block text-[11px] font-medium text-[#6E6E73]">
              Tampered Amount (if tampering)
            </label>
            <input
              id="sim-tamp-amt"
              type="number"
              min={1}
              disabled={attackType !== "message_tampering"}
              value={tamperedAmount}
              onChange={(e) => setTamperedAmount(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-xs font-medium tabular-nums outline-none disabled:opacity-50 dark:border-[#262C3A] dark:bg-[#1B202C]"
            />
          </div>

          <button
            type="button"
            onClick={() => handleRunSimulation()}
            disabled={running}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#0071E3] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0062C4] disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            {running ? "Executing..." : "Run Attack Test"}
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}
      </Card>

      {/* Simulation Results */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-5"
        >
          {/* Final Result Banner */}
          <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-5 dark:border-rose-900/60 dark:bg-rose-950/30 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <StatusBadge status={result.final_result} size="md" />
                <span className="font-mono text-xs text-rose-800 dark:text-rose-200">
                  {result.transaction_id} · {result.verification_time_ms} ms
                </span>
              </div>
              <h2 className="mt-2 text-base font-semibold text-rose-950 dark:text-rose-100">
                {result.attack_title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-rose-900/80 dark:text-rose-200/80">
                {result.explanation}
              </p>
            </div>
            <div className="shrink-0">
              <CopyButton value={result.verification_id} label={`Log ${result.verification_id}`} />
            </div>
          </div>

          {/* Original vs Modified Transaction */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Original Signed Transaction</h3>
                <StatusBadge status="Valid" />
              </div>
              <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 text-xs dark:border-[#262C3A] dark:bg-[#1B202C]">
                <p className="text-[#6E6E73] dark:text-[#98A0B3]">Signed Amount</p>
                <p className="mt-0.5 text-base font-semibold tabular-nums">
                  {formatINR(result.original_transaction.amount_inr)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E5EA] p-3 text-xs dark:border-[#262C3A]">
                <p className="text-[11px] font-medium text-[#6E6E73]">Original SHA-256 Digest</p>
                <p className="mt-1 break-all font-mono text-[11px] text-[#0071E3]">
                  {result.original_transaction.sha256_hash}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E5EA] p-3 text-xs dark:border-[#262C3A]">
                <p className="text-[11px] font-medium text-[#6E6E73]">Original Canonical Payload</p>
                <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px]">
                  {result.original_transaction.canonical_payload}
                </pre>
              </div>
            </Card>

            <Card className="space-y-3 border-rose-200 dark:border-rose-900/50">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-300">
                  Modified / Attacked Request
                </h3>
                <StatusBadge status={result.final_result} />
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-xs dark:border-rose-900/50 dark:bg-rose-950/20">
                <p className="text-rose-700 dark:text-rose-300">Submitted Amount</p>
                <p className="mt-0.5 flex items-center gap-2 text-base font-semibold tabular-nums">
                  <span>{formatINR(result.modified_transaction.amount_inr)}</span>
                  {result.modified_transaction.amount_inr !== result.original_transaction.amount_inr && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600">
                      <ArrowRight className="h-3 w-3" /> Altered after signing
                    </span>
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E5EA] p-3 text-xs dark:border-[#262C3A]">
                <p className="text-[11px] font-medium text-[#6E6E73]">Recomputed SHA-256 Digest</p>
                <p className="mt-1 break-all font-mono text-[11px] text-rose-600 dark:text-rose-400">
                  {result.modified_transaction.computed_sha256}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E5EA] p-3 text-xs dark:border-[#262C3A]">
                <p className="text-[11px] font-medium text-[#6E6E73]">Submitted Payload &amp; Tags</p>
                <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px]">
                  {result.modified_transaction.canonical_payload}
                </pre>
                <p className="mt-2 font-mono text-[10px] text-[#6E6E73]">
                  RSA Sig: {result.modified_transaction.submitted_rsa_signature_preview}
                </p>
                <p className="mt-0.5 break-all font-mono text-[10px] text-[#6E6E73]">
                  HMAC: {result.modified_transaction.submitted_hmac}
                </p>
              </div>
            </Card>
          </div>

          {/* Verification Process & Security Checks */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <h3 className="text-sm font-semibold">Verification Process Trace</h3>
              <div className="mt-3 space-y-2.5">
                {result.verification_process.map((step) => (
                  <div
                    key={step.step}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3.5 py-2.5 text-xs dark:border-[#262C3A] dark:bg-[#1B202C]"
                  >
                    <div>
                      <p className="font-semibold">{step.step}</p>
                      <p className="mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">{step.detail}</p>
                    </div>
                    <StatusBadge status={step.status} />
                  </div>
                ))}
              </div>
            </Card>

            <Card className="lg:col-span-5">
              <h3 className="text-sm font-semibold">Security Checks Summary</h3>
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-xl border border-[#E5E5EA] p-3 dark:border-[#262C3A]">
                  <span className="font-medium">SHA-256 Digest Check</span>
                  <StatusBadge status={result.security_checks.sha256} />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E5E5EA] p-3 dark:border-[#262C3A]">
                  <span className="font-medium">RSA-PSS Signature Check</span>
                  <StatusBadge status={result.security_checks.rsa_pss} />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E5E5EA] p-3 dark:border-[#262C3A]">
                  <span className="font-medium">HMAC-SHA256 Auth Check</span>
                  <StatusBadge status={result.security_checks.hmac_sha256} />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-3 font-semibold dark:border-rose-900/60 dark:bg-rose-950/30">
                  <span>Final Verification Result</span>
                  <StatusBadge status={result.final_result} size="md" />
                </div>
              </div>
            </Card>
          </div>
        </motion.div>
      )}
    </div>
  );
}
