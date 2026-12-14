import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { Providers } from "@/components/providers";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Matchday", template: "%s · Matchday" },
  description: "Radar do futebol: jogos do dia, estatísticas e análises das partidas.",
  applicationName: "Matchday",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
    { media: "(prefers-color-scheme: light)", color: "#f6f5f2" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="dark h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full bg-ground text-ink">
        <Script id="matchday-theme" strategy="beforeInteractive">
          {THEME_SCRIPT}
        </Script>
        <Providers>
          <Suspense>
            <AppShell>{children}</AppShell>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
