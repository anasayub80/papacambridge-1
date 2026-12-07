"use client";

import { BoardProvider } from "@/context/board-provider";
import { CartProvider } from "@/context/cart-provider";
import { SearchProvider } from "@/context/search-provider";
import { ThemeProvider } from "@/context/theme-provider";
import type { ReactNode } from "react";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <BoardProvider>
        <CartProvider>
          <SearchProvider>{children}</SearchProvider>
        </CartProvider>
      </BoardProvider>
    </ThemeProvider>
  );
}
