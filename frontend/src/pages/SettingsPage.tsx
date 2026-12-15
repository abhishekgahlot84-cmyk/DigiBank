import React, { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Lock, Moon, RefreshCw, Save, ShieldCheck, Sun } from "lucide-react";
import { api } from "../api/client";
import { Card, CopyButton } from "../components/UIPrimitives";
import type { SettingsResponse } from "../types";
import { formatDateTime, formatINR } from "../utils/format";

interface SettingsPageProps {
  theme: "light" | "dark";
  onSetTheme: (theme: "light" | "dark") => void;
  onSettingsUpdated: () => void;
}

export function SettingsPage({ theme, onSetTheme, onSettingsUpdated }: SettingsPageProps) {
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [monthlyLimit, setMonthlyLimit] = useState("50000000");
  const [enforceHmac, setEnforceHmac] = useState(true);
  const [enforceRsa, setEnforceRsa] = useState(true);
  const [requireSha, setRequireSha] = useState(true);

  const [saving, setSaving] = useState(false);
  const [rotatingBank, setRotatingBank] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSettings()
      .then((res) => {
        setSettings(res);
        setMonthlyLimit(String(res.policy.monthly_limit_inr));
        setEnforceHmac(res.policy.enforce_hmac);
        setEnforceRsa(res.policy.enforce_rsa_pss);
        setRequireSha(res.policy.require_sha256_integrity);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load settings"));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const updated = await api.updateSettings({
        monthly_limit_inr: Number(monthlyLimit),
        enforce_hmac: enforceHmac,
        enforce_rsa_pss: enforceRsa,
        require_sha256_integrity: requireSha,
      });
      setSettings((prev) => (prev ? { ...prev, policy: updated.policy } : prev));
      setFeedback("Policy settings saved to SQLite.");
      onSettingsUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update settings");
    } finally {
      setSaving(false);
    }
  }

  async function handleRotateKey(bankName: string) {
    setRotatingBank(bankName);
    setFeedback(null);
    setError(null);
    try {
      await api.rotateBankKey(bankName);
      const refreshed = await api.getSettings();
      setSettings(refreshed);
      setFeedback(`Rotated RSA-2048 keypair for ${bankName}. Historical verification keys preserved.`);
      onSettingsUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Key rotation failed");
    } finally {
      setRotatingBank(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-white">
          System &amp; Security Settings
        </h1>
        <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#98A0B3]">
          Manage transaction limits, appearance, cryptographic policy enforcement, and server-side RSA-PSS key rotation.
        </p>
      </div>

      {feedback && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {feedback}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Policy Form */}
        <Card className="lg:col-span-6">
          <form onSubmit={handleSave} className="space-y-5">
            <h2 className="text-base font-semibold">Transaction &amp; Verification Policy</h2>

            <div>
              <label htmlFor="settings-limit" className="block text-xs font-medium text-[#1D1D1F] dark:text-[#E5E7EB]">
                Monthly Transaction Limit (INR)
              </label>
              <input
                id="settings-limit"
                type="number"
                min={100000}
                max={500000000}
                step={50000}
                value={monthlyLimit}
                onChange={(e) => setMonthlyLimit(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-sm font-medium tabular-nums outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
              <p className="mt-1 text-[11px] text-[#6E6E73]">
                Current limit: {formatINR(Number(monthlyLimit) || 0)}
              </p>
            </div>

            <div className="space-y-3 border-t border-[#E5E5EA] pt-4 dark:border-[#262C3A]">
              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                <div>
                  <span className="block text-xs font-semibold">Require SHA-256 Payload Integrity</span>
                  <span className="text-[11px] text-[#6E6E73]">Verify canonical digest before settlement</span>
                </div>
                <input
                  type="checkbox"
                  checked={requireSha}
                  onChange={(e) => setRequireSha(e.target.checked)}
                  className="h-4 w-4 accent-[#0071E3]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                <div>
                  <span className="block text-xs font-semibold">Enforce RSA-PSS-SHA256 Signatures</span>
                  <span className="text-[11px] text-[#6E6E73]">Exclusive digital signature algorithm</span>
                </div>
                <input
                  type="checkbox"
                  checked={enforceRsa}
                  onChange={(e) => setEnforceRsa(e.target.checked)}
                  className="h-4 w-4 accent-[#0071E3]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                <div>
                  <span className="block text-xs font-semibold">Enforce HMAC-SHA256 Channel Auth</span>
                  <span className="text-[11px] text-[#6E6E73]">Constant-time tag comparison</span>
                </div>
                <input
                  type="checkbox"
                  checked={enforceHmac}
                  onChange={(e) => setEnforceHmac(e.target.checked)}
                  className="h-4 w-4 accent-[#0071E3]"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0071E3] px-4 text-xs font-semibold text-white hover:bg-[#0062C4] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Policy Settings"}
            </button>
          </form>
        </Card>

        {/* Appearance & Algorithm Compliance */}
        <div className="space-y-6 lg:col-span-6">
          <Card>
            <h2 className="text-base font-semibold">Appearance</h2>
            <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98A0B3]">
              Default theme is Light mode. Switch cleanly across all pages.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onSetTheme("light")}
                className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-semibold transition-colors ${
                  theme === "light"
                    ? "border-[#0071E3] bg-[#0071E3]/10 text-[#0071E3]"
                    : "border-[#E5E5EA] hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:hover:bg-[#1B202C]"
                }`}
              >
                <Sun className="h-4 w-4" /> Light Mode
              </button>
              <button
                type="button"
                onClick={() => onSetTheme("dark")}
                className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-semibold transition-colors ${
                  theme === "dark"
                    ? "border-[#0071E3] bg-[#0071E3]/10 text-[#0071E3]"
                    : "border-[#E5E5EA] hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:hover:bg-[#1B202C]"
                }`}
              >
                <Moon className="h-4 w-4" /> Dark Mode
              </button>
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0071E3]" />
              <h2 className="text-base font-semibold">Cryptographic Compliance Profile</h2>
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 py-2 dark:border-[#262C3A] dark:bg-[#1B202C]">
                <dt className="text-[#6E6E73]">Digital Signature Algorithm</dt>
                <dd className="font-mono font-semibold text-[#0071E3]">
                  {settings?.policy.signature_algorithm ?? "RSA-PSS-SHA256 Only"}
                </dd>
              </div>
              <div className="flex justify-between rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 py-2 dark:border-[#262C3A] dark:bg-[#1B202C]">
                <dt className="text-[#6E6E73]">Digest Algorithm</dt>
                <dd className="font-mono font-semibold">{settings?.policy.hash_algorithm ?? "SHA-256"}</dd>
              </div>
              <div className="flex justify-between rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 py-2 dark:border-[#262C3A] dark:bg-[#1B202C]">
                <dt className="text-[#6E6E73]">Message Auth Code</dt>
                <dd className="font-mono font-semibold">{settings?.policy.mac_algorithm ?? "HMAC-SHA256"}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>

      {/* Institutional RSA Key Custody & Rotation */}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">Institutional RSA-2048 Key Management</h2>
            <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98A0B3]">
              Rotate an institution&apos;s server-side RSA-PSS signing keypair. Private keys remain strictly server-side.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Lock className="h-3.5 w-3.5" /> HSM Custody
          </span>
        </div>

        <div className="mt-4 divide-y divide-[#E5E5EA] rounded-xl border border-[#E5E5EA] dark:divide-[#262C3A] dark:border-[#262C3A]">
          {(settings?.bank_keys ?? []).map((k) => (
            <div
              key={k.key_id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#0071E3]" />
                  <span className="text-sm font-semibold">{k.bank_name}</span>
                  <span className="rounded-md bg-[#F5F5F7] px-2 py-0.5 font-mono text-[11px] text-[#0071E3] dark:bg-[#1B202C]">
                    {k.key_id}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">
                  Fingerprint: {k.fingerprint_sha256.slice(0, 28)}... · Created {formatDateTime(k.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <CopyButton value={k.public_key_pem} label="Public PEM" />
                <button
                  type="button"
                  disabled={rotatingBank === k.bank_name}
                  onClick={() => handleRotateKey(k.bank_name)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 py-1.5 text-xs font-medium hover:bg-[#EFEFF4] disabled:opacity-50 dark:border-[#262C3A] dark:bg-[#1B202C]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${rotatingBank === k.bank_name ? "animate-spin" : ""}`} />
                  {rotatingBank === k.bank_name ? "Rotating..." : "Rotate Key"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
