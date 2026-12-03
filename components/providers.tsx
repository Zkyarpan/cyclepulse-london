"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

import { CommandPaletteProvider } from "@/components/command/command-palette";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

export function Providers({ children }: { children: ReactNode }) {
  return (
    // reducedMotion="user": every Motion animation honours prefers-reduced-motion.
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={250}>
        <CommandPaletteProvider>
          {children}
          <Toaster position="bottom-center" />
        </CommandPaletteProvider>
      </TooltipProvider>
    </MotionConfig>
  );
}
