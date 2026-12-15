import { TransactionTable } from "../components/TransactionTable";

interface TransactionsPageProps {
  refreshTrigger: number;
  onInspectTransaction: (transactionId: string) => void;
  onCreateNew: () => void;
  onDataMutated: () => void;
}

export function TransactionsPage({
  refreshTrigger,
  onInspectTransaction,
  onCreateNew,
  onDataMutated,
}: TransactionsPageProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-white">
          Transactions Ledger
        </h1>
        <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#98A0B3]">
          Search, filter, export, and inspect cryptographic verification proofs for every transaction in SQLite.
        </p>
      </div>

      <TransactionTable
        title="All Banking Transactions"
        subtitle="Click any transaction row to inspect SHA-256 digest, RSA-PSS signature, and HMAC-SHA256 verification status."
        pageSize={10}
        refreshTrigger={refreshTrigger}
        onInspectTransaction={onInspectTransaction}
        onCreateNew={onCreateNew}
        onDataMutated={onDataMutated}
      />
    </div>
  );
}
