import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { api } from "./api/client";
import { AuthGate } from "./components/AuthGate";
import { SearchDialog } from "./components/SearchDialog";
import { SIDEBAR_ITEMS, TopNav } from "./components/TopNav";
import { TransactionModal } from "./components/TransactionModal";
import { AccountsPage } from "./pages/AccountsPage";
import { AttackSimulatorPage } from "./pages/AttackSimulatorPage";
import { CreateTransactionPage } from "./pages/CreateTransactionPage";
import { CryptoLabPage } from "./pages/CryptoLabPage";
import { DashboardPage } from "./pages/DashboardPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TransactionsPage } from "./pages/TransactionsPage";
import { VerificationHistoryPage } from "./pages/VerificationHistoryPage";
import type { Account, AuthUser, DashboardOverview, PageId, TransactionDetailResponse } from "./types";

function getInitialTheme(): "light" | "dark" {
  try {
    const saved = localStorage.getItem("digibank-theme");
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // ignore storage access issues
  }
  return "light";
}

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [currentPage, setCurrentPage] = useState<PageId>("dashboard");
  const [theme, setTheme] = useState<"light" | "dark">(getInitialTheme);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const [prefillSenderBank, setPrefillSenderBank] = useState<string | undefined>(undefined);
  const [inspectedDetail, setInspectedDetail] = useState<TransactionDetailResponse | null>(null);

  useEffect(() => {
    api
      .getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));

    const handleSignedOut = () => setUser(null);
    window.addEventListener("digibank-signed-out", handleSignedOut);
    return () => window.removeEventListener("digibank-signed-out", handleSignedOut);
  }, []);

  // Sync theme to <meta name="color-scheme">, <html>.dark, and localStorage
  useEffect(() => {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute("content", theme);
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    try {
      localStorage.setItem("digibank-theme", theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Global Cmd+K / Ctrl+K shortcut for search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const loadCoreData = useCallback(() => {
    api.getAccounts().then(setAccounts).catch(() => {});
    api
      .getDashboardOverview({
        date_range: "all",
        status: "All",
        bank: "All",
      })
      .then(setOverview)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      loadCoreData();
    }
  }, [user, loadCoreData, refreshTrigger]);

  function triggerRefresh() {
    setRefreshTrigger((v) => v + 1);
  }

  async function handleSignOut() {
    try {
      await api.logout();
    } catch {
      // ignore if already expired
    }
    setUser(null);
    setInspectedDetail(null);
  }

  async function handleInspectTransaction(transactionId: string) {
    try {
      const detail = await api.getTransactionDetail(transactionId);
      setInspectedDetail(detail);
    } catch {
      // ignore if missing
    }
  }

  async function handleInspectVerification(verificationId: string) {
    try {
      const detail = await api.inspectVerification(verificationId);
      setInspectedDetail(detail);
    } catch {
      // ignore if missing
    }
  }

  function handleNavigate(page: PageId) {
    setCurrentPage(page);
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }

  const groups: Array<"Banking" | "Cryptography" | "System"> = ["Banking", "Cryptography", "System"];

  if (!authChecked) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F5F5F7] text-xs text-[#6E6E73] dark:bg-[#0B0D12] dark:text-[#98A0B3]">
        Verifying DigiBank session...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        onAuthenticated={(u) => {
          setUser(u);
          triggerRefresh();
        }}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-[#F5F5F7] text-[#1D1D1F] transition-colors duration-200 dark:bg-[#0B0D12] dark:text-[#F5F5F7]">
      <TopNav
        user={user}
        currentPage={currentPage}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        onOpenSearch={() => setSearchOpen(true)}
        notifications={overview?.notifications ?? []}
        onInspectTransaction={handleInspectTransaction}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onSignOut={handleSignOut}
      />

      <div className="mx-auto flex max-w-[1600px] gap-6 px-4 py-6 sm:px-6">
        {/* Collapsible 8-Page Sidebar */}
        {sidebarOpen && (
          <aside
            aria-label="Application Pages"
            className="hidden w-56 shrink-0 lg:block"
          >
            <div className="sticky top-22 rounded-2xl border border-[#E5E5EA] bg-white p-3 shadow-card dark:border-[#262C3A] dark:bg-[#141821]">
              {groups.map((group) => (
                <div key={group} className="mb-4 last:mb-0">
                  <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8E8E93]">
                    {group}
                  </p>
                  <div className="space-y-0.5">
                    {SIDEBAR_ITEMS.filter((item) => item.group === group).map((item) => {
                      const Icon = item.icon;
                      const active = currentPage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-current={active ? "page" : undefined}
                          onClick={() => handleNavigate(item.id)}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                            active
                              ? "bg-[#0071E3] text-white shadow-sm"
                              : "text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F] dark:text-[#98A0B3] dark:hover:bg-[#1B202C] dark:hover:text-white"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="mt-4 rounded-xl border border-[#E5E5EA] bg-[#F9FAFB] p-3 text-[11px] dark:border-[#262C3A] dark:bg-[#1B202C]">
                <div className="flex items-center gap-1.5 font-semibold text-[#1D1D1F] dark:text-white">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0071E3]" />
                  RSA-PSS Verified
                </div>
                <p className="mt-1 leading-relaxed text-[#6E6E73] dark:text-[#98A0B3]">
                  RSA is the sole signature algorithm. Private keys remain strictly server-side.
                </p>
              </div>
            </div>
          </aside>
        )}

        {/* Mobile Sidebar Drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 bg-black/30 backdrop-blur-xs lg:hidden" onClick={() => setSidebarOpen(false)}>
            <aside
              onClick={(e) => e.stopPropagation()}
              className="h-full w-64 border-r border-[#E5E5EA] bg-white p-4 shadow-2xl dark:border-[#262C3A] dark:bg-[#141821]"
            >
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#8E8E93]">
                DigiBank Pages
              </p>
              <div className="space-y-1">
                {SIDEBAR_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = currentPage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium ${
                        active
                          ? "bg-[#0071E3] text-white"
                          : "text-[#1D1D1F] hover:bg-[#F5F5F7] dark:text-[#F5F5F7] dark:hover:bg-[#1B202C]"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Canvas */}
        <main className="min-w-0 flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              {currentPage === "dashboard" && (
                <DashboardPage
                  theme={theme}
                  onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
                  onInspectTransaction={handleInspectTransaction}
                  onCreateTransaction={() => handleNavigate("create-transaction")}
                  onDataMutated={triggerRefresh}
                  refreshTrigger={refreshTrigger}
                />
              )}

              {currentPage === "accounts" && (
                <AccountsPage
                  onCreateFromBank={(bankName) => {
                    setPrefillSenderBank(bankName);
                    handleNavigate("create-transaction");
                  }}
                />
              )}

              {currentPage === "transactions" && (
                <TransactionsPage
                  refreshTrigger={refreshTrigger}
                  onInspectTransaction={handleInspectTransaction}
                  onCreateNew={() => handleNavigate("create-transaction")}
                  onDataMutated={triggerRefresh}
                />
              )}

              {currentPage === "create-transaction" && (
                <CreateTransactionPage
                  accounts={accounts}
                  initialSenderBank={prefillSenderBank}
                  onTransactionCreated={triggerRefresh}
                />
              )}

              {currentPage === "crypto-lab" && <CryptoLabPage />}

              {currentPage === "attack-simulator" && (
                <AttackSimulatorPage accounts={accounts} onSimulationLogged={triggerRefresh} />
              )}

              {currentPage === "verification-history" && (
                <VerificationHistoryPage
                  refreshTrigger={refreshTrigger}
                  onInspectVerification={handleInspectVerification}
                />
              )}

              {currentPage === "settings" && (
                <SettingsPage
                  theme={theme}
                  onSetTheme={setTheme}
                  onSettingsUpdated={triggerRefresh}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <TransactionModal
        detail={inspectedDetail}
        onClose={() => setInspectedDetail(null)}
        onUpdated={(updated) => {
          setInspectedDetail(updated);
          triggerRefresh();
        }}
      />

      <SearchDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectTransaction={handleInspectTransaction}
      />
    </div>
  );
}

export default App;
