import React, { useState } from "react";
import { Calculator, RefreshCw } from "lucide-react";
import { api } from "../api/client";
import type { MathGcdResponse, MathInverseResponse, MathPowerResponse } from "../types";
import { Card, CopyButton } from "./UIPrimitives";

type MathTab = "gcd" | "inverse" | "power";

const POSITIVE_INT_RE = /^\d{1,300}$/;
const WHOLE_INT_RE = /^-?\d{1,300}$/;

function isWholeNumber(value: string, allowNegative: boolean): boolean {
  const cleaned = value.trim();
  return (allowNegative ? WHOLE_INT_RE : POSITIVE_INT_RE).test(cleaned);
}

export function MathematicsLabCard() {
  const [tab, setTab] = useState<MathTab>("gcd");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tab A: GCD
  const [gcdA, setGcdA] = useState("3120");
  const [gcdB, setGcdB] = useState("17");
  const [gcdResult, setGcdResult] = useState<MathGcdResponse | null>(null);

  // Tab B: Modular Inverse
  const [invA, setInvA] = useState("17");
  const [invN, setInvN] = useState("3120");
  const [invResult, setInvResult] = useState<MathInverseResponse | null>(null);

  // Tab C: Modular Power
  const [powBase, setPowBase] = useState("65");
  const [powExp, setPowExp] = useState("17");
  const [powN, setPowN] = useState("3233");
  const [powResult, setPowResult] = useState<MathPowerResponse | null>(null);

  async function handleGcdSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const a = gcdA.trim();
    const b = gcdB.trim();
    if (!isWholeNumber(a, false) || !isWholeNumber(b, false)) {
      setError("Enter positive whole numbers only (up to 300 digits).");
      return;
    }
    if (/^0+$/.test(a) || /^0+$/.test(b)) {
      setError("Both a and b must be positive whole numbers (>= 1).");
      return;
    }
    setLoading(true);
    try {
      const res = await api.mathGcd(a, b);
      setGcdResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "GCD calculation failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleInverseSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const a = invA.trim();
    const n = invN.trim();
    if (!isWholeNumber(a, true) || !isWholeNumber(n, false)) {
      setError("Enter whole numbers only (up to 300 digits). Modulus n must be positive.");
      return;
    }
    if (n === "0" || n === "1" || /^0+$/.test(n)) {
      setError("Modulus n must be at least 2.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.mathInverse(a, n);
      setInvResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Modular inverse calculation failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handlePowerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const base = powBase.trim();
    const exp = powExp.trim();
    const n = powN.trim();
    if (!isWholeNumber(base, true) || !isWholeNumber(exp, true) || !isWholeNumber(n, false)) {
      setError("Enter whole numbers only (up to 300 digits).");
      return;
    }
    if (n === "0" || n === "1" || /^0+$/.test(n)) {
      setError("Modulus n must be at least 2.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.mathPower(base, exp, n);
      setPowResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Modular power calculation failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-[#0071E3]" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-tight">Mathematics Lab</h2>
          </div>
          <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98A0B3]">
            Server-computed exact integer arithmetic (up to 300 digits) powering RSA key math and modular exponentiation.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Mathematics Lab Operations"
          className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E5E5EA] bg-[#F5F5F7] p-1 dark:border-[#262C3A] dark:bg-[#1B202C]"
        >
          {[
            { id: "gcd" as MathTab, label: "GCD (Euclidean)" },
            { id: "inverse" as MathTab, label: "Modular Inverse" },
            { id: "power" as MathTab, label: "Modular Power" },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(item.id);
                  setError(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#0071E3] text-white shadow-sm"
                    : "text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#98A0B3] dark:hover:text-white"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {/* TAB A: GCD (Euclidean algorithm) */}
      {tab === "gcd" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleGcdSubmit} className="space-y-4 lg:col-span-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="math-gcd-a" className="block text-xs font-medium text-[#6E6E73]">
                  Number a (positive whole number)
                </label>
                <input
                  id="math-gcd-a"
                  type="text"
                  inputMode="numeric"
                  required
                  value={gcdA}
                  onChange={(e) => setGcdA(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>
              <div>
                <label htmlFor="math-gcd-b" className="block text-xs font-medium text-[#6E6E73]">
                  Number b (positive whole number)
                </label>
                <input
                  id="math-gcd-b"
                  type="text"
                  inputMode="numeric"
                  required
                  value={gcdB}
                  onChange={(e) => setGcdB(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0071E3] px-4 text-xs font-semibold text-white hover:bg-[#0062C4] disabled:opacity-60"
              >
                {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                {loading ? "Calculating..." : "Calculate"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGcdA("3120");
                  setGcdB("17");
                }}
                className="rounded-xl border border-[#E5E5EA] px-3 py-2 text-xs font-medium hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:hover:bg-[#1B202C]"
              >
                Example: 3120, 17
              </button>
            </div>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {!gcdResult ? (
              <div className="rounded-xl border border-dashed border-[#D1D1D6] bg-[#F9FAFB] p-6 text-center text-xs text-[#6E6E73] dark:border-[#2C3344] dark:bg-[#1B202C] dark:text-[#98A0B3]">
                Enter two positive integers and press <strong>Calculate</strong> to compute the Euclidean GCD and Extended Euclidean Bézout coefficients on the backend.
              </div>
            ) : (
              <div className="space-y-3" role="status">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                    <span className="text-[11px] text-[#6E6E73]">Final GCD</span>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="break-all font-mono text-base font-semibold text-[#0071E3]">
                        {gcdResult.gcd}
                      </span>
                      <CopyButton value={gcdResult.gcd} label="GCD" compact />
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                    <span className="text-[11px] text-[#6E6E73]">Coefficient x</span>
                    <p className="mt-1 break-all font-mono text-xs font-semibold">{gcdResult.x}</p>
                  </div>
                  <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
                    <span className="text-[11px] text-[#6E6E73]">Coefficient y</span>
                    <p className="mt-1 break-all font-mono text-xs font-semibold">{gcdResult.y}</p>
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 font-mono text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                  {gcdResult.bezout_equation}
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                    Division Steps (a = q × b + r)
                  </p>
                  <pre className="max-h-60 overflow-auto rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 font-mono text-xs leading-relaxed dark:border-[#262C3A] dark:bg-[#0B0D12]">
                    {gcdResult.step_lines.join("\n")}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB B: Modular Inverse */}
      {tab === "inverse" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleInverseSubmit} className="space-y-4 lg:col-span-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="math-inv-a" className="block text-xs font-medium text-[#6E6E73]">
                  Number a (whole number)
                </label>
                <input
                  id="math-inv-a"
                  type="text"
                  inputMode="numeric"
                  required
                  value={invA}
                  onChange={(e) => setInvA(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>
              <div>
                <label htmlFor="math-inv-n" className="block text-xs font-medium text-[#6E6E73]">
                  Modulus n (n ≥ 2)
                </label>
                <input
                  id="math-inv-n"
                  type="text"
                  inputMode="numeric"
                  required
                  value={invN}
                  onChange={(e) => setInvN(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0071E3] px-4 text-xs font-semibold text-white hover:bg-[#0062C4] disabled:opacity-60"
              >
                {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                {loading ? "Calculating..." : "Calculate"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setInvA("17");
                  setInvN("3120");
                }}
                className="rounded-xl border border-[#E5E5EA] px-3 py-2 text-xs font-medium hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:hover:bg-[#1B202C]"
              >
                17 mod 3120
              </button>
              <button
                type="button"
                onClick={() => {
                  setInvA("7");
                  setInvN("40");
                }}
                className="rounded-xl border border-[#E5E5EA] px-3 py-2 text-xs font-medium hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:hover:bg-[#1B202C]"
              >
                7 mod 40
              </button>
            </div>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {!invResult ? (
              <div className="rounded-xl border border-dashed border-[#D1D1D6] bg-[#F9FAFB] p-6 text-center text-xs text-[#6E6E73] dark:border-[#2C3344] dark:bg-[#1B202C] dark:text-[#98A0B3]">
                Enter a and n (≥ 2) and press <strong>Calculate</strong> to find the modular inverse d using the Extended Euclidean Algorithm.
              </div>
            ) : (
              <div className="space-y-3" role="status">
                {invResult.exists ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          Modular Inverse d
                        </span>
                        <p className="mt-0.5 break-all font-mono text-lg font-semibold text-emerald-900 dark:text-emerald-100">
                          {invResult.inverse}
                        </p>
                      </div>
                      {invResult.inverse && <CopyButton value={invResult.inverse} label="d" />}
                    </div>
                    {invResult.check_line && (
                      <p className="mt-2 font-mono text-xs text-emerald-800 dark:text-emerald-200">
                        Check: {invResult.check_line}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
                    <p className="font-semibold">No inverse exists</p>
                    <p className="mt-1">{invResult.reason}</p>
                    <p className="mt-1 font-mono">GCD = {invResult.gcd}</p>
                  </div>
                )}

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                    Extended Euclidean Division Steps
                  </p>
                  <pre className="max-h-60 overflow-auto rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 font-mono text-xs leading-relaxed dark:border-[#262C3A] dark:bg-[#0B0D12]">
                    {invResult.step_lines.join("\n")}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB C: Modular Power */}
      {tab === "power" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handlePowerSubmit} className="space-y-4 lg:col-span-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="math-pow-base" className="block text-xs font-medium text-[#6E6E73]">
                  Base
                </label>
                <input
                  id="math-pow-base"
                  type="text"
                  inputMode="numeric"
                  required
                  value={powBase}
                  onChange={(e) => setPowBase(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>
              <div>
                <label htmlFor="math-pow-exp" className="block text-xs font-medium text-[#6E6E73]">
                  Exponent
                </label>
                <input
                  id="math-pow-exp"
                  type="text"
                  inputMode="numeric"
                  required
                  value={powExp}
                  onChange={(e) => setPowExp(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>
              <div>
                <label htmlFor="math-pow-n" className="block text-xs font-medium text-[#6E6E73]">
                  Modulus n (≥ 2)
                </label>
                <input
                  id="math-pow-n"
                  type="text"
                  inputMode="numeric"
                  required
                  value={powN}
                  onChange={(e) => setPowN(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 font-mono text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0071E3] px-4 text-xs font-semibold text-white hover:bg-[#0062C4] disabled:opacity-60"
              >
                {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                {loading ? "Calculating..." : "Calculate"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPowBase("65");
                  setPowExp("17");
                  setPowN("3233");
                }}
                className="rounded-xl border border-[#E5E5EA] px-3 py-2 text-xs font-medium hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:hover:bg-[#1B202C]"
              >
                65^17 mod 3233
              </button>
              <button
                type="button"
                onClick={() => {
                  setPowBase("3");
                  setPowExp("-2");
                  setPowN("7");
                }}
                className="rounded-xl border border-[#E5E5EA] px-3 py-2 text-xs font-medium hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:hover:bg-[#1B202C]"
              >
                3^(-2) mod 7
              </button>
            </div>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {!powResult ? (
              <div className="rounded-xl border border-dashed border-[#D1D1D6] bg-[#F9FAFB] p-6 text-center text-xs text-[#6E6E73] dark:border-[#2C3344] dark:bg-[#1B202C] dark:text-[#98A0B3]">
                Enter base, exponent (negative allowed), and modulus n ≥ 2, then press <strong>Calculate</strong> to run square-and-multiply on the backend.
              </div>
            ) : !powResult.exists ? (
              <div role="status" className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
                <p className="font-semibold">Modular Inverse Required for Negative Exponent</p>
                <p className="mt-1">{powResult.reason}</p>
              </div>
            ) : (
              <div className="space-y-3" role="status">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        Result ({powResult.base}^{powResult.exponent} mod {powResult.n})
                      </span>
                      <p className="mt-0.5 break-all font-mono text-lg font-semibold text-emerald-900 dark:text-emerald-100">
                        {powResult.result}
                      </p>
                    </div>
                    {powResult.result && <CopyButton value={powResult.result} label="Result" />}
                  </div>
                  {powResult.inverse_used && (
                    <p className="mt-1.5 font-mono text-[11px] text-emerald-800 dark:text-emerald-200">
                      Negative exponent converted via base⁻¹ mod n = {powResult.inverse_used}
                    </p>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                    Square-and-Multiply Bit-by-Bit Trace
                  </p>
                  <div className="max-h-72 overflow-auto rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] font-mono text-xs dark:border-[#262C3A] dark:bg-[#0B0D12]">
                    <table className="w-full border-collapse text-left">
                      <thead className="sticky top-0 border-b border-[#E5E5EA] bg-[#F5F5F7] text-[11px] text-[#6E6E73] dark:border-[#262C3A] dark:bg-[#1B202C] dark:text-[#98A0B3]">
                        <tr>
                          <th className="px-3 py-2">Bit #</th>
                          <th className="px-3 py-2">Bit</th>
                          <th className="px-3 py-2">Repeated Squaring</th>
                          <th className="px-3 py-2">Running Result</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5EA] dark:divide-[#262C3A]">
                        {powResult.bit_table.map((row) => (
                          <tr key={row.bit_index}>
                            <td className="px-3 py-1.5 text-[#6E6E73]">{row.bit_index}</td>
                            <td className="px-3 py-1.5 font-semibold">
                              <span
                                className={
                                  row.bit === 1
                                    ? "text-[#0071E3]"
                                    : "text-[#8E8E93]"
                                }
                              >
                                {row.bit}
                              </span>
                            </td>
                            <td className="max-w-[14rem] break-all px-3 py-1.5">{row.squared_value}</td>
                            <td className="max-w-[14rem] break-all px-3 py-1.5 font-semibold">
                              {row.running_result}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
