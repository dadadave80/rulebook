"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { shortHash } from "../lib/records";
import "./contract-console.css";

const TESTNET = "Test SDF Network ; September 2015";

export async function checkWallet(address: string) {
  const api = await import("@stellar/freighter-api");
  const [account, network] = await Promise.all([
    api.getAddress(),
    api.getNetwork(),
  ]);
  if (account.error || !account.address || account.address !== address)
    throw new Error("The active account changed. Reconnect your wallet.");
  if (network.error || network.networkPassphrase !== TESTNET)
    throw new Error("Switch Freighter to Testnet and reconnect.");
}

type Wallet = {
  address: string;
  busy: boolean;
  missing: boolean;
  error: string;
  connect: () => Promise<void>;
};

const WalletContext = createContext<Wallet | null>(null);
export function useWallet() {
  const state = useContext(WalletContext);
  if (!state) throw new Error("WalletProvider is required.");
  return state;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");

  async function connect() {
    if (busy) return;
    setBusy(true);
    setError("");
    setMissing(false);
    try {
      const api = await import("@stellar/freighter-api");
      if (!(await api.isConnected()).isConnected) {
        setMissing(true);
        throw new Error("Install Freighter, then connect again.");
      }
      const account = await api.requestAccess();
      if (account.error || !account.address)
        throw new Error(
          account.error?.message || "Wallet access was declined.",
        );
      await checkWallet(account.address);
      setAddress(account.address);
    } catch (e) {
      setAddress("");
      setError(e instanceof Error ? e.message : "Could not connect Freighter.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!address) return;
    let active = true;
    function refresh() {
      void checkWallet(address).catch((e: Error) => {
        if (active) {
          setAddress("");
          setError(e.message);
        }
      });
    }
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
    };
  }, [address]);

  return (
    <WalletContext.Provider value={{ address, busy, error, missing, connect }}>
      {children}
    </WalletContext.Provider>
  );
}

export function WalletButton({ className = "" }: { className?: string }) {
  const { address, connect, error, missing, busy } = useWallet();
  const [showFeedback, setShowFeedback] = useState(false);
  return (
    <span className="wallet-entry">
      <button
        type="button"
        className={"wallet-trigger " + className}
        disabled={busy}
        title={address || "Connect Freighter on Stellar testnet"}
        onClick={() => {
          setShowFeedback(true);
          void connect();
        }}
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <rect x="3" y="6" width="18" height="14" rx="2" />
          <path d="M4 6l12-3v3m5 5h-6v4h6" />
        </svg>
        {busy ? "Connecting…" : address ? shortHash(address) : "Connect wallet"}
      </button>
      {showFeedback && error && (
        <span className="wallet-note" role="status">
          {error}{" "}
          {missing && (
            <a
              href="https://www.freighter.app/"
              target="_blank"
              rel="noreferrer"
            >
              Get Freighter ↗
            </a>
          )}{" "}
          <button
            type="button"
            aria-label="Dismiss wallet message"
            onClick={() => setShowFeedback(false)}
          >
            ×
          </button>
        </span>
      )}
    </span>
  );
}
