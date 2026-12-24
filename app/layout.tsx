import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { TabBar } from "@/components/shell/tab-bar";
import { ThemeScript } from "@/components/theme/theme-script";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ví của tôi",
  description: "Ví điện tử — số dư, chi tiêu và giao dịch gần đây.",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Ví của tôi" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the layout extend under the notch; safe-area insets pull it back.
  viewportFit: "cover",
  // No maximumScale / userScalable — pinch-zoom stays available.
  // themeColor is deliberately not set here: Next would emit one meta per
  // prefers-color-scheme, which a manual theme override can't update.
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={inter.variable} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#f1f2f5" />
        <ThemeScript />
      </head>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-primary focus:px-3 focus:py-2 focus:text-on-primary"
        >
          Tới nội dung chính
        </a>
        {children}
        <TabBar />
      </body>
    </html>
  );
}
