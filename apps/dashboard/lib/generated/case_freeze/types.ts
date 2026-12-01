import {Address} from '@stellar/stellar-sdk';

    /**
 * Struct: Case
 */
export interface Case {
  authority: string;
  open: boolean;
  opened_by: string;
  reference_hash: Uint8Array;
  subjects: Array<string>;
}

/**
 * Error Enum: Error
 */
export const Error = {
  1 : { message: "NotOfficer" },
  2 : { message: "CaseExists" },
  3 : { message: "CaseNotFound" },
  4 : { message: "CaseNotOpen" },
  5 : { message: "AuthorityNotPermitted" },
  6 : { message: "InvalidAmount" },
  7 : { message: "AdminCannotBeOfficer" },
  8 : { message: "InvalidAccountCount" },
  9 : { message: "AccountFrozen" },
  10 : { message: "RulePending" },
  11 : { message: "SubjectNotInCase" },
  12 : { message: "HoldExists" },
  13 : { message: "HoldNotFound" },
  14 : { message: "OutstandingHolds" },
  15 : { message: "ProtectedAccount" },
  16 : { message: "GuardDisabled" },
  17 : { message: "HoldAuthorityNotPermitted" },
  18 : { message: "ActiveHoldRequired" },
  100 : { message: "UpgradePending" },
  101 : { message: "UpgradeNotFound" },
  102 : { message: "UpgradeTooEarly" },
  103 : { message: "ArithmeticOverflow" },
  104 : { message: "InvalidConfig" }
}

/**
 * Struct: Policy
 */
export interface Policy {
  clawback: Array<string> | null;
  clawback_requires_hold: boolean | null;
  freeze: Array<string> | null;
  unfreeze: Array<string> | null;
  unfreeze_hold_authorities: Map<string, Array<string>> | null;
}

/**
 * Event: Frozen
 */
export interface FrozenEvent {
  name: "Frozen";
  data: {
    case_id: bigint;
    account: string;
    officer?: string;
    authority?: string;
    reference_hash?: Uint8Array;
    balance?: bigint;
  };
}

/**
 * Struct: Upgrade
 */
export interface Upgrade {
  execute_after: bigint;
  wasm_hash: Uint8Array;
}

/**
 * Event: Unfrozen
 */
export interface UnfrozenEvent {
  name: "Unfrozen";
  data: {
    case_id: bigint;
    account: string;
    officer?: string;
    authority?: string;
    reference_hash?: Uint8Array;
    hold_case_id?: bigint;
    remaining_holds?: number;
  };
}

/**
 * Event: Authorized
 */
export interface AuthorizedEvent {
  name: "Authorized";
  data: {
    account: string;
    officer?: string;
  };
}

/**
 * Event: CaseClosed
 */
export interface CaseClosedEvent {
  name: "CaseClosed";
  data: {
    case_id: bigint;
    officer?: string;
    authority?: string;
    reference_hash?: Uint8Array;
  };
}

/**
 * Event: CaseOpened
 */
export interface CaseOpenedEvent {
  name: "CaseOpened";
  data: {
    case_id: bigint;
    officer?: string;
    authority?: string;
    reference_hash?: Uint8Array;
    subjects?: Array<string>;
  };
}

/**
 * Event: ClawedBack
 */
export interface ClawedBackEvent {
  name: "ClawedBack";
  data: {
    case_id: bigint;
    account: string;
    officer?: string;
    authority?: string;
    reference_hash?: Uint8Array;
    amount?: bigint;
  };
}

/**
 * Event: OfficerSet
 */
export interface OfficerSetEvent {
  name: "OfficerSet";
  data: {
    officer: string;
    enabled?: boolean;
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
    export type ContractEvent = FrozenEvent | UnfrozenEvent | AuthorizedEvent | CaseClosedEvent | CaseOpenedEvent | ClawedBackEvent | OfficerSetEvent | UpgradeExecutedEvent | UpgradeCancelledEvent | UpgradeScheduledEvent;
