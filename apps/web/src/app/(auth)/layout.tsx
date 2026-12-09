import { AuthFrame } from "@/components/auth/auth-frame";
import type { ReactNode } from "react";
import "./auth.css";

/**
 * The account screens (sign in, sign up, password recovery, email verification): the account shell
 * instead of the site header and footer. Checkout and onboarding keep the focused shell, `(focus)`.
 * Prototype only: nothing entered here is sent, checked or stored on a server.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthFrame>{children}</AuthFrame>;
}
