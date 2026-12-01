import Link from "next/link";
export const metadata = { title: "Page not found" };
export default function NotFound() {
  return (
    <main className="loading-state">
      <span className="logo" aria-hidden="true" />
      <h1>Page not found</h1>
      <p>This page does not exist in the Rulebook testnet console.</p>
      <Link className="control" href="/">
        Back to Rulebook
      </Link>
    </main>
  );
}
