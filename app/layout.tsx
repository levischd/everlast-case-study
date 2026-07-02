import { ConvexAuthNextjsServerProvider } from "@convex-dev/auth/nextjs/server";
import type { Metadata } from "next";
import { Geist_Mono, Hanken_Grotesk } from "next/font/google";

import { ConvexClientProvider } from "@/components/convex-client-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { AnchoredToastProvider } from "@/components/ui/toast";
import { rootMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

import "./globals.css";

export const metadata: Metadata = rootMetadata;

const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
});

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ConvexAuthNextjsServerProvider>
      <html
        lang="en"
        suppressHydrationWarning
        className={cn(
          "antialiased",
          fontMono.variable,
          "font-sans",
          hankenGrotesk.variable
        )}
      >
        <body>
          <ThemeProvider>
            <AnchoredToastProvider>
              <ConvexClientProvider>{children}</ConvexClientProvider>
            </AnchoredToastProvider>
          </ThemeProvider>
        </body>
      </html>
    </ConvexAuthNextjsServerProvider>
  );
}
