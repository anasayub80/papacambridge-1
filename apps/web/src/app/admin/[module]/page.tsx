import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";

/*
 * Admin modules that are not built yet (Phase 1C.1): an honest "planned" page each. The ids match
 * `PLANNED_MODULES` in components/admin/nav-config.ts (a test keeps them in step); a built module
 * gets its own folder, which takes precedence over this route. Admin prototype only; see
 * app/admin/layout.tsx for the production check.
 */
const MODULES = ["academics", "papers", "questions", "notes", "videos", "mocks", "catalog", "students", "orders", "staff", "settings"] as const;
type ModuleId = (typeof MODULES)[number];

const PlannedModule =
  process.env.NODE_ENV !== "production" || process.env.PC_ADMIN_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/admin/planned-module").then((module) => module.PlannedModule))
    : null;

export const dynamicParams = false;

export function generateStaticParams(): { module: ModuleId }[] {
  return MODULES.map((module) => ({ module }));
}

const isModule = (value: string): value is ModuleId => (MODULES as readonly string[]).includes(value);

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }): Promise<Metadata> {
  const { module } = await params;
  if (process.env.NODE_ENV !== "production" || process.env.PC_ADMIN_PROTOTYPE === "1") {
    if (isModule(module)) {
      const { getNavItem } = await import("@/components/admin/nav-config");
      return { title: getNavItem(module).label };
    }
  }
  return {};
}

export default async function AdminPlannedModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  if (!PlannedModule || !isModule(module)) notFound();
  return <PlannedModule id={module} />;
}
