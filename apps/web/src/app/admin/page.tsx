import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/* Admin prototype only; see app/admin/layout.tsx for the production check. */
const AdminDashboard =
  process.env.NODE_ENV !== "production" || process.env.PC_ADMIN_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/admin/dashboard").then((module) => module.AdminDashboard))
    : null;

export function generateMetadata(): Metadata {
  return AdminDashboard ? { title: { absolute: "Dashboard · Admin · PapaCambridge" } } : {};
}

export default function AdminDashboardPage() {
  if (!AdminDashboard) notFound();
  return <AdminDashboard />;
}
