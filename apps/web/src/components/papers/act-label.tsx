/** Short label on phones ("QP"), full label from 721px; the full label is always in the name. */
export function ActLabel({ short, long }: { short: string; long: string }) {
  if (short === long) return <span>{long}</span>;
  return (
    <>
      {/* Phones: "QP" shows and the full name is read after it (the name contains the visible text). */}
      <span className="pp-act__short">{short} </span>
      <span className="pp-act__long">{long}</span>
    </>
  );
}
