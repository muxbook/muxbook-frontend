// Response shapes of muxbook-backend's /v1 API. Amounts are strings in base units.

export interface IndexerStatus {
  lastLedger: number | null;
  latestLedger: number | null;
  lagLedgers: number | null;
  lastError: string | null;
  lastRunAt: string | null;
}

export interface TokenInfo {
  token: string;
  symbol: string;
  name: string;
  decimals: number;
}

export interface Reconciliation {
  id: string;
  token: string;
  ledgerBalance: string;
  chainBalance: string | null;
  difference: string | null;
  status: "matched" | "mismatch" | "indexer_behind" | "error";
  indexedLedger: number | null;
  latestLedger: number | null;
  detail: string | null;
  createdAt: string;
}

export interface TokenTotals {
  token: string;
  onchain: string;
  subAccounts: string;
  suspense: string;
  pending: string;
  clawback: string;
  metadata: TokenInfo | null;
  reconciliation: Reconciliation | null;
}

export interface Overview {
  network: "testnet" | "mainnet";
  omnibus: string;
  customers: number;
  indexer: IndexerStatus;
  tokens: TokenTotals[];
}

export interface Balance {
  token: string;
  balance: string;
}

export interface Customer {
  subId: string;
  label: string | null;
  externalRef: string | null;
  depositAddress: string;
  createdAt: string;
}

export interface CustomerDetail extends Customer {
  balances: { token: string; balance: string; inFlight: string; available: string }[];
}

export interface EntryLine {
  entryId: string;
  kind: string;
  token: string;
  description: string;
  change: string;
  eventId: string;
  txHash: string;
  ledger: number;
  closedAt: string;
}

export type PayoutState = "submitting" | "submitted" | "queued" | "sent" | "cancelled" | "failed";

export interface Payout {
  id: string;
  idempotencyKey: string;
  subId: string;
  token: string;
  destination: string;
  amount: string;
  reference: string;
  mode: "immediate" | "queued";
  state: PayoutState;
  chainPayoutId: string | null;
  releaseAt: string | null;
  /** The latest transaction: the send, or the queue transaction while queued. */
  txHash: string | null;
  queueTxHash: string | null;
  cancelTxHash: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BookTransfer {
  id: string;
  idempotencyKey: string;
  fromSub: string;
  toSub: string;
  token: string;
  amount: string;
  reference: string;
  state: "submitting" | "submitted" | "recorded" | "failed";
  txHash: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChainEvent {
  id: string;
  ledger: number;
  closedAt: string;
  txHash: string;
  contractId: string;
  kind: string;
  body: Record<string, unknown>;
}

export interface Signer {
  publicKey: string;
  account: string;
  role: "admin" | "operator";
}

export interface ChainConfig {
  omnibus: string;
  signers: Signer[];
  thresholds: { admin: number; operator: number };
  paused: boolean;
  policies: {
    token: string;
    policy: { maxPerPayout: string; dailyLimit: string; delayAbove: string; delaySeconds: string } | null;
    window: { startedAt: string; spent: string };
  }[];
}

export interface UnregisteredSub {
  subId: string;
  depositAddress: string;
  balances: Balance[];
}

export interface WebhookDelivery {
  id: string;
  type: string;
  status: "delivered" | "pending" | "failed";
  attempts: number;
  lastError: string | null;
  nextAttemptAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}
