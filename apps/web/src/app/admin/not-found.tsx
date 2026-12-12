import Link from "next/link";

/** An /admin address that does not exist, inside the admin shell. */
export default function AdminNotFound() {
  return (
    <div className="aplanned">
      <p className="aph__eyebrow">Not found</p>
      <h1 className="aph__title">There is no admin page here</h1>
      <p className="aph__lede">Check the address, or go back to the dashboard.</p>
      <p style={{ marginTop: 20 }}>
        <Link className="btn btn--primary btn--sm" href="/admin">
          Dashboard
        </Link>
      </p>
    </div>
  );
}
