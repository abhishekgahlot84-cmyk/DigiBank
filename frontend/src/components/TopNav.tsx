import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowLeftRight,
  Bell,
  ChevronDown,
  FlaskConical,
  History,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  User,
  X,
} from "lucide-react";
import type { AuthUser, DashboardOverview, PageId } from "../types";
import { formatDateTime } from "../utils/format";
import { StatusBadge } from "./UIPrimitives";

interface TopNavProps {
  user: AuthUser;
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  notifications: DashboardOverview["notifications"];
  onInspectTransaction: (transactionId: string) => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onSignOut: () => void;
}

const TOP_PILLS: Array<{ id: PageId; label: string; matches: PageId[] }> = [
  { id: "dashboard", label: "Dashboard", matches: ["dashboard"] },
  { id: "accounts", label: "Accounts", matches: ["accounts"] },
  { id: "transactions", label: "Transactions", matches: ["transactions", "create-transaction"] },
  { id: "crypto-lab", label: "Security Lab", matches: ["crypto-lab", "attack-simulator"] },
  { id: "verification-history", label: "Verification", matches: ["verification-history"] },
];

export const SIDEBAR_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
  group: "Banking" | "Cryptography" | "System";
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Banking" },
  { id: "accounts", label: "Accounts", icon: Landmark, group: "Banking" },
  { id: "transactions", label: "Transactions", icon: ArrowLeftRight, group: "Banking" },
  { id: "create-transaction", label: "Create Transaction", icon: PlusCircle, group: "Banking" },
  { id: "crypto-lab", label: "Cryptography Lab", icon: FlaskConical, group: "Cryptography" },
  { id: "attack-simulator", label: "Attack Simulator", icon: ShieldAlert, group: "Cryptography" },
  { id: "verification-history", label: "Verification History", icon: History, group: "Cryptography" },
  { id: "settings", label: "Settings", icon: Settings, group: "System" },
];

