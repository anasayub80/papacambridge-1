/** Admin pages while their code loads: the shell stays; only the content area waits. */
export default function AdminLoading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading">
      <span className="askel pc-shimmer" style={{ width: 120, height: 12 }} aria-hidden="true" />
      <span className="askel pc-shimmer" style={{ width: 280, height: 28, marginTop: 12 }} aria-hidden="true" />
      <span className="askel pc-shimmer" style={{ width: "60%", height: 14, marginTop: 14 }} aria-hidden="true" />
    </div>
  );
}
