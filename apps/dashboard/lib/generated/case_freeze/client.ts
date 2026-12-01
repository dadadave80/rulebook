import {Case, Policy, Upgrade, ContractEvent} from './types';
import {Result, Spec, AssembledTransaction, Client as ContractClient, ClientOptions as ContractClientOptions, MethodOptions, ExternalExecutableRef} from '@stellar/stellar-sdk/contract';
import {Address, xdr} from '@stellar/stellar-sdk';

export interface Client {
  freeze(args: { officer: string | Address; case_id: bigint; account: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  clawback(args: { officer: string | Address; case_id: bigint; account: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  get_case(args: { case_id: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Case | null>>;
  has_hold(args: { case_id: bigint; account: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<boolean>>;
  unfreeze(args: { officer: string | Address; case_id: bigint; hold_case_id: bigint; account: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  authorize(args: { officer: string | Address; account: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  open_case(args: { officer: string | Address; case_id: bigint; authority: string; reference_hash: Uint8Array; subjects: Array<string | Address> }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  close_case(args: { officer: string | Address; case_id: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  hold_count(args: { account: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<number>>;
  is_officer(args: { officer: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<boolean>>;
  policy_hash(options?: MethodOptions): Promise<AssembledTransaction<Uint8Array>>;
  set_officer(args: { officer: string | Address; enabled: boolean }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  cancel_upgrade(args: { wasm_hash: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  execute_upgrade(args: { wasm_hash: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  mint_from_guard(args: { to: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  pending_upgrade(options?: MethodOptions): Promise<AssembledTransaction<Upgrade | null>>;
  schedule_upgrade(args: { wasm_hash: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  open_case_and_freeze(args: { officer: string | Address; case_id: bigint; authority: string; reference_hash: Uint8Array; accounts: Array<string | Address> }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
}

export class Client extends ContractClient {
  constructor(public readonly options: ContractClientOptions) {
    super(
      new Spec(["AAAAAQAAAAAAAAAAAAAABENhc2UAAAAFAAAAAAAAAAlhdXRob3JpdHkAAAAAAAARAAAAAAAAAARvcGVuAAAAAQAAAAAAAAAJb3BlbmVkX2J5AAAAAAAAEwAAAAAAAAAOcmVmZXJlbmNlX2hhc2gAAAAAA+4AAAAgAAAAAAAAAAhzdWJqZWN0cwAAA+oAAAAT", "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAAFwAAAAAAAAAKTm90T2ZmaWNlcgAAAAAAAQAAAAAAAAAKQ2FzZUV4aXN0cwAAAAAAAgAAAAAAAAAMQ2FzZU5vdEZvdW5kAAAAAwAAAAAAAAALQ2FzZU5vdE9wZW4AAAAABAAAAAAAAAAVQXV0aG9yaXR5Tm90UGVybWl0dGVkAAAAAAAABQAAAAAAAAANSW52YWxpZEFtb3VudAAAAAAAAAYAAAAAAAAAFEFkbWluQ2Fubm90QmVPZmZpY2VyAAAABwAAAAAAAAATSW52YWxpZEFjY291bnRDb3VudAAAAAAIAAAAAAAAAA1BY2NvdW50RnJvemVuAAAAAAAACQAAAAAAAAALUnVsZVBlbmRpbmcAAAAACgAAAAAAAAAQU3ViamVjdE5vdEluQ2FzZQAAAAsAAAAAAAAACkhvbGRFeGlzdHMAAAAAAAwAAAAAAAAADEhvbGROb3RGb3VuZAAAAA0AAAAAAAAAEE91dHN0YW5kaW5nSG9sZHMAAAAOAAAAAAAAABBQcm90ZWN0ZWRBY2NvdW50AAAADwAAAAAAAAANR3VhcmREaXNhYmxlZAAAAAAAABAAAAAAAAAAGUhvbGRBdXRob3JpdHlOb3RQZXJtaXR0ZWQAAAAAAAARAAAAAAAAABJBY3RpdmVIb2xkUmVxdWlyZWQAAAAAABIAAAAAAAAADlVwZ3JhZGVQZW5kaW5nAAAAAABkAAAAAAAAAA9VcGdyYWRlTm90Rm91bmQAAAAAZQAAAAAAAAAPVXBncmFkZVRvb0Vhcmx5AAAAAGYAAAAAAAAAEkFyaXRobWV0aWNPdmVyZmxvdwAAAAAAZwAAAAAAAAANSW52YWxpZENvbmZpZwAAAAAAAGg=", "AAAAAQAAAAAAAAAAAAAABlBvbGljeQAAAAAABQAAAAAAAAAIY2xhd2JhY2sAAAPoAAAD6gAAABEAAAAAAAAAFmNsYXdiYWNrX3JlcXVpcmVzX2hvbGQAAAAAA+gAAAABAAAAAAAAAAZmcmVlemUAAAAAA+gAAAPqAAAAEQAAAAAAAAAIdW5mcmVlemUAAAPoAAAD6gAAABEAAAAAAAAAGXVuZnJlZXplX2hvbGRfYXV0aG9yaXRpZXMAAAAAAAPoAAAD7AAAABEAAAPqAAAAEQ==", "AAAABQAAAAAAAAAAAAAABkZyb3plbgAAAAAAAQAAAAZmcm96ZW4AAAAAAAYAAAAAAAAAB2Nhc2VfaWQAAAAABgAAAAEAAAAAAAAAB2FjY291bnQAAAAAEwAAAAEAAAAAAAAAB29mZmljZXIAAAAAEwAAAAAAAAAAAAAACWF1dGhvcml0eQAAAAAAABEAAAAAAAAAAAAAAA5yZWZlcmVuY2VfaGFzaAAAAAAD7gAAACAAAAAAAAAAAAAAAAdiYWxhbmNlAAAAAAsAAAAAAAAAAg==", "AAAAAQAAAAAAAAAAAAAAB1VwZ3JhZGUAAAAAAgAAAAAAAAANZXhlY3V0ZV9hZnRlcgAAAAAAAAYAAAAAAAAACXdhc21faGFzaAAAAAAAA+4AAAAg", "AAAABQAAAAAAAAAAAAAACFVuZnJvemVuAAAAAQAAAAh1bmZyb3plbgAAAAcAAAAAAAAAB2Nhc2VfaWQAAAAABgAAAAEAAAAAAAAAB2FjY291bnQAAAAAEwAAAAEAAAAAAAAAB29mZmljZXIAAAAAEwAAAAAAAAAAAAAACWF1dGhvcml0eQAAAAAAABEAAAAAAAAAAAAAAA5yZWZlcmVuY2VfaGFzaAAAAAAD7gAAACAAAAAAAAAAAAAAAAxob2xkX2Nhc2VfaWQAAAAGAAAAAAAAAAAAAAAPcmVtYWluaW5nX2hvbGRzAAAAAAQAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAACkF1dGhvcml6ZWQAAAAAAAEAAAAKYXV0aG9yaXplZAAAAAAAAgAAAAAAAAAHYWNjb3VudAAAAAATAAAAAQAAAAAAAAAHb2ZmaWNlcgAAAAATAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAACkNhc2VDbG9zZWQAAAAAAAEAAAALY2FzZV9jbG9zZWQAAAAABAAAAAAAAAAHY2FzZV9pZAAAAAAGAAAAAQAAAAAAAAAHb2ZmaWNlcgAAAAATAAAAAAAAAAAAAAAJYXV0aG9yaXR5AAAAAAAAEQAAAAAAAAAAAAAADnJlZmVyZW5jZV9oYXNoAAAAAAPuAAAAIAAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAACkNhc2VPcGVuZWQAAAAAAAEAAAALY2FzZV9vcGVuZWQAAAAABQAAAAAAAAAHY2FzZV9pZAAAAAAGAAAAAQAAAAAAAAAHb2ZmaWNlcgAAAAATAAAAAAAAAAAAAAAJYXV0aG9yaXR5AAAAAAAAEQAAAAAAAAAAAAAADnJlZmVyZW5jZV9oYXNoAAAAAAPuAAAAIAAAAAAAAAAAAAAACHN1YmplY3RzAAAD6gAAABMAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAACkNsYXdlZEJhY2sAAAAAAAEAAAALY2xhd2VkX2JhY2sAAAAABgAAAAAAAAAHY2FzZV9pZAAAAAAGAAAAAQAAAAAAAAAHYWNjb3VudAAAAAATAAAAAQAAAAAAAAAHb2ZmaWNlcgAAAAATAAAAAAAAAAAAAAAJYXV0aG9yaXR5AAAAAAAAEQAAAAAAAAAAAAAADnJlZmVyZW5jZV9oYXNoAAAAAAPuAAAAIAAAAAAAAAAAAAAABmFtb3VudAAAAAAACwAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAACk9mZmljZXJTZXQAAAAAAAEAAAALb2ZmaWNlcl9zZXQAAAAAAgAAAAAAAAAHb2ZmaWNlcgAAAAATAAAAAQAAAAAAAAAHZW5hYmxlZAAAAAABAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAAD1VwZ3JhZGVFeGVjdXRlZAAAAAABAAAAEHVwZ3JhZGVfZXhlY3V0ZWQAAAACAAAAAAAAAAl3YXNtX2hhc2gAAAAAAAPuAAAAIAAAAAEAAAAAAAAADWV4ZWN1dGVfYWZ0ZXIAAAAAAAAGAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAAEFVwZ3JhZGVDYW5jZWxsZWQAAAABAAAAEXVwZ3JhZGVfY2FuY2VsbGVkAAAAAAAAAgAAAAAAAAAJd2FzbV9oYXNoAAAAAAAD7gAAACAAAAABAAAAAAAAAA1leGVjdXRlX2FmdGVyAAAAAAAABgAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAAEFVwZ3JhZGVTY2hlZHVsZWQAAAABAAAAEXVwZ3JhZGVfc2NoZWR1bGVkAAAAAAAAAgAAAAAAAAAJd2FzbV9oYXNoAAAAAAAD7gAAACAAAAABAAAAAAAAAA1leGVjdXRlX2FmdGVyAAAAAAAABgAAAAAAAAAC", "AAAAAAAAAAAAAAAGZnJlZXplAAAAAAADAAAAAAAAAAdvZmZpY2VyAAAAABMAAAAAAAAAB2Nhc2VfaWQAAAAABgAAAAAAAAAHYWNjb3VudAAAAAATAAAAAQAAA+kAAAACAAAAAw==", "AAAAAAAAAAAAAAAIY2xhd2JhY2sAAAAEAAAAAAAAAAdvZmZpY2VyAAAAABMAAAAAAAAAB2Nhc2VfaWQAAAAABgAAAAAAAAAHYWNjb3VudAAAAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAABAAAD6QAAAAIAAAAD", "AAAAAAAAAAAAAAAIZ2V0X2Nhc2UAAAABAAAAAAAAAAdjYXNlX2lkAAAAAAYAAAABAAAD6AAAB9AAAAAEQ2FzZQ==", "AAAAAAAAAAAAAAAIaGFzX2hvbGQAAAACAAAAAAAAAAdjYXNlX2lkAAAAAAYAAAAAAAAAB2FjY291bnQAAAAAEwAAAAEAAAAB", "AAAAAAAAAAAAAAAIdW5mcmVlemUAAAAEAAAAAAAAAAdvZmZpY2VyAAAAABMAAAAAAAAAB2Nhc2VfaWQAAAAABgAAAAAAAAAMaG9sZF9jYXNlX2lkAAAABgAAAAAAAAAHYWNjb3VudAAAAAATAAAAAQAAA+kAAAACAAAAAw==", "AAAAAAAAAAAAAAAJYXV0aG9yaXplAAAAAAAAAgAAAAAAAAAHb2ZmaWNlcgAAAAATAAAAAAAAAAdhY2NvdW50AAAAABMAAAABAAAD6QAAAAIAAAAD", "AAAAAAAAAAAAAAAJb3Blbl9jYXNlAAAAAAAABQAAAAAAAAAHb2ZmaWNlcgAAAAATAAAAAAAAAAdjYXNlX2lkAAAAAAYAAAAAAAAACWF1dGhvcml0eQAAAAAAABEAAAAAAAAADnJlZmVyZW5jZV9oYXNoAAAAAAPuAAAAIAAAAAAAAAAIc3ViamVjdHMAAAPqAAAAEwAAAAEAAAPpAAAAAgAAAAM=", "AAAAAAAAAAAAAAAKY2xvc2VfY2FzZQAAAAAAAgAAAAAAAAAHb2ZmaWNlcgAAAAATAAAAAAAAAAdjYXNlX2lkAAAAAAYAAAABAAAD6QAAAAIAAAAD", "AAAAAAAAAAAAAAAKaG9sZF9jb3VudAAAAAAAAQAAAAAAAAAHYWNjb3VudAAAAAATAAAAAQAAAAQ=", "AAAAAAAAAAAAAAAKaXNfb2ZmaWNlcgAAAAAAAQAAAAAAAAAHb2ZmaWNlcgAAAAATAAAAAQAAAAE=", "AAAAAAAAAAAAAAALcG9saWN5X2hhc2gAAAAAAAAAAAEAAAPuAAAAIA==", "AAAAAAAAAAAAAAALc2V0X29mZmljZXIAAAAAAgAAAAAAAAAHb2ZmaWNlcgAAAAATAAAAAAAAAAdlbmFibGVkAAAAAAEAAAABAAAD6QAAAAIAAAAD", "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAYAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAAAAAAZlc2Nyb3cAAAAAA+gAAAATAAAAAAAAAAVndWFyZAAAAAAAA+gAAAATAAAAAAAAAAtwb2xpY3lfaGFzaAAAAAPuAAAAIAAAAAAAAAAGcG9saWN5AAAAAAfQAAAABlBvbGljeQAAAAAAAQAAA+kAAAACAAAAAw==", "AAAAAAAAAAAAAAAOY2FuY2VsX3VwZ3JhZGUAAAAAAAEAAAAAAAAACXdhc21faGFzaAAAAAAAA+4AAAAgAAAAAQAAA+kAAAACAAAAAw==", "AAAAAAAAAAAAAAAPZXhlY3V0ZV91cGdyYWRlAAAAAAEAAAAAAAAACXdhc21faGFzaAAAAAAAA+4AAAAgAAAAAQAAA+kAAAACAAAAAw==", "AAAAAAAAAAAAAAAPbWludF9mcm9tX2d1YXJkAAAAAAIAAAAAAAAAAnRvAAAAAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAABAAAD6QAAAAIAAAAD", "AAAAAAAAAAAAAAAPcGVuZGluZ191cGdyYWRlAAAAAAAAAAABAAAD6AAAB9AAAAAHVXBncmFkZQA=", "AAAAAAAAAAAAAAAQc2NoZWR1bGVfdXBncmFkZQAAAAEAAAAAAAAACXdhc21faGFzaAAAAAAAA+4AAAAgAAAAAQAAA+kAAAACAAAAAw==", "AAAAAAAAAAAAAAAUb3Blbl9jYXNlX2FuZF9mcmVlemUAAAAFAAAAAAAAAAdvZmZpY2VyAAAAABMAAAAAAAAAB2Nhc2VfaWQAAAAABgAAAAAAAAAJYXV0aG9yaXR5AAAAAAAAEQAAAAAAAAAOcmVmZXJlbmNlX2hhc2gAAAAAA+4AAAAgAAAAAAAAAAhhY2NvdW50cwAAA+oAAAATAAAAAQAAA+kAAAACAAAAAw=="]),
      options
    );
  }

   static deploy<T = Client>(args: { admin: string | Address; token: string | Address; escrow: string | Address | null; guard: string | Address | null; policy_hash: Uint8Array; policy: Policy }, options: MethodOptions & Omit<ContractClientOptions, 'contractId'> & { salt?: Uint8Array; address?: string; } & ({ wasmHash: Uint8Array | string; format?: "hex" | "base64"; externalRef?: never; } | { externalRef: ExternalExecutableRef; wasmHash?: never; format?: never; })): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(args, options);
  }
  public readonly fromJson = {
    freeze : this.txFromJson<Result<null, Error>>,  clawback : this.txFromJson<Result<null, Error>>,  get_case : this.txFromJson<Case | null>,  has_hold : this.txFromJson<boolean>,  unfreeze : this.txFromJson<Result<null, Error>>,  authorize : this.txFromJson<Result<null, Error>>,  open_case : this.txFromJson<Result<null, Error>>,  close_case : this.txFromJson<Result<null, Error>>,  hold_count : this.txFromJson<number>,  is_officer : this.txFromJson<boolean>,  policy_hash : this.txFromJson<Uint8Array>,  set_officer : this.txFromJson<Result<null, Error>>,  cancel_upgrade : this.txFromJson<Result<null, Error>>,  execute_upgrade : this.txFromJson<Result<null, Error>>,  mint_from_guard : this.txFromJson<Result<null, Error>>,  pending_upgrade : this.txFromJson<Upgrade | null>,  schedule_upgrade : this.txFromJson<Result<null, Error>>,  open_case_and_freeze : this.txFromJson<Result<null, Error>>
  };

  /** @deprecated Use fromJson instead. */
  public readonly fromJSON = this.fromJson;

  /**
   * Parse a raw contract event (topics + data) into a typed {@link ContractEvent}.
   */
  parseEvent(topics: xdr.ScVal[] | string[], data: xdr.ScVal | string): ContractEvent | undefined {
    return this.spec.parseEvent(topics, data) as ContractEvent | undefined;
  }
  /**
   * Build a topics filter row for the "Frozen" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  frozenEventFilter(topicValues?: { case_id?: bigint; account?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Frozen", topicValues);
  }
  /**
   * Build a topics filter row for the "Unfrozen" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  unfrozenEventFilter(topicValues?: { case_id?: bigint; account?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Unfrozen", topicValues);
  }
  /**
   * Build a topics filter row for the "Authorized" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  authorizedEventFilter(topicValues?: { account?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Authorized", topicValues);
  }
  /**
   * Build a topics filter row for the "CaseClosed" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  caseClosedEventFilter(topicValues?: { case_id?: bigint }): string[] {
    return this.spec.eventTopicFilter("CaseClosed", topicValues);
  }
  /**
   * Build a topics filter row for the "CaseOpened" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  caseOpenedEventFilter(topicValues?: { case_id?: bigint }): string[] {
    return this.spec.eventTopicFilter("CaseOpened", topicValues);
  }
  /**
   * Build a topics filter row for the "ClawedBack" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  clawedBackEventFilter(topicValues?: { case_id?: bigint; account?: string | Address }): string[] {
    return this.spec.eventTopicFilter("ClawedBack", topicValues);
  }
  /**
   * Build a topics filter row for the "OfficerSet" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  officerSetEventFilter(topicValues?: { officer?: string | Address }): string[] {
    return this.spec.eventTopicFilter("OfficerSet", topicValues);
  }
  /**
   * Build a topics filter row for the "UpgradeExecuted" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  upgradeExecutedEventFilter(topicValues?: { wasm_hash?: Uint8Array }): string[] {
    return this.spec.eventTopicFilter("UpgradeExecuted", topicValues);
  }
  /**
   * Build a topics filter row for the "UpgradeCancelled" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  upgradeCancelledEventFilter(topicValues?: { wasm_hash?: Uint8Array }): string[] {
    return this.spec.eventTopicFilter("UpgradeCancelled", topicValues);
  }
  /**
   * Build a topics filter row for the "UpgradeScheduled" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  upgradeScheduledEventFilter(topicValues?: { wasm_hash?: Uint8Array }): string[] {
    return this.spec.eventTopicFilter("UpgradeScheduled", topicValues);
  }
}
