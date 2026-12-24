import type { Metadata } from "next";
import { Geist_Mono, Readex_Pro } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import "./globals.css";
import { ThemeProvider } from "@/shared/theme/theme-provider";
import { Toaster } from "@/shared/ui/sonner";

const readex = Readex_Pro({ variable: "--font-readex", subsets: ["latin", "arabic"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "FustatAI",
  description: "Build, test and run AI agents.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${readex.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <NuqsAdapter>{children}</NuqsAdapter>
          <Toaster position="top-center" offset={76} mobileOffset={72} />
        </ThemeProvider>
      </body>
    </html>
  );
}
