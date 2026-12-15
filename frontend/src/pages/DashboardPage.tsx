import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Calendar,
  CheckCircle2,
  Download,
  Filter,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import type { Account, DashboardOverview } from "../types";
import { formatINR, formatINRCompact } from "../utils/format";
import { Card, DemoBadge } from "../components/UIPrimitives";
import { TransactionTable } from "../components/TransactionTable";

interface DashboardPageProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onInspectTransaction: (transactionId: string) => void;
  onCreateTransaction: () => void;
  onDataMutated: () => void;
  refreshTrigger: number;
}

const DATE_RANGES = [
  { id: "7d", label: "7D" },
  { id: "30d", label: "30D" },
  { id: "90d", label: "90D" },
  { id: "all", label: "All" },
] as const;

export function DashboardPage({
  theme,
  onToggleTheme,
  onInspectTransaction,
  onCreateTransaction,
  onDataMutated,
  refreshTrigger,
}: DashboardPageProps) {
  const [dateRange, setDateRange] = useState<"7d" | "30d" | "90d" | "all">("all");
  const [bankFilter, setBankFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [filterOpen, setFilterOpen] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getAccounts().then(setAccounts).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getDashboardOverview({
        date_range: dateRange,
        status: statusFilter,
        bank: bankFilter,
      })
      .then((res) => {
        if (!cancelled) setOverview(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load dashboard");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dateRange, statusFilter, bankFilter, refreshTrigger]);

  const exportUrl = api.getExportCsvUrl({
    status: statusFilter,
    sender_bank: bankFilter,
    date_range: dateRange,
  });

  const val = overview?.transaction_value_overview;
  const sec = overview?.security_overview;
  const limit = overview?.monthly_transaction_limit;
  const perf = overview?.security_performance;
  const score = overview?.transaction_activity_score;

  const distColors = ["#0071E3", "#E11D48", "#F59E0B"];

  return (
    <div className="space-y-6">
      {/* Dashboard Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-white sm:text-3xl">
              Account & Transaction Activity Center
            </h1>
            <DemoBadge isDemo />
          </div>
          <p className="mt-1.5 max-w-2xl text-sm text-[#6E6E73] dark:text-[#98A0B3]">
            Monitor your banking transactions, cryptographic verification status and security
            activity from one secure place.
          </p>
        </div>

        {/* Actions: Export Report, Filter, Date Range, Light/Dark Mode */}
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={exportUrl}
            download
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E5EA] bg-white px-3.5 text-xs font-medium text-[#1D1D1F] shadow-sm transition-colors hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:bg-[#141821] dark:text-[#F5F5F7] dark:hover:bg-[#1B202C]"
          >
            <Download className="h-3.5 w-3.5 text-[#0071E3]" aria-hidden="true" />
            Export Report
          </a>

          <div className="relative">
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              aria-expanded={filterOpen}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium shadow-sm transition-colors ${
                bankFilter !== "All" || statusFilter !== "All"
                  ? "border-[#0071E3] bg-[#0071E3]/10 text-[#0071E3]"
                  : "border-[#E5E5EA] bg-white text-[#1D1D1F] hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:bg-[#141821] dark:text-[#F5F5F7] dark:hover:bg-[#1B202C]"
              }`}
            >
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Filter
            </button>

            {filterOpen && (
              <div className="absolute right-0 z-20 mt-2 w-72 rounded-2xl border border-[#E5E5EA] bg-white p-4 shadow-xl dark:border-[#262C3A] dark:bg-[#141821]">
                <div className="space-y-3">
                  <div>
                    <label htmlFor="dash-bank-filter" className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                      Institution
                    </label>
                    <select
                      id="dash-bank-filter"
                      value={bankFilter}
                      onChange={(e) => setBankFilter(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 py-2 text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                    >
                      <option value="All">All Institutions</option>
                      {accounts.map((a) => (
                        <option key={a.key_id} value={a.bank_name}>
                          {a.bank_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="dash-status-filter" className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                      Verification Result
                    </label>
                    <select
                      id="dash-status-filter"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 py-2 text-xs outline-none focus:border-[#0071E3] dark:border-[#262C3A] dark:bg-[#1B202C]"
                    >
                      <option value="All">All Results</option>
                      <option value="Verified">Verified</option>
                      <option value="Rejected">Rejected</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setBankFilter("All");
                        setStatusFilter("All");
                      }}
                      className="text-xs font-medium text-[#6E6E73] hover:text-[#1D1D1F] dark:hover:text-white"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      className="rounded-lg bg-[#0071E3] px-3 py-1.5 text-xs font-medium text-white"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Date Range */}
          <div className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5E5EA] bg-white p-1 shadow-sm dark:border-[#262C3A] dark:bg-[#141821]">
            <Calendar className="ml-2 mr-1 h-3.5 w-3.5 text-[#6E6E73]" aria-hidden="true" />
            {DATE_RANGES.map((dr) => {
              const active = dateRange === dr.id;
              return (
                <button
                  key={dr.id}
                  type="button"
                  onClick={() => setDateRange(dr.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#0071E3] text-white"
                      : "text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#98A0B3] dark:hover:text-white"
                  }`}
                >
                  {dr.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E5EA] bg-white px-3 text-xs font-medium text-[#1D1D1F] shadow-sm transition-colors hover:bg-[#F5F5F7] dark:border-[#262C3A] dark:bg-[#141821] dark:text-[#F5F5F7] dark:hover:bg-[#1B202C]"
          >
            {theme === "light" ? (
              <>
                <Moon className="h-3.5 w-3.5 text-[#6E6E73]" aria-hidden="true" />
                <span>Dark</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>Light</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Top 3-Column Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Card 1: Transaction Value Overview */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1D1D1F] dark:text-white">
                Transaction Value Overview
              </h2>
              <span className="rounded-lg bg-[#0071E3]/10 px-2 py-0.5 text-[11px] font-medium text-[#0071E3]">
                INR Settlement
              </span>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">
              {loading ? "—" : formatINRCompact(val?.total_value ?? 0)}
            </p>
            <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98A0B3]">
              Total value ({formatINR(val?.total_value ?? 0)})
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#E5E5EA] pt-3.5 dark:border-[#262C3A]">
              <div>
                <p className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98A0B3]">
                  Verified Value
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatINRCompact(val?.verified_value ?? 0)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98A0B3]">
                  Rejected Value
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                  {formatINRCompact(val?.rejected_value ?? 0)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 h-28 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={val?.distribution ?? []} barSize={28}>
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: theme === "dark" ? "#98A0B3" : "#6E6E73" }}
                />
                <Tooltip
                  cursor={{ fill: theme === "dark" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as { name: string; value: number; count: number };
                    return (
                      <div className="rounded-xl border border-[#E5E5EA] bg-white px-3 py-2 text-xs shadow-lg dark:border-[#262C3A] dark:bg-[#1B202C]">
                        <p className="font-semibold">{row.name}</p>
                        <p className="tabular-nums text-[#6E6E73] dark:text-[#98A0B3]">
                          {formatINR(row.value)} ({row.count} txns)
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="value" radius={[8, 8, 4, 4]}>
                  {(val?.distribution ?? []).map((_, idx) => (
                    <Cell key={idx} fill={distColors[idx % distColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Card 2: Transaction Activity */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#1D1D1F] dark:text-white">
                  Transaction Activity
                </h2>
                <p className="text-xs text-[#6E6E73] dark:text-[#98A0B3]">
                  Monthly verified vs rejected trend
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-medium">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#0071E3]" />
                  Verified
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  Rejected
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={overview?.transaction_activity ?? []}>
                <defs>
                  <linearGradient id="verifiedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0071E3" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0071E3" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="rejectedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E11D48" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#E11D48" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="period"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: theme === "dark" ? "#98A0B3" : "#6E6E73" }}
                />
                <YAxis
                  allowDecimals={false}
                  width={26}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: theme === "dark" ? "#98A0B3" : "#6E6E73" }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as DashboardOverview["transaction_activity"][number];
                    return (
                      <div className="rounded-xl border border-[#E5E5EA] bg-white px-3 py-2 text-xs shadow-lg dark:border-[#262C3A] dark:bg-[#1B202C]">
                        <p className="font-semibold">{label}</p>
                        <p className="mt-1 text-[#0071E3]">
                          Verified: {item.verified_count} ({formatINRCompact(item.verified_value)})
                        </p>
                        <p className="text-rose-500">
                          Rejected: {item.rejected_count} ({formatINRCompact(item.rejected_value)})
                        </p>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="verified_count"
                  stroke="#0071E3"
                  strokeWidth={2.2}
                  fill="url(#verifiedGrad)"
                  dot={{ r: 3, fill: "#0071E3" }}
                />
                <Area
                  type="monotone"
                  dataKey="rejected_count"
                  stroke="#E11D48"
                  strokeWidth={2}
                  fill="url(#rejectedGrad)"
                  dot={{ r: 3, fill: "#E11D48" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Card 3: Security Overview */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1D1D1F] dark:text-white">
                Security Overview
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {sec?.overall_health_pct ?? 100}% Health
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98A0B3]">
              Cryptographic primitives & verification posture
            </p>

            <div className="mt-4 space-y-2.5">
              {[
                {
                  name: "SHA-256 Digest Integrity",
                  status: sec?.sha256_status ?? "Operational",
                  rate: sec?.sha256_pass_rate ?? 100,
                },
                {
                  name: "RSA-PSS Digital Signature",
                  status: sec?.rsa_status ?? "RSA-PSS 2048 Active",
                  rate: sec?.rsa_pass_rate ?? 100,
                },
                {
                  name: "HMAC-SHA256 Authentication",
                  status: sec?.hmac_status ?? "HMAC-SHA256 Active",
                  rate: sec?.hmac_pass_rate ?? 100,
                },
              ].map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3.5 py-2.5 dark:border-[#262C3A] dark:bg-[#1B202C]"
                >
                  <div>
                    <p className="text-xs font-semibold">{item.name}</p>
                    <p className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">{item.status}</p>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.rate}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl bg-[#0071E3]/8 px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-[#0071E3]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              RSA Private Keys: Server HSM Only
            </span>
            <span className="font-mono text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">
              PKCS#1 PSS
            </span>
          </div>
        </Card>
      </div>

      {/* Lower 3-Column Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Card 4: Monthly Transaction Limit */}
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1D1D1F] dark:text-white">
              Monthly Transaction Limit
            </h2>
            <span className="text-xs font-semibold tabular-nums text-[#0071E3]">
              {limit?.utilization_pct ?? 0}% used
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">
            {formatINRCompact(limit?.simulated_total_value ?? 0)}
          </p>
          <p className="mt-0.5 text-xs text-[#6E6E73] dark:text-[#98A0B3]">
            of {formatINR(limit?.configured_limit_inr ?? 50000000)} configured limit
          </p>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#EFEFF4] dark:bg-[#1E2432]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(limit?.utilization_pct ?? 0, 100)}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="h-full rounded-full bg-[#0071E3]"
            />
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#E5E5EA] pt-3 text-xs dark:border-[#262C3A]">
            <span className="text-[#6E6E73] dark:text-[#98A0B3]">Remaining Headroom</span>
            <span className="font-semibold tabular-nums">
              {formatINRCompact(limit?.remaining_inr ?? 0)}
            </span>
          </div>
        </Card>

        {/* Card 5: Security Performance */}
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1D1D1F] dark:text-white">
              Security Performance
            </h2>
            <Activity className="h-4 w-4 text-[#0071E3]" aria-hidden="true" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">Total Requests</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {perf?.total_requests ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">Avg Verify Latency</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {perf?.average_verification_ms ?? 0} <span className="text-xs font-normal">ms</span>
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">Successful</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                {perf?.successful_verifications ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 dark:border-[#262C3A] dark:bg-[#1B202C]">
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">Failed / Rejected</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                {perf?.failed_verifications ?? 0}
              </p>
            </div>
          </div>
        </Card>

        {/* Card 6: Transaction Activity Score */}
        <Card className="flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#1D1D1F] dark:text-white">
              Transaction Activity Score
            </h2>
            <TrendingUp className="h-4 w-4 text-[#0071E3]" aria-hidden="true" />
          </div>

          <div className="mt-3 flex items-center gap-5">
            {/* Minimal ring progress */}
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  strokeWidth="10"
                  fill="none"
                  className="stroke-[#EFEFF4] dark:stroke-[#1E2432]"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  strokeWidth="10"
                  fill="none"
                  strokeLinecap="round"
                  stroke="#0071E3"
                  strokeDasharray={251.2}
                  strokeDashoffset={251.2 - (251.2 * (score?.success_percentage ?? 0)) / 100}
                />
              </svg>
              <div className="absolute text-center">
                <span className="block text-lg font-semibold tabular-nums">
                  {score?.success_percentage ?? 0}%
                </span>
                <span className="block text-[10px] text-[#6E6E73]">Verified</span>
              </div>
            </div>

            <div className="flex-1 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#6E6E73] dark:text-[#98A0B3]">Transactions</span>
                <span className="font-semibold tabular-nums">{score?.total_transactions ?? 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6E6E73] dark:text-[#98A0B3]">Successful Rate</span>
                <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {score?.success_percentage ?? 0}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6E6E73] dark:text-[#98A0B3]">Rejected Rate</span>
                <span className="font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                  {score?.rejected_percentage ?? 0}%
                </span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Bottom Full-Width Recent Transactions Table */}
      <TransactionTable
        dateRange={dateRange}
        bankFilter={bankFilter}
        pageSize={6}
        refreshTrigger={refreshTrigger}
        onInspectTransaction={onInspectTransaction}
        onCreateNew={onCreateTransaction}
        onDataMutated={onDataMutated}
      />
    </div>
  );
}
