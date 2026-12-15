import React, { useState } from "react";
import { Lock, Moon, RefreshCw, ShieldCheck, Sun, UserPlus } from "lucide-react";
import { api } from "../api/client";
import type { AuthUser } from "../types";

interface AuthGateProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthGate({ theme, onToggleTheme, onAuthenticated }: AuthGateProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("alice@banka.example");
  const [password, setPassword] = useState("DemoBankA!2026");
  const [remember, setRemember] = useState(true);

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [confirm, setConfirm] = useState("");
  const [bankId, setBankId] = useState<"Bank A" | "Bank B">("Bank A");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === "login") {
        const user = await api.login({ email, password, remember });
        onAuthenticated(user);
      } else {
        await api.register({
          full_name: fullName,
          email,
          username,
          password,
          confirm,
          bank_id: bankId,
        });
        const user = await api.login({ email, password, remember: false });
        onAuthenticated(user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoLogin(demoEmail: string, demoPassword: string) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const user = await api.login({ email: demoEmail, password: demoPassword, remember: true });
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col justify-between bg-[#F5F5F7] px-4 py-8 text-[#1D1D1F] transition-colors dark:bg-[#0B0D12] dark:text-[#F5F5F7]">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0071E3] text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <span className="block text-sm font-semibold tracking-tight">DigiBank</span>
            <span className="block text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">
              Cryptographic Banking &amp; Verification
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E5EA] bg-white text-[#1D1D1F] shadow-sm transition-colors hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:bg-[#141821] dark:text-white"
        >
          {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>
      </div>

      <main className="mx-auto my-8 w-full max-w-md">
        <div className="rounded-2xl border border-[#E5E5EA] bg-white p-6 shadow-card dark:border-[#262C3A] dark:bg-[#141821]">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold tracking-tight">
              {mode === "login" ? "Sign in to DigiBank" : "Create Bank Account"}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0071E3]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0071E3]">
              <Lock className="h-3 w-3" />
              Session Auth
            </span>
          </div>
          <p className="mt-1 text-xs text-[#6E6E73] dark:text-[#98A0B3]">
            Access the Dashboard, Mathematics Lab, and Role-Protected Transaction Controls.
          </p>

          <div
            role="tablist"
            className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-[#E5E5EA] bg-[#F5F5F7] p-1 dark:border-[#262C3A] dark:bg-[#1B202C]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                mode === "login"
                  ? "bg-white text-[#1D1D1F] shadow-sm dark:bg-[#2A3244] dark:text-white"
                  : "text-[#6E6E73] dark:text-[#98A0B3]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                mode === "register"
                  ? "bg-white text-[#1D1D1F] shadow-sm dark:bg-[#2A3244] dark:text-white"
                  : "text-[#6E6E73] dark:text-[#98A0B3]"
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {mode === "register" && (
              <>
                <div>
                  <label htmlFor="auth-fullname" className="block text-xs font-medium">
                    Full Name
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Mehta"
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-username" className="block text-xs font-medium">
                      Username
                    </label>
                    <input
                      id="auth-username"
                      type="text"
                      required
                      minLength={3}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="aarav.m"
                      className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-bank" className="block text-xs font-medium">
                      Institution Role
                    </label>
                    <select
                      id="auth-bank"
                      value={bankId}
                      onChange={(e) => setBankId(e.target.value as "Bank A" | "Bank B")}
                      className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-2.5 text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                    >
                      <option value="Bank A">Bank A (Sender)</option>
                      <option value="Bank B">Bank B (Receiver)</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === "register" ? 10 : 1}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              />
            </div>

            {mode === "register" && (
              <div>
                <label htmlFor="auth-confirm" className="block text-xs font-medium">
                  Confirm Password
                </label>
                <input
                  id="auth-confirm"
                  type="password"
                  required
                  minLength={10}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                />
              </div>
            )}

            {mode === "login" && (
              <label className="flex items-center gap-2 text-xs text-[#6E6E73] dark:text-[#98A0B3]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                Keep me signed in for 7 days
              </label>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {error}
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0071E3] text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#0062C4] disabled:opacity-60"
            >
              {busy ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Signing in...
                </>
              ) : mode === "login" ? (
                "Sign In"
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5" />
                  Create Account &amp; Sign In
                </>
              )}
            </button>
          </form>

          <div className="mt-5 border-t border-[#E5E5EA] pt-4 dark:border-[#262C3A]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#98A0B3]">
              Quick Demo Role Sign-In
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoLogin("alice@banka.example", "DemoBankA!2026")}
                className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-2.5 text-left transition-colors hover:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              >
                <span className="block text-xs font-semibold text-[#0071E3]">Bank A (Sender)</span>
                <span className="mt-0.5 block font-mono text-[10px] text-[#6E6E73] dark:text-[#98A0B3]">
                  alice@banka.example
                </span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoLogin("bob@bankb.example", "DemoBankB!2026")}
                className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-2.5 text-left transition-colors hover:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
              >
                <span className="block text-xs font-semibold">Bank B (Receiver)</span>
                <span className="mt-0.5 block font-mono text-[10px] text-[#6E6E73] dark:text-[#98A0B3]">
                  bob@bankb.example
                </span>
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="text-center text-[11px] text-[#8E8E93]">
        DigiBank Local Cryptographic Sandbox · RSA-PSS-SHA256 &amp; PBKDF2 Session Auth
      </footer>
    </div>
  );
}
