import { notFound } from "next/navigation";

/*
 * Any other /parent address: the portal's own 404 inside its shell (app/parent/not-found.tsx).
 * Without the prototype the layout has already answered with the site's ordinary 404.
 */
export default function ParentUnknownPage() {
  notFound();
}
