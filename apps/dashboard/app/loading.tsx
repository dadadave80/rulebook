export default function Loading() {
  return (
    <main className="loading-state" role="status">
      <span className="logo" />
      <h1>Loading reporting workspace</h1>
      <p>Reading notices and ledger evidence.</p>
      <div className="load-line" />
    </main>
  );
}
