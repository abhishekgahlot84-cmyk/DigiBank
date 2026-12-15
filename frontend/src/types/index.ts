export type PageId =
  | "dashboard"
  | "accounts"
  | "transactions"
  | "create-transaction"
  | "crypto-lab"
  | "attack-simulator"
  | "verification-history"
  | "settings";

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  username: string;
  bank_id: "Bank A" | "Bank B" | string;
  role: "sender" | "receiver" | string;
  created_at: string;
}

export interface MathStep {
  dividend: string;
  divisor: string;
  quotient: string;
  remainder: string;
  equation: string;
}

export interface MathGcdResponse {
  operation: "gcd";
  a: string;
  b: string;
  gcd: string;
  x: string;
  y: string;
  bezout_equation: string;
  steps: MathStep[];
  step_lines: string[];
  summary: string;
}

export interface MathInverseResponse {
  operation: "inverse";
  exists: boolean;
  a: string;
  n: string;
  gcd: string;
  inverse: string | null;
  check_line: string | null;
  reason: string;
  steps: MathStep[];
  step_lines: string[];
}

export interface MathPowerBitRow {
  bit_index: number;
  bit: number;
  power_label: string;
  squared_value: string;
  running_result: string;
  multiplied: boolean;
}

export interface MathPowerResponse {
  operation: "power";
  exists: boolean;
  base: string;
  exponent: string;
  n: string;
  result: string | null;
  inverse_used: string | null;
  gcd?: string;
  equation?: string;
  reason: string | null;
  bit_table: MathPowerBitRow[];
  step_lines: string[];
}

export interface Account {
  id: number;
  account_number: string;
  account_holder: string;
  bank_name: string;
  bank_code: string;
  account_type: string;
  balance_inr: number;
  status: string;
  key_id: string;
  public_key_pem: string;
  key_algorithm: string;
  key_size: number;
  key_fingerprint: string;
  is_demo: boolean;
  created_at: string;
}

export interface Transaction {
  id: number;
  transaction_id: string;
  sender_bank: string;
  receiver_bank: string;
  receiver_account: string;
  amount_inr: number;
  currency: string;
  description: string;
  reference: string;
  canonical_payload: string;
  sha256_hash: string;
  rsa_signature_b64: string;
  hmac_digest: string;
  public_key_id: string;
  sha256_status: "Valid" | "Invalid" | "Pending";
  rsa_status: "Valid" | "Invalid" | "Pending";
  hmac_status: "Valid" | "Invalid" | "Pending";
  final_result: "Verified" | "Rejected" | "Pending";
  verification_time_ms: number;
  is_demo: boolean;
  created_at: string;
}

export interface VerificationLog {
  id: number;
  verification_id: string;
  transaction_id: string;
  sender_bank: string;
  receiver_bank: string;
  amount_inr: number;
  sha256_result: "Valid" | "Invalid" | "Pending";
  rsa_result: "Valid" | "Invalid" | "Pending";
  hmac_result: "Valid" | "Invalid" | "Pending";
  final_status: "Verified" | "Rejected" | "Pending";
  failure_reason: string | null;
  expected_sha256: string;
  computed_sha256: string;
  public_key_id: string;
  verification_time_ms: number;
  event_type: string;
  is_demo: boolean;
  created_at: string;
}

export interface TransactionDetailResponse {
  transaction: Transaction;
  verification_log: VerificationLog;
  public_key_pem: string;
}

export interface PaginatedTransactions {
  items: Transaction[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DashboardOverview {
  date_range: string;
  transaction_value_overview: {
    total_value: number;
    verified_value: number;
    rejected_value: number;
    pending_value: number;
    distribution: Array<{ name: string; value: number; count: number }>;
  };
  transaction_activity: Array<{
    period: string;
    verified_count: number;
    rejected_count: number;
    verified_value: number;
    rejected_value: number;
  }>;
  security_overview: {
    sha256_status: string;
    sha256_pass_rate: number;
    rsa_status: string;
    rsa_pass_rate: number;
    hmac_status: string;
    hmac_pass_rate: number;
    overall_health_pct: number;
  };
  monthly_transaction_limit: {
    simulated_total_value: number;
    configured_limit_inr: number;
    utilization_pct: number;
    remaining_inr: number;
  };
  security_performance: {
    total_requests: number;
    successful_verifications: number;
    failed_verifications: number;
    average_verification_ms: number;
  };
  transaction_activity_score: {
    total_transactions: number;
    verified_count: number;
    rejected_count: number;
    pending_count: number;
    success_percentage: number;
    rejected_percentage: number;
  };
  notifications: Array<{
    id: string;
    transaction_id: string;
    title: string;
    detail: string;
    status: "Verified" | "Rejected" | "Pending";
    timestamp: string;
  }>;
}

export interface LabKeyInfo {
  key_id: string;
  label: string;
  algorithm: string;
  key_size: number;
  public_key_pem: string;
  fingerprint_sha256: string;
  created_at: string;
}

export interface AttackSimulationResponse {
  attack_type: "message_tampering" | "invalid_signature" | "invalid_hmac";
  attack_title: string;
  transaction_id: string;
  verification_id: string;
  original_transaction: {
    sender_bank: string;
    receiver_bank: string;
    receiver_account: string;
    amount_inr: number;
    canonical_payload: string;
    sha256_hash: string;
    rsa_signature_preview: string;
    hmac_digest: string;
  };
  modified_transaction: {
    sender_bank: string;
    receiver_bank: string;
    receiver_account: string;
    amount_inr: number;
    canonical_payload: string;
    computed_sha256: string;
    submitted_rsa_signature_preview: string;
    submitted_hmac: string;
  };
  verification_process: Array<{ step: string; detail: string; status: string }>;
  security_checks: {
    sha256: string;
    rsa_pss: string;
    hmac_sha256: string;
  };
  final_result: string;
  failure_reason: string | null;
  verification_time_ms: number;
  explanation: string;
}

export interface SettingsResponse {
  policy: {
    monthly_limit_inr: number;
    enforce_hmac: boolean;
    enforce_rsa_pss: boolean;
    require_sha256_integrity: boolean;
    signature_algorithm: string;
    hash_algorithm: string;
    mac_algorithm: string;
  };
  bank_keys: Array<{
    key_id: string;
    bank_name: string;
    algorithm: string;
    key_size: number;
    fingerprint_sha256: string;
    public_key_pem: string;
    status: string;
    created_at: string;
  }>;
}
