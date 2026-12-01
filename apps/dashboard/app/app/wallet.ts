"use client";

// Freighter only. The API is imported on demand so the server render never touches it.
import { useCallback, useEffect, useState } from "react";
import { PASSPHRASE } from "@/lib/stellar";
import type { Sign } from "@/lib/stellar";

export type Wallet = {
  state: "checking" | "missing" | "disconnected" | "ready";
  address: string;
  passphrase: string;
  network: string;
  error?: string;
};

const freighter = () => import("@stellar/freighter-api");
const NONE = { address: "", passphrase: "", network: "" };

export function useWallet() {
  const [w, setW] = useState<Wallet>({ state: "checking", ...NONE });

  useEffect(() => {
    let live = true;
    let stop = () => {};
    (async () => {
      const f = await freighter();
      const installed = await f.isConnected();
      if (!live) return;
      if (installed.error || !installed.isConnected) return setW({ state: "missing", ...NONE });
      const allowed = await f.isAllowed();
      const [a, n] = allowed.isAllowed ? await Promise.all([f.getAddress(), f.getNetworkDetails()]) : [null, null];
      if (!live) return;
      setW(a?.address && n ? { state: "ready", address: a.address, passphrase: n.networkPassphrase, network: n.network } : { state: "disconnected", ...NONE });
      // Follows account and network switches made in the extension.
      const watcher = new f.WatchWalletChanges(2000);
      watcher.watch(({ address, network, networkPassphrase, error }) => {
        if (!live || error) return;
        setW((p) => (p.state === "ready" && address ? { state: "ready", address, passphrase: networkPassphrase, network } : p));
      });
      stop = () => watcher.stop();
    })();
    return () => {
      live = false;
      stop();
    };
  }, []);

  const connect = useCallback(async () => {
    const f = await freighter();
    const r = await f.requestAccess();
    if (r.error) return setW((p) => ({ ...p, error: r.error!.message }));
    const n = await f.getNetworkDetails();
    setW({ state: "ready", address: r.address, passphrase: n.networkPassphrase, network: n.network });
  }, []);

  const sign: Sign = useCallback(
    async (xdr: string) => {
      const f = await freighter();
      const r = await f.signTransaction(xdr, { networkPassphrase: PASSPHRASE, address: w.address });
      if (r.error) throw new Error(r.error.message || "The wallet declined the request.");
      return { signedTxXdr: r.signedTxXdr, signerAddress: r.signerAddress };
    },
    [w.address],
  );

  return { wallet: w, connect, sign, onTestnet: w.passphrase === PASSPHRASE };
}
