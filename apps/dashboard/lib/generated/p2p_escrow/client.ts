import {Trade, Upgrade, ContractEvent} from './types';
import {Result, Spec, AssembledTransaction, Client as ContractClient, ClientOptions as ContractClientOptions, MethodOptions, ExternalExecutableRef} from '@stellar/stellar-sdk/contract';
import {Address, xdr} from '@stellar/stellar-sdk';

export interface Client {
  refund(args: { trade_id: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  release(args: { trade_id: bigint; attestation: Uint8Array; signature: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  get_trade(args: { trade_id: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Trade | null>>;
  open_trade(args: { seller: string | Address; buyer: string | Address; amount: bigint; expiry: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  policy_hash(options?: MethodOptions): Promise<AssembledTransaction<Uint8Array>>;
  get_attester(options?: MethodOptions): Promise<AssembledTransaction<[number, Uint8Array | null]>>;
  set_attester(args: { key: Uint8Array | null }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  cancel_upgrade(args: { wasm_hash: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  execute_upgrade(args: { wasm_hash: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  pending_upgrade(options?: MethodOptions): Promise<AssembledTransaction<Upgrade | null>>;
  release_message(args: { trade_id: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<Uint8Array, Error>>>;
  schedule_upgrade(args: { wasm_hash: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
}

export class Client extends ContractClient {
  constructor(public readonly options: ContractClientOptions) {
    super(
      new Spec(["AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAAEQAAAAAAAAANSW52YWxpZEFtb3VudAAAAAAAAAEAAAAAAAAADUludmFsaWRFeHBpcnkAAAAAAAACAAAAAAAAAA1UcmFkZU5vdEZvdW5kAAAAAAAAAwAAAAAAAAAMVHJhZGVOb3RPcGVuAAAABAAAAAAAAAAHRXhwaXJlZAAAAAAFAAAAAAAAAApOb3RFeHBpcmVkAAAAAAAGAAAAAAAAABNBdHRlc3RhdGlvbk1pc21hdGNoAAAAAAcAAAAAAAAADFNlbGxlckZyb3plbgAAAAgAAAAAAAAAC0J1eWVyRnJvemVuAAAAAAkAAAAAAAAAC1J1bGVQZW5kaW5nAAAAAAoAAAAAAAAAD0F0dGVzdGVyUmV2b2tlZAAAAAALAAAAAAAAAAlTYW1lUGFydHkAAAAAAAAMAAAAAAAAAA5VcGdyYWRlUGVuZGluZwAAAAAAZAAAAAAAAAAPVXBncmFkZU5vdEZvdW5kAAAAAGUAAAAAAAAAD1VwZ3JhZGVUb29FYXJseQAAAABmAAAAAAAAABJBcml0aG1ldGljT3ZlcmZsb3cAAAAAAGcAAAAAAAAADUludmFsaWRDb25maWcAAAAAAABo", "AAAAAQAAAAAAAAAAAAAABVRyYWRlAAAAAAAABQAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAVidXllcgAAAAAAABMAAAAAAAAABmV4cGlyeQAAAAAABgAAAAAAAAAGc2VsbGVyAAAAAAATAAAAAAAAAAZzdGF0dXMAAAAAABE=", "AAAAAQAAAAAAAAAAAAAAB1VwZ3JhZGUAAAAAAgAAAAAAAAANZXhlY3V0ZV9hZnRlcgAAAAAAAAYAAAAAAAAACXdhc21faGFzaAAAAAAAA+4AAAAg", "AAAABQAAAAAAAAAAAAAAC0F0dGVzdGVyU2V0AAAAAAEAAAAMYXR0ZXN0ZXJfc2V0AAAAAgAAAAAAAAAFZXBvY2gAAAAAAAAEAAAAAQAAAAAAAAADa2V5AAAAA+gAAAPuAAAAIAAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAAC1RyYWRlT3BlbmVkAAAAAAEAAAAMdHJhZGVfb3BlbmVkAAAABQAAAAAAAAAIdHJhZGVfaWQAAAAGAAAAAQAAAAAAAAAGc2VsbGVyAAAAAAATAAAAAAAAAAAAAAAFYnV5ZXIAAAAAAAATAAAAAAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAAAAAAGZXhwaXJ5AAAAAAAGAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAADVRyYWRlUmVmdW5kZWQAAAAAAAABAAAADnRyYWRlX3JlZnVuZGVkAAAAAAADAAAAAAAAAAh0cmFkZV9pZAAAAAYAAAABAAAAAAAAAAZzZWxsZXIAAAAAABMAAAAAAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAADVRyYWRlUmVsZWFzZWQAAAAAAAABAAAADnRyYWRlX3JlbGVhc2VkAAAAAAAEAAAAAAAAAAh0cmFkZV9pZAAAAAYAAAABAAAAAAAAAAVidXllcgAAAAAAABMAAAAAAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAAAAAAVlcG9jaAAAAAAAAAQAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAAD1VwZ3JhZGVFeGVjdXRlZAAAAAABAAAAEHVwZ3JhZGVfZXhlY3V0ZWQAAAACAAAAAAAAAAl3YXNtX2hhc2gAAAAAAAPuAAAAIAAAAAEAAAAAAAAADWV4ZWN1dGVfYWZ0ZXIAAAAAAAAGAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAAEFVwZ3JhZGVDYW5jZWxsZWQAAAABAAAAEXVwZ3JhZGVfY2FuY2VsbGVkAAAAAAAAAgAAAAAAAAAJd2FzbV9oYXNoAAAAAAAD7gAAACAAAAABAAAAAAAAAA1leGVjdXRlX2FmdGVyAAAAAAAABgAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAAEFVwZ3JhZGVTY2hlZHVsZWQAAAABAAAAEXVwZ3JhZGVfc2NoZWR1bGVkAAAAAAAAAgAAAAAAAAAJd2FzbV9oYXNoAAAAAAAD7gAAACAAAAABAAAAAAAAAA1leGVjdXRlX2FmdGVyAAAAAAAABgAAAAAAAAAC", "AAAAAAAAAAAAAAAGcmVmdW5kAAAAAAABAAAAAAAAAAh0cmFkZV9pZAAAAAYAAAABAAAD6QAAAAIAAAAD", "AAAAAAAAAAAAAAAHcmVsZWFzZQAAAAADAAAAAAAAAAh0cmFkZV9pZAAAAAYAAAAAAAAAC2F0dGVzdGF0aW9uAAAAAA4AAAAAAAAACXNpZ25hdHVyZQAAAAAAA+4AAABAAAAAAQAAA+kAAAACAAAAAw==", "AAAAAAAAAAAAAAAJZ2V0X3RyYWRlAAAAAAAAAQAAAAAAAAAIdHJhZGVfaWQAAAAGAAAAAQAAA+gAAAfQAAAABVRyYWRlAAAA", "AAAAAAAAAAAAAAAKb3Blbl90cmFkZQAAAAAABAAAAAAAAAAGc2VsbGVyAAAAAAATAAAAAAAAAAVidXllcgAAAAAAABMAAAAAAAAABmFtb3VudAAAAAAACwAAAAAAAAAGZXhwaXJ5AAAAAAAGAAAAAQAAA+kAAAAGAAAAAw==", "AAAAAAAAAAAAAAALcG9saWN5X2hhc2gAAAAAAAAAAAEAAAPuAAAAIA==", "AAAAAAAAAAAAAAAMZ2V0X2F0dGVzdGVyAAAAAAAAAAEAAAPtAAAAAgAAAAQAAAPoAAAD7gAAACA=", "AAAAAAAAAAAAAAAMc2V0X2F0dGVzdGVyAAAAAQAAAAAAAAADa2V5AAAAA+gAAAPuAAAAIAAAAAEAAAPpAAAAAgAAAAM=", "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAUAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAAAAAAtwb2xpY3lfaGFzaAAAAAPuAAAAIAAAAAAAAAAQaWRlbnRpdHlfZW5hYmxlZAAAAAEAAAAAAAAADGF0dGVzdGVyX2tleQAAA+gAAAPuAAAAIAAAAAEAAAPpAAAAAgAAAAM=", "AAAAAAAAAAAAAAAOY2FuY2VsX3VwZ3JhZGUAAAAAAAEAAAAAAAAACXdhc21faGFzaAAAAAAAA+4AAAAgAAAAAQAAA+kAAAACAAAAAw==", "AAAAAAAAAAAAAAAPZXhlY3V0ZV91cGdyYWRlAAAAAAEAAAAAAAAACXdhc21faGFzaAAAAAAAA+4AAAAgAAAAAQAAA+kAAAACAAAAAw==", "AAAAAAAAAAAAAAAPcGVuZGluZ191cGdyYWRlAAAAAAAAAAABAAAD6AAAB9AAAAAHVXBncmFkZQA=", "AAAAAAAAAAAAAAAPcmVsZWFzZV9tZXNzYWdlAAAAAAEAAAAAAAAACHRyYWRlX2lkAAAABgAAAAEAAAPpAAAADgAAAAM=", "AAAAAAAAAAAAAAAQc2NoZWR1bGVfdXBncmFkZQAAAAEAAAAAAAAACXdhc21faGFzaAAAAAAAA+4AAAAgAAAAAQAAA+kAAAACAAAAAw=="]),
      options
    );
  }

   static deploy<T = Client>(args: { admin: string | Address; token: string | Address; policy_hash: Uint8Array; identity_enabled: boolean; attester_key: Uint8Array | null }, options: MethodOptions & Omit<ContractClientOptions, 'contractId'> & { salt?: Uint8Array; address?: string; } & ({ wasmHash: Uint8Array | string; format?: "hex" | "base64"; externalRef?: never; } | { externalRef: ExternalExecutableRef; wasmHash?: never; format?: never; })): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(args, options);
  }
  public readonly fromJson = {
    refund : this.txFromJson<Result<null, Error>>,  release : this.txFromJson<Result<null, Error>>,  get_trade : this.txFromJson<Trade | null>,  open_trade : this.txFromJson<Result<bigint, Error>>,  policy_hash : this.txFromJson<Uint8Array>,  get_attester : this.txFromJson<[number, Uint8Array | null]>,  set_attester : this.txFromJson<Result<null, Error>>,  cancel_upgrade : this.txFromJson<Result<null, Error>>,  execute_upgrade : this.txFromJson<Result<null, Error>>,  pending_upgrade : this.txFromJson<Upgrade | null>,  release_message : this.txFromJson<Result<Uint8Array, Error>>,  schedule_upgrade : this.txFromJson<Result<null, Error>>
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
   * Build a topics filter row for the "AttesterSet" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  attesterSetEventFilter(topicValues?: { epoch?: number }): string[] {
    return this.spec.eventTopicFilter("AttesterSet", topicValues);
  }
  /**
   * Build a topics filter row for the "TradeOpened" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  tradeOpenedEventFilter(topicValues?: { trade_id?: bigint }): string[] {
    return this.spec.eventTopicFilter("TradeOpened", topicValues);
  }
  /**
   * Build a topics filter row for the "TradeRefunded" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  tradeRefundedEventFilter(topicValues?: { trade_id?: bigint }): string[] {
    return this.spec.eventTopicFilter("TradeRefunded", topicValues);
  }
  /**
   * Build a topics filter row for the "TradeReleased" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  tradeReleasedEventFilter(topicValues?: { trade_id?: bigint }): string[] {
    return this.spec.eventTopicFilter("TradeReleased", topicValues);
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
