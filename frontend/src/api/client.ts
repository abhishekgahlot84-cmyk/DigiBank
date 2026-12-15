import type {
  Account,
  AttackSimulationResponse,
  AuthUser,
  DashboardOverview,
  LabKeyInfo,
  MathGcdResponse,
  MathInverseResponse,
  MathPowerResponse,
  PaginatedTransactions,
  SettingsResponse,
  TransactionDetailResponse,
  VerificationLog,
} from "../types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "digibank",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (res.status === 401 && path !== "/api/auth/login" && path !== "/api/auth/me") {
    window.dispatchEvent(new CustomEvent("digibank-signed-out"));
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") {
        message = data.detail;
      } else if (Array.isArray(data?.detail)) {
        message = data.detail
          .map((d: { msg?: string }) => (d.msg ?? "Invalid input").replace(/^Value error,\s*/i, ""))
          .join("; ");
      }
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Authentication & Role Session
  getMe() {
    return request<AuthUser>("/api/auth/me");
  },

  login(body: { email: string; password: string; remember?: boolean }) {
    return request<AuthUser>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  register(body: {
    full_name: string;
    email: string;
    username: string;
    password: string;
    confirm: string;
    bank_id: string;
  }) {
    return request<{ ok: boolean }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  logout() {
    return request<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
  },

  getDashboardOverview(params: { date_range: string; status?: string; bank?: string }) {
    const qs = new URLSearchParams({
      date_range: params.date_range,
      status: params.status ?? "All",
      bank: params.bank ?? "All",
    });
    return request<DashboardOverview>(`/api/dashboard/overview?${qs.toString()}`);
  },

  getAccounts() {
    return request<Account[]>("/api/accounts");
  },

  getTransactions(params: {
    status?: string;
    search?: string;
    sender_bank?: string;
    date_range?: string;
    page?: number;
    page_size?: number;
  }) {
    const qs = new URLSearchParams({
      status: params.status ?? "All",
      search: params.search ?? "",
      sender_bank: params.sender_bank ?? "All",
      date_range: params.date_range ?? "all",
      page: String(params.page ?? 1),
      page_size: String(params.page_size ?? 8),
    });
    return request<PaginatedTransactions>(`/api/transactions?${qs.toString()}`);
  },

  getExportCsvUrl(params: { status?: string; search?: string; sender_bank?: string; date_range?: string }) {
    const qs = new URLSearchParams({
      status: params.status ?? "All",
      search: params.search ?? "",
      sender_bank: params.sender_bank ?? "All",
      date_range: params.date_range ?? "all",
    });
    return `/api/transactions/export?${qs.toString()}`;
  },

  createTransaction(body: {
    sender_bank: string;
    receiver_bank: string;
    receiver_account: string;
    amount_inr: number;
    description: string;
    reference: string;
  }) {
    return request<TransactionDetailResponse>("/api/transactions", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  getTransactionDetail(transactionId: string) {
    return request<TransactionDetailResponse>(`/api/transactions/${encodeURIComponent(transactionId)}`);
  },

  reverifyTransaction(transactionId: string) {
    return request<TransactionDetailResponse>(
      `/api/transactions/${encodeURIComponent(transactionId)}/reverify`,
      { method: "POST" }
    );
  },

  // Cryptography Lab
  analyzeSha256(message_a: string, message_b: string) {
    return request<{
      message_a: string;
      hash_a: string;
      message_b?: string;
      hash_b?: string;
      avalanche?: {
        total_bits: number;
        differing_bits: number;
        avalanche_percent: number;
        differing_hex_chars: number;
      };
    }>("/api/crypto-lab/sha256", {
      method: "POST",
      body: JSON.stringify({ message_a, message_b }),
    });
  },

  listLabRsaKeys() {
    return request<LabKeyInfo[]>("/api/crypto-lab/rsa/keys");
  },

  generateLabRsaKey(label: string, key_size: 2048 | 3072) {
    return request<LabKeyInfo & { private_key_custody: string }>("/api/crypto-lab/rsa/generate", {
      method: "POST",
      body: JSON.stringify({ label, key_size }),
    });
  },

  signLabRsa(key_id: string, message: string) {
    return request<{
      key_id: string;
      algorithm: string;
      message_sha256: string;
      signature_b64: string;
      public_key_pem: string;
    }>("/api/crypto-lab/rsa/sign", {
      method: "POST",
      body: JSON.stringify({ key_id, message }),
    });
  },

  verifyLabRsa(key_id: string, message: string, signature_b64: string) {
    return request<{
      key_id: string;
      algorithm: string;
      valid: boolean;
      status: string;
      message_sha256: string;
    }>("/api/crypto-lab/rsa/verify", {
      method: "POST",
      body: JSON.stringify({ key_id, message, signature_b64 }),
    });
  },

  generateLabHmac(message: string) {
    return request<{
      algorithm: string;
      key_source: string;
      message: string;
      hmac_digest: string;
    }>("/api/crypto-lab/hmac/generate", {
      method: "POST",
      body: JSON.stringify({ message }),
    });
  },

  verifyLabHmac(message: string, hmac_digest: string) {
    return request<{
      algorithm: string;
      valid: boolean;
      status: string;
      provided_hmac: string;
      expected_hmac: string;
    }>("/api/crypto-lab/hmac/verify", {
      method: "POST",
      body: JSON.stringify({ message, hmac_digest }),
    });
  },

  computeMathFoundation(a: number, b: number) {
    return request<{
      euclidean: { a: number; b: number; gcd: number; steps: Array<{ dividend: number; divisor: number; quotient: number; remainder: number }> };
      extended_euclidean: { a: number; b: number; gcd: number; x: number; y: number; steps: Array<{ quotient: number; remainder: number; s: number; t: number }> };
      modular_inverse: {
        e: number;
        phi: number;
        exists: boolean;
        gcd: number;
        modular_inverse: number | null;
        verification?: string;
        message: string;
      } | null;
      rsa_relevance: {
        summary: string;
        private_exponent: string;
        security_note: string;
      };
    }>("/api/crypto-lab/math/foundation", {
      method: "POST",
      body: JSON.stringify({ a, b }),
    });
  },

  // Attack Simulator
  simulateAttack(body: {
    attack_type: "message_tampering" | "invalid_signature" | "invalid_hmac";
    sender_bank: string;
    receiver_bank: string;
    receiver_account: string;
    original_amount_inr: number;
    tampered_amount_inr?: number;
    description: string;
    reference: string;
  }) {
    return request<AttackSimulationResponse>("/api/attacks/simulate", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  // Verifications
  getVerifications(params?: { status?: string; search?: string }) {
    const qs = new URLSearchParams({
      status: params?.status ?? "All",
      search: params?.search ?? "",
    });
    return request<VerificationLog[]>(`/api/verifications?${qs.toString()}`);
  },

  inspectVerification(verificationId: string) {
    return request<TransactionDetailResponse>(
      `/api/verifications/${encodeURIComponent(verificationId)}`
    );
  },

  // Settings
  getSettings() {
    return request<SettingsResponse>("/api/settings");
  },

  updateSettings(body: {
    monthly_limit_inr?: number;
    enforce_hmac?: boolean;
    enforce_rsa_pss?: boolean;
    require_sha256_integrity?: boolean;
  }) {
    return request<{ policy: SettingsResponse["policy"] }>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },

  rotateBankKey(bankName: string) {
    return request<{
      bank_name: string;
      key_id: string;
      algorithm: string;
      key_size: number;
      fingerprint_sha256: string;
      public_key_pem: string;
    }>(`/api/settings/rotate-key/${encodeURIComponent(bankName)}`, {
      method: "POST",
    });
  },

  // Mathematics Lab (Server-executed arbitrary-precision up to 300 digits)
  mathGcd(a: string, b: string) {
    return request<MathGcdResponse>("/api/math/gcd", {
      method: "POST",
      body: JSON.stringify({ a, b }),
    });
  },

  mathInverse(a: string, n: string) {
    return request<MathInverseResponse>("/api/math/inverse", {
      method: "POST",
      body: JSON.stringify({ a, n }),
    });
  },

  mathPower(base: string, exponent: string, n: string) {
    return request<MathPowerResponse>("/api/math/power", {
      method: "POST",
      body: JSON.stringify({ base, exponent, n }),
    });
  },

  // Transaction Delete / Reset / Restore Demo Data
  deleteTransaction(transactionId: string) {
    return request<{ deleted: number; transaction_id: string }>(
      `/api/transactions/${encodeURIComponent(transactionId)}`,
      { method: "DELETE" }
    );
  },

  resetAllTransactions() {
    return request<{ deleted: number }>("/api/transactions", { method: "DELETE" });
  },

  restoreDemoData() {
    return request<{ ok: boolean; restored: number }>("/api/demo", { method: "POST" });
  },
};
