import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import Script from "next/script";
import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { Providers } from "@/components/providers";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

/** Barlow: a grotesk with the plain, sturdy shapes of stadium signage. The condensed cut carries
 *  the scoreboard: wordmark, kickoff times, scores and headline figures. */
const barlow = Barlow({ variable: "--font-barlow", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const barlowCondensed = Barlow_Condensed({ variable: "--font-barlow-condensed", subsets: ["latin"], weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "Matchday", template: "%s · Matchday" },
  description: "Radar do futebol: jogos do dia, estatísticas e análises das partidas.",
  applicationName: "Matchday",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0e1110" },
    { media: "(prefers-color-scheme: light)", color: "#f5f6f7" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${barlow.variable} ${barlowCondensed.variable} dark h-full antialiased`} suppressHydrationWarning>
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
