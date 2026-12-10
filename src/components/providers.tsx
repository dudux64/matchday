"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PreferencesProvider, usePreferences } from "@/lib/preferences";
import { ThemeProvider } from "@/lib/theme";

function Motion({ children }: { children: React.ReactNode }) {
  const { prefs } = usePreferences();
  const reducedMotion = prefs.motion === "reduced" ? "always" : prefs.motion === "full" ? "never" : "user";
  return <MotionConfig reducedMotion={reducedMotion} transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}>{children}</MotionConfig>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <PreferencesProvider>
          <Motion>
            <TooltipProvider delay={250}>
              {children}
              <Toaster position="bottom-right" />
            </TooltipProvider>
          </Motion>
        </PreferencesProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