export function TopNav({
  user,
  currentPage,
  onNavigate,
  theme,
  onToggleTheme,
  onOpenSearch,
  notifications,
  onInspectTransaction,
  sidebarOpen,
  onToggleSidebar,
  onSignOut,
}: TopNavProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const rejectedCount = notifications.filter((n) => n.status === "Rejected").length;

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E5EA] bg-white/90 backdrop-blur-md dark:border-[#262C3A] dark:bg-[#141821]/90">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Sidebar toggle + DigiBank Logo */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? "Collapse navigation sidebar" : "Expand navigation sidebar"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] text-[#1D1D1F] transition-colors hover:bg-[#EFEFF4] dark:border-[#262C3A] dark:bg-[#1B202C] dark:text-[#F5F5F7] dark:hover:bg-[#252C3C]"
          >
            {sidebarOpen ? <X className="h-4 w-4 lg:hidden" /> : <Menu className="h-4 w-4 lg:hidden" />}
            <Menu className="hidden h-4 w-4 lg:block" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate("dashboard")}
            className="flex items-center gap-2.5 rounded-xl text-left focus-visible:outline-2"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0071E3] text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="block text-[15px] font-semibold tracking-tight text-[#1D1D1F] dark:text-white">
                DigiBank
              </span>
              <span className="hidden text-[11px] font-medium text-[#6E6E73] dark:text-[#98A0B3] sm:block">
                Verified Banking
              </span>
            </div>
          </button>
        </div>

        {/* Centre: Horizontal Navigation Pills */}
        <nav aria-label="Primary" className="hidden items-center gap-1 rounded-full border border-[#E5E5EA] bg-[#F5F5F7] p-1 dark:border-[#262C3A] dark:bg-[#1B202C] md:flex">
          {TOP_PILLS.map((pill) => {
            const active = pill.matches.includes(currentPage);
            return (
              <button
                key={pill.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onNavigate(pill.id)}
                className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "text-white"
                    : "text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#98A0B3] dark:hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="topnav-active-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-[#0071E3] shadow-sm"
                  />
                )}
                <span className="relative z-10">{pill.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Notifications, Search, Theme toggle, User profile */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search transactions and verifications"
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] px-3 text-xs font-medium text-[#6E6E73] transition-colors hover:bg-[#EFEFF4] hover:text-[#1D1D1F] dark:border-[#262C3A] dark:bg-[#1B202C] dark:text-[#98A0B3] dark:hover:bg-[#252C3C] dark:hover:text-white"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="hidden rounded border border-[#E5E5EA] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#6E6E73] dark:border-[#2C3344] dark:bg-[#141821] xl:inline">
              ⌘K
            </kbd>
          </button>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setProfileOpen(false);
              }}
              aria-expanded={notifOpen}
              aria-label="Verification notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] text-[#1D1D1F] transition-colors hover:bg-[#EFEFF4] dark:border-[#262C3A] dark:bg-[#1B202C] dark:text-[#F5F5F7] dark:hover:bg-[#252C3C]"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {rejectedCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#1B202C]" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E5E5EA] bg-white p-3 shadow-xl dark:border-[#262C3A] dark:bg-[#141821] sm:w-96">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold">Security & Verification Alerts</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      onNavigate("verification-history");
                    }}
                    className="text-[11px] font-medium text-[#0071E3] hover:underline"
                  >
                    View all
                  </button>
                </div>
                <div className="max-h-72 space-y-1.5 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#6E6E73]">No recent alerts.</p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onInspectTransaction(n.transaction_id);
                        }}
                        className="w-full rounded-xl border border-transparent p-2.5 text-left transition-colors hover:border-[#E5E5EA] hover:bg-[#F9FAFB] dark:hover:border-[#262C3A] dark:hover:bg-[#1B202C]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{n.title}</span>
                          <StatusBadge status={n.status} />
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">
                          {n.detail}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-[#8E8E93]">
                          {n.transaction_id} · {formatDateTime(n.timestamp)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] text-[#1D1D1F] transition-colors hover:bg-[#EFEFF4] dark:border-[#262C3A] dark:bg-[#1B202C] dark:text-[#F5F5F7] dark:hover:bg-[#252C3C]"
          >
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          {/* Profile Menu */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v);
                setNotifOpen(false);
              }}
              aria-expanded={profileOpen}
              className="flex items-center gap-2 rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] py-1 pl-1.5 pr-2.5 text-left transition-colors hover:bg-[#EFEFF4] dark:border-[#262C3A] dark:bg-[#1B202C] dark:hover:bg-[#252C3C]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0071E3]/10 text-[#0071E3]">
                <User className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="hidden leading-tight lg:block">
                <span className="block text-xs font-semibold text-[#1D1D1F] dark:text-white">
                  {user.full_name}
                </span>
                <span className="block text-[10px] text-[#6E6E73] dark:text-[#98A0B3]">
                  {user.bank_id} · {user.role}
                </span>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-[#6E6E73]" aria-hidden="true" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#E5E5EA] bg-white p-2 shadow-xl dark:border-[#262C3A] dark:bg-[#141821]">
                <div className="border-b border-[#E5E5EA] px-3 py-2 dark:border-[#262C3A]">
                  <p className="text-xs font-semibold">{user.full_name}</p>
                  <p className="text-[11px] text-[#6E6E73] dark:text-[#98A0B3]">
                    {user.bank_id} ({user.role} role) · {user.email}
                  </p>
                </div>
                <div className="mt-1 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate("create-transaction");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[#F5F5F7] dark:hover:bg-[#1B202C]"
                  >
                    <PlusCircle className="h-3.5 w-3.5 text-[#0071E3]" />
                    Create & Sign Transaction
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate("attack-simulator");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[#F5F5F7] dark:hover:bg-[#1B202C]"
                  >
                    <Activity className="h-3.5 w-3.5 text-[#0071E3]" />
                    Attack Simulator
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate("settings");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[#F5F5F7] dark:hover:bg-[#1B202C]"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#6E6E73]" />
                    System Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onSignOut();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out / Switch Bank
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
