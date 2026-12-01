"use client";
export default function ErrorState({ reset }: { reset: () => void }) {
  return (
    <main className="loading-state" role="alert">
      <span className="logo" />
      <h1>Workspace unavailable</h1>
      <p>The evidence view could not load.</p>
      <button className="control" onClick={reset}>
        Retry workspace
      </button>
    </main>
  );
}
