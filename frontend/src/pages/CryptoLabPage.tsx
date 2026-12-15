import { useEffect, useState } from "react";
import {
  Calculator,
  CheckCircle2,
  FlaskConical,
  Hash,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { api } from "../api/client";
import { MathematicsLabCard } from "../components/MathematicsLabCard";
import { Card, CopyButton, StatusBadge } from "../components/UIPrimitives";
import type { LabKeyInfo } from "../types";

type LabTab = "sha256" | "rsa" | "hmac" | "math";

export function CryptoLabPage() {
  const [activeTab, setActiveTab] = useState<LabTab>("sha256");

  // SHA-256 state
  const [msgA, setMsgA] = useState("DigiBank: Transfer INR 250000.00 to HDFC-9920-4418-02");
  const [msgB, setMsgB] = useState("DigiBank: Transfer INR 250000.01 to HDFC-9920-4418-02");
  const [shaResult, setShaResult] = useState<Awaited<ReturnType<typeof api.analyzeSha256>> | null>(null);
  const [shaLoading, setShaLoading] = useState(false);

  // RSA-PSS state
  const [labKeys, setLabKeys] = useState<LabKeyInfo[]>([]);
  const [selectedKeyId, setSelectedKeyId] = useState("");
  const [newKeyLabel, setNewKeyLabel] = useState("Treasury Signing Key");
  const [newKeySize, setNewKeySize] = useState<2048 | 3072>(2048);
  const [rsaMessage, setRsaMessage] = useState('{"amount":250000,"currency":"INR","to":"HDFC"}');
  const [rsaVerifyMsg, setRsaVerifyMsg] = useState('{"amount":250000,"currency":"INR","to":"HDFC"}');
  const [rsaSig, setRsaSig] = useState("");
  const [rsaVerifyResult, setRsaVerifyResult] = useState<{
    valid: boolean;
    status: string;
    message_sha256: string;
  } | null>(null);
  const [rsaLoading, setRsaLoading] = useState(false);

  // HMAC state
  const [hmacMsg, setHmacMsg] = useState("TXN-AUTH|DIGIBANK|INR|125000.00");
  const [hmacVerifyMsg, setHmacVerifyMsg] = useState("TXN-AUTH|DIGIBANK|INR|125000.00");
  const [hmacTag, setHmacTag] = useState("");
  const [hmacVerifyRes, setHmacVerifyRes] = useState<{
    valid: boolean;
    status: string;
    expected_hmac: string;
  } | null>(null);
  const [hmacLoading, setHmacLoading] = useState(false);

  // Math foundation state
  const [mathA, setMathA] = useState("17");
  const [mathB, setMathB] = useState("3120");
  const [mathRes, setMathRes] = useState<Awaited<ReturnType<typeof api.computeMathFoundation>> | null>(null);
  const [mathLoading, setMathLoading] = useState(false);

  const [labError, setLabError] = useState<string | null>(null);

  useEffect(() => {
    runSha256();
    api
      .listLabRsaKeys()
      .then((keys) => {
        setLabKeys(keys);
        if (keys[0]) setSelectedKeyId(keys[0].key_id);
      })
      .catch(() => {});
    runMath(17, 3120);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runSha256() {
    setLabError(null);
    if (!msgA.trim()) return;
    setShaLoading(true);
    try {
      const res = await api.analyzeSha256(msgA, msgB);
      setShaResult(res);
    } catch (err) {
      setLabError(err instanceof Error ? err.message : "SHA-256 computation failed");
    } finally {
      setShaLoading(false);
    }
  }

  function flipOneChar() {
    if (!msgA) return;
    const last = msgA[msgA.length - 1];
    const nextChar = last === "0" ? "1" : last === "1" ? "2" : String.fromCharCode(last.charCodeAt(0) + 1);
    setMsgB(msgA.slice(0, -1) + nextChar);
  }

  async function handleGenerateKey() {
    setLabError(null);
    setRsaLoading(true);
    try {
      const created = await api.generateLabRsaKey(newKeyLabel || "Lab RSA Key", newKeySize);
      setLabKeys((prev) => [created, ...prev]);
      setSelectedKeyId(created.key_id);
      setRsaSig("");
      setRsaVerifyResult(null);
    } catch (err) {
      setLabError(err instanceof Error ? err.message : "Key generation failed");
    } finally {
      setRsaLoading(false);
    }
  }

  async function handleRsaSign() {
    if (!selectedKeyId) return;
    setLabError(null);
    setRsaLoading(true);
    try {
      const res = await api.signLabRsa(selectedKeyId, rsaMessage);
      setRsaSig(res.signature_b64);
      setRsaVerifyMsg(rsaMessage);
      setRsaVerifyResult(null);
    } catch (err) {
      setLabError(err instanceof Error ? err.message : "RSA-PSS signing failed");
    } finally {
      setRsaLoading(false);
    }
  }

  async function handleRsaVerify(overrideMsg?: string, overrideSig?: string) {
    if (!selectedKeyId || !(overrideSig ?? rsaSig)) return;
    setLabError(null);
    setRsaLoading(true);
    try {
      const res = await api.verifyLabRsa(
        selectedKeyId,
        overrideMsg ?? rsaVerifyMsg,
        overrideSig ?? rsaSig
      );
      setRsaVerifyResult(res);
    } catch (err) {
      setLabError(err instanceof Error ? err.message : "RSA-PSS verification failed");
    } finally {
      setRsaLoading(false);
    }
  }

  async function handleGenerateHmac() {
    setLabError(null);
    setHmacLoading(true);
    try {
      const res = await api.generateLabHmac(hmacMsg);
      setHmacTag(res.hmac_digest);
      setHmacVerifyMsg(hmacMsg);
      setHmacVerifyRes(null);
    } catch (err) {
      setLabError(err instanceof Error ? err.message : "HMAC generation failed");
    } finally {
      setHmacLoading(false);
    }
  }

  async function handleVerifyHmac(overrideTag?: string) {
    const tag = overrideTag ?? hmacTag;
    if (!tag.trim()) return;
    setLabError(null);
    setHmacLoading(true);
    try {
      const res = await api.verifyLabHmac(hmacVerifyMsg, tag);
      setHmacVerifyRes(res);
    } catch (err) {
      setLabError(err instanceof Error ? err.message : "HMAC verification failed");
    } finally {
      setHmacLoading(false);
    }
  }

  async function runMath(aVal?: number, bVal?: number) {
    const a = aVal ?? Number(mathA);
    const b = bVal ?? Number(mathB);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1) {
      setLabError("Enter positive integers a and b (>= 1).");
      return;
    }
    setLabError(null);
    setMathLoading(true);
    try {
      const res = await api.computeMathFoundation(a, b);
      setMathRes(res);
    } catch (err) {
      setLabError(err instanceof Error ? err.message : "Math computation failed");
    } finally {
      setMathLoading(false);
    }
  }

  const activeLabKey = labKeys.find((k) => k.key_id === selectedKeyId);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0071E3]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0071E3]">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            Interactive Cryptographic Sandbox
          </span>
          <span className="text-xs text-[#6E6E73] dark:text-[#98A0B3]">
            RSA-PSS Only · Server-Side Execution
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-white">
          Cryptography Lab
        </h1>
        <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#98A0B3]">
          Experiment directly with FastAPI cryptographic primitives: SHA-256 avalanche effects, RSA-PSS digital signatures, HMAC-SHA256 authentication, and RSA number theory.
        </p>
      </div>

      {/* Tab selector */}
      <div
        role="tablist"
        aria-label="Cryptography Lab Modules"
        className="inline-flex flex-wrap gap-1 rounded-2xl border border-[#E5E5EA] bg-white p-1.5 shadow-sm dark:border-[#262C3A] dark:bg-[#141821]"
      >
        {[
          { id: "sha256" as LabTab, label: "SHA-256 & Avalanche", icon: Hash },
          { id: "rsa" as LabTab, label: "RSA-PSS Digital Signature", icon: KeyRound },
          { id: "hmac" as LabTab, label: "HMAC-SHA256", icon: ShieldCheck },
          { id: "math" as LabTab, label: "Mathematical Foundation", icon: Calculator },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                active
                  ? "bg-[#0071E3] text-white shadow-sm"
                  : "text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F] dark:text-[#98A0B3] dark:hover:bg-[#1B202C] dark:hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {labError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {labError}
        </div>
      )}

      {/* TAB 1: SHA-256 */}
      {activeTab === "sha256" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Input Messages</h2>
              <button
                type="button"
                onClick={flipOneChar}
                className="rounded-lg border border-[#E5E5EA] bg-[#F9FAFB] px-2.5 py-1 text-xs font-medium text-[#0071E3] hover:bg-[#EFEFF4] dark:border-[#262C3A] dark:bg-[#1B202C]"
              >
                Flip 1 Character in B
              </button>
            </div>

            <div>
              <label htmlFor="sha-msg-a" className="block text-xs font-medium text-[#6E6E73]">
                Original Message (Input A)
              </label>
              <textarea
                id="sha-msg-a"
                rows={3}
                value={msgA}
                onChange={(e) => setMsgA(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
            </div>

            <div>
              <label htmlFor="sha-msg-b" className="block text-xs font-medium text-[#6E6E73]">
                Modified Message (Input B — Compare Avalanche)
              </label>
              <textarea
                id="sha-msg-b"
                rows={3}
                value={msgB}
                onChange={(e) => setMsgB(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
            </div>

            <button
              type="button"
              onClick={runSha256}
              disabled={shaLoading}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0071E3] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0062C4] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${shaLoading ? "animate-spin" : ""}`} />
              Compute &amp; Compare SHA-256
            </button>
          </Card>

          <Card className="space-y-4 lg:col-span-6">
            <h2 className="text-base font-semibold">Digest Comparison &amp; Avalanche Effect</h2>
            {shaResult && (
              <div className="space-y-3.5">
                <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3.5 dark:border-[#262C3A] dark:bg-[#1B202C]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#6E6E73]">SHA-256(Input A)</span>
                    <CopyButton value={shaResult.hash_a} label="Hash A" compact />
                  </div>
                  <p className="mt-1.5 break-all font-mono text-xs text-[#0071E3]">{shaResult.hash_a}</p>
                </div>

                {shaResult.hash_b && (
                  <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3.5 dark:border-[#262C3A] dark:bg-[#1B202C]">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#6E6E73]">SHA-256(Input B)</span>
                      <CopyButton value={shaResult.hash_b} label="Hash B" compact />
                    </div>
                    <p className="mt-1.5 break-all font-mono text-xs">
                      {shaResult.hash_b.split("").map((ch, idx) => {
                        const diff = shaResult.hash_a[idx] !== ch;
                        return (
                          <span
                            key={idx}
                            className={
                              diff
                                ? "font-semibold text-rose-600 dark:text-rose-400"
                                : "text-emerald-600 dark:text-emerald-400"
                            }
                          >
                            {ch}
                          </span>
                        );
                      })}
                    </p>
                  </div>
                )}

                {shaResult.avalanche && (
                  <div className="rounded-xl border border-[#E5E5EA] p-4 dark:border-[#262C3A]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">Avalanche Bit Diffusion</span>
                      <span className="font-mono font-semibold text-[#0071E3]">
                        {shaResult.avalanche.differing_bits} / {shaResult.avalanche.total_bits} bits changed (
                        {shaResult.avalanche.avalanche_percent}%)
                      </span>
                    </div>
                    <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EFEFF4] dark:bg-[#1B202C]">
                      <div
                        className="h-full rounded-full bg-[#0071E3] transition-all duration-300"
                        style={{ width: `${shaResult.avalanche.avalanche_percent}%` }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">
                      {shaResult.avalanche.differing_hex_chars} of 64 hex characters differ. Ideal cryptographic hash functions flip ~50% of output bits for even a 1-bit input change.
                    </p>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: RSA-PSS */}
      {activeTab === "rsa" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">1. Server-Side RSA Keypair</h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <Lock className="h-3 w-3" /> Private Key Server-Only
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label htmlFor="lab-key-label" className="block text-[11px] text-[#6E6E73]">
                  Key Label
                </label>
                <input
                  id="lab-key-label"
                  type="text"
                  value={newKeyLabel}
                  onChange={(e) => setNewKeyLabel(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>
              <div>
                <label htmlFor="lab-key-size" className="block text-[11px] text-[#6E6E73]">
                  Key Size
                </label>
                <select
                  id="lab-key-size"
                  value={newKeySize}
                  onChange={(e) => setNewKeySize(Number(e.target.value) as 2048 | 3072)}
                  className="mt-1 h-9 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-2 text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                >
                  <option value={2048}>2048-bit</option>
                  <option value={3072}>3072-bit</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerateKey}
              disabled={rsaLoading}
              className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-[#0071E3] px-4 text-xs font-semibold text-white hover:bg-[#0062C4] disabled:opacity-60"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Generate Fresh RSA Keypair
            </button>

            <div>
              <label htmlFor="lab-active-key" className="block text-[11px] font-medium text-[#6E6E73]">
                Active Lab Public Key
              </label>
              <select
                id="lab-active-key"
                value={selectedKeyId}
                onChange={(e) => setSelectedKeyId(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-xs outline-none dark:border-[#262C3A] dark:bg-[#1B202C]"
              >
                {labKeys.map((k) => (
                  <option key={k.key_id} value={k.key_id}>
                    {k.key_id} · {k.label} ({k.key_size}-bit)
                  </option>
                ))}
              </select>
            </div>

            {activeLabKey && (
              <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#6E6E73]">Public Key PEM</span>
                  <CopyButton value={activeLabKey.public_key_pem} label="PEM" compact />
                </div>
                <pre className="mt-1.5 max-h-32 overflow-auto font-mono text-[10px] leading-relaxed text-[#3A3A3C] dark:text-[#CBD5E1]">
                  {activeLabKey.public_key_pem}
                </pre>
              </div>
            )}
          </Card>

          <Card className="space-y-4 lg:col-span-7">
            <h2 className="text-base font-semibold">2. Sign &amp; Verify (RSA-PSS + SHA-256)</h2>

            <div>
              <label htmlFor="rsa-sign-msg" className="block text-xs font-medium text-[#6E6E73]">
                Transaction / Message to Sign
              </label>
              <textarea
                id="rsa-sign-msg"
                rows={2}
                value={rsaMessage}
                onChange={(e) => setRsaMessage(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
              <button
                type="button"
                onClick={handleRsaSign}
                disabled={rsaLoading || !selectedKeyId}
                className="mt-2 inline-flex h-9 items-center gap-2 rounded-xl bg-[#0071E3] px-4 text-xs font-semibold text-white hover:bg-[#0062C4] disabled:opacity-60"
              >
                Sign with Private Key (RSA-PSS)
              </button>
            </div>

            {rsaSig && (
              <div className="space-y-3 border-t border-[#E5E5EA] pt-4 dark:border-[#262C3A]">
                <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#6E6E73]">Generated RSA-PSS Signature</span>
                    <CopyButton value={rsaSig} label="Sig" compact />
                  </div>
                  <p className="mt-1 max-h-20 overflow-y-auto break-all font-mono text-[11px]">{rsaSig}</p>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="rsa-verify-msg" className="block text-xs font-medium text-[#6E6E73]">
                      Message to Verify (Edit to test Invalid Signature rejection)
                    </label>
                    <button
                      type="button"
                      onClick={() => setRsaVerifyMsg((m) => m + " [TAMPERED]")}
                      className="text-[11px] font-medium text-rose-600 hover:underline dark:text-rose-400"
                    >
                      Tamper Message
                    </button>
                  </div>
                  <textarea
                    id="rsa-verify-msg"
                    rows={2}
                    value={rsaVerifyMsg}
                    onChange={(e) => setRsaVerifyMsg(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleRsaVerify()}
                    disabled={rsaLoading}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1D1D1F] px-4 text-xs font-semibold text-white hover:bg-black dark:bg-white dark:text-[#1D1D1F]"
                  >
                    Verify with Public Key
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const corrupted = (rsaSig[0] === "A" ? "B" : "A") + rsaSig.slice(1);
                      setRsaSig(corrupted);
                      handleRsaVerify(rsaVerifyMsg, corrupted);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    Corrupt Signature &amp; Verify
                  </button>
                </div>

                {rsaVerifyResult && (
                  <div
                    role="status"
                    className={`flex items-center justify-between rounded-xl border p-3.5 ${
                      rsaVerifyResult.valid
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                        : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      {rsaVerifyResult.valid ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      )}
                      {rsaVerifyResult.status}
                    </div>
                    <StatusBadge status={rsaVerifyResult.valid ? "Valid" : "Invalid"} />
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: HMAC-SHA256 */}
      {activeTab === "hmac" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-6">
            <h2 className="text-base font-semibold">Generate HMAC-SHA256 Tag</h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#98A0B3]">
              Uses a persistent server-managed 256-bit shared secret created with <code className="font-mono">secrets.token_bytes(32)</code>.
            </p>
            <div>
              <label htmlFor="hmac-gen-msg" className="block text-xs font-medium text-[#6E6E73]">
                Payload Message
              </label>
              <textarea
                id="hmac-gen-msg"
                rows={3}
                value={hmacMsg}
                onChange={(e) => setHmacMsg(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
            </div>
            <button
              type="button"
              onClick={handleGenerateHmac}
              disabled={hmacLoading}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0071E3] px-4 text-xs font-semibold text-white hover:bg-[#0062C4] disabled:opacity-60"
            >
              Generate HMAC-SHA256
            </button>

            {hmacTag && (
              <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3.5 dark:border-[#262C3A] dark:bg-[#1B202C]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#6E6E73]">HMAC-SHA256 Digest</span>
                  <CopyButton value={hmacTag} label="HMAC" compact />
                </div>
                <p className="mt-1.5 break-all font-mono text-xs text-[#0071E3]">{hmacTag}</p>
              </div>
            )}
          </Card>

          <Card className="space-y-4 lg:col-span-6">
            <h2 className="text-base font-semibold">Verify Message Authentication</h2>
            <div>
              <label htmlFor="hmac-verify-msg" className="block text-xs font-medium text-[#6E6E73]">
                Message to Authenticate
              </label>
              <textarea
                id="hmac-verify-msg"
                rows={2}
                value={hmacVerifyMsg}
                onChange={(e) => setHmacVerifyMsg(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
            </div>
            <div>
              <label htmlFor="hmac-verify-tag" className="block text-xs font-medium text-[#6E6E73]">
                Provided HMAC Tag (Modify to test rejection)
              </label>
              <input
                id="hmac-verify-tag"
                type="text"
                value={hmacTag}
                onChange={(e) => setHmacTag(e.target.value)}
                placeholder="Generate or paste 64-char hex HMAC..."
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleVerifyHmac()}
                disabled={hmacLoading || !hmacTag}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1D1D1F] px-4 text-xs font-semibold text-white hover:bg-black disabled:opacity-50 dark:bg-white dark:text-[#1D1D1F]"
              >
                Verify HMAC
              </button>
              <button
                type="button"
                disabled={!hmacTag}
                onClick={() => {
                  const bad = (hmacTag[0] === "0" ? "f" : "0") + hmacTag.slice(1);
                  setHmacTag(bad);
                  handleVerifyHmac(bad);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                Submit Invalid HMAC
              </button>
            </div>

            {hmacVerifyRes && (
              <div
                role="status"
                className={`rounded-xl border p-3.5 ${
                  hmacVerifyRes.valid
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                    : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">{hmacVerifyRes.status}</span>
                  <StatusBadge status={hmacVerifyRes.valid ? "Valid" : "Invalid"} />
                </div>
                <p className="mt-2 break-all font-mono text-[11px] opacity-85">
                  Expected: {hmacVerifyRes.expected_hmac}
                </p>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 4: Mathematical Foundation */}
      {activeTab === "math" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="space-y-4 lg:col-span-5">
            <h2 className="text-base font-semibold">Euclidean, Extended Euclidean &amp; Modular Inverse</h2>
            <p className="text-xs leading-relaxed text-[#6E6E73] dark:text-[#98A0B3]">
              RSA key generation chooses public exponent <code className="font-mono">e</code> and computes <code className="font-mono">φ(n) = (p−1)(q−1)</code>. Using the Euclidean algorithm we confirm <code className="font-mono">gcd(e, φ(n)) = 1</code>, and with the Extended Euclidean Algorithm we compute private exponent <code className="font-mono">d ≡ e⁻¹ (mod φ(n))</code>.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="math-a" className="block text-xs font-medium text-[#6E6E73]">
                  a (Public Exponent e)
                </label>
                <input
                  id="math-a"
                  type="number"
                  min={1}
                  value={mathA}
                  onChange={(e) => setMathA(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-sm outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>
              <div>
                <label htmlFor="math-b" className="block text-xs font-medium text-[#6E6E73]">
                  b (Totient φ(n))
                </label>
                <input
                  id="math-b"
                  type="number"
                  min={1}
                  value={mathB}
                  onChange={(e) => setMathB(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-sm outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => runMath()}
                disabled={mathLoading}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#0071E3] px-4 text-xs font-semibold text-white hover:bg-[#0062C4]"
              >
                Compute Algorithm Trace
              </button>
              <button
                type="button"
                onClick={() => {
                  setMathA("17");
                  setMathB("3120");
                  runMath(17, 3120);
                }}
                className="rounded-xl border border-[#E5E5EA] px-3 py-1.5 text-xs font-medium hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:hover:bg-[#1B202C]"
              >
                Classic RSA (e=17, φ=3120)
              </button>
            </div>

            {mathRes && (
              <div className="space-y-2.5 border-t border-[#E5E5EA] pt-4 text-xs dark:border-[#262C3A]">
                <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                  <p className="font-semibold text-[#0071E3]">RSA Relevance</p>
                  <p className="mt-1 text-[#6E6E73] dark:text-[#98A0B3]">{mathRes.rsa_relevance.summary}</p>
                  <p className="mt-1 text-[#6E6E73] dark:text-[#98A0B3]">{mathRes.rsa_relevance.private_exponent}</p>
                </div>
              </div>
            )}
          </Card>

          <Card className="space-y-4 lg:col-span-7">
            {mathRes && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                    <span className="text-[11px] text-[#6E6E73]">Euclidean GCD</span>
                    <p className="mt-1 font-mono text-lg font-semibold">
                      {mathRes.euclidean.gcd}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                    <span className="text-[11px] text-[#6E6E73]">Bézout Coefficients</span>
                    <p className="mt-1 font-mono text-xs font-semibold">
                      x = {mathRes.extended_euclidean.x}, y = {mathRes.extended_euclidean.y}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                    <span className="text-[11px] text-[#6E6E73]">Modular Inverse d</span>
                    <p className="mt-1 font-mono text-lg font-semibold text-[#0071E3]">
                      {mathRes.modular_inverse?.modular_inverse ?? "None"}
                    </p>
                  </div>
                </div>

                {mathRes.modular_inverse && (
                  <div
                    className={`rounded-xl border p-3 text-xs ${
                      mathRes.modular_inverse.exists
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
                        : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                    }`}
                  >
                    <p className="font-semibold">{mathRes.modular_inverse.message}</p>
                    {mathRes.modular_inverse.verification && (
                      <p className="mt-1 font-mono text-[11px]">{mathRes.modular_inverse.verification}</p>
                    )}
                  </div>
                )}

                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#6E6E73]">
                    Euclidean Division Steps
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-[#E5E5EA] dark:border-[#262C3A]">
                    <table className="w-full text-left font-mono text-xs">
                      <thead className="bg-[#F9FAFB] text-[11px] text-[#6E6E73] dark:bg-[#1B202C]">
                        <tr>
                          <th className="px-3 py-2">Step</th>
                          <th className="px-3 py-2">Equation</th>
                          <th className="px-3 py-2">Quotient</th>
                          <th className="px-3 py-2">Remainder</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5EA] dark:divide-[#262C3A]">
                        {mathRes.euclidean.steps.map((s, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2">{idx + 1}</td>
                            <td className="px-3 py-2">
                              {s.dividend} = {s.quotient} × {s.divisor} + {s.remainder}
                            </td>
                            <td className="px-3 py-2">{s.quotient}</td>
                            <td className="px-3 py-2 font-semibold text-[#0071E3]">{s.remainder}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {/* Mathematics Lab card inside Security Lab > Cryptography Lab */}
      <MathematicsLabCard />
    </div>
  );
}
