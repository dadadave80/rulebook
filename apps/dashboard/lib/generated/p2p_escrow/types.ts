import {Address} from '@stellar/stellar-sdk';

    /**
 * Error Enum: Error
 */
export const Error = {
  1 : { message: "InvalidAmount" },
  2 : { message: "InvalidExpiry" },
  3 : { message: "TradeNotFound" },
  4 : { message: "TradeNotOpen" },
  5 : { message: "Expired" },
  6 : { message: "NotExpired" },
  7 : { message: "AttestationMismatch" },
  8 : { message: "SellerFrozen" },
  9 : { message: "BuyerFrozen" },
  10 : { message: "RulePending" },
  11 : { message: "AttesterRevoked" },
  12 : { message: "SameParty" },
  100 : { message: "UpgradePending" },
  101 : { message: "UpgradeNotFound" },
  102 : { message: "UpgradeTooEarly" },
  103 : { message: "ArithmeticOverflow" },
  104 : { message: "InvalidConfig" }
}

/**
 * Struct: Trade
 */
export interface Trade {
  amount: bigint;
  buyer: string;
  expiry: bigint;
  seller: string;
  status: string;
}

/**
 * Struct: Upgrade
 */
export interface Upgrade {
  execute_after: bigint;
  wasm_hash: Uint8Array;
}

/**
 * Event: AttesterSet
 */
export interface AttesterSetEvent {
  name: "AttesterSet";
  data: {
    epoch: number;
    key?: Uint8Array | null;
  };
}

/**
 * Event: TradeOpened
 */
export interface TradeOpenedEvent {
  name: "TradeOpened";
  data: {
    trade_id: bigint;
    seller?: string;
    buyer?: string;
    amount?: bigint;
    expiry?: bigint;
  };
}

/**
 * Event: TradeRefunded
 */
export interface TradeRefundedEvent {
  name: "TradeRefunded";
  data: {
    trade_id: bigint;
    seller?: string;
    amount?: bigint;
  };
}

/**
 * Event: TradeReleased
 */
export interface TradeReleasedEvent {
  name: "TradeReleased";
  data: {
    trade_id: bigint;
    buyer?: string;
    amount?: bigint;
    epoch?: number;
  };
}

/**
 * Event: UpgradeExecuted
 */
export interface UpgradeExecutedEvent {
  name: "UpgradeExecuted";
  data: {
    wasm_hash: Uint8Array;
    execute_after?: bigint;
  };
}

/**
 * Event: UpgradeCancelled
 */
export interface UpgradeCancelledEvent {
  name: "UpgradeCancelled";
  data: {
    wasm_hash: Uint8Array;
    execute_after?: bigint;
  };
}

/**
 * Event: UpgradeScheduled
 */
export interface UpgradeScheduledEvent {
  name: "UpgradeScheduled";
  data: {
    wasm_hash: Uint8Array;
    execute_after?: bigint;
  };
}
    export type ContractEvent = AttesterSetEvent | TradeOpenedEvent | TradeRefundedEvent | TradeReleasedEvent | UpgradeExecutedEvent | UpgradeCancelledEvent | UpgradeScheduledEvent;
