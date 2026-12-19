import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Toaster } from "sonner";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/sign-out-button";
import { NavLinks } from "@/components/nav-links";
import { NotificationBell } from "@/components/notification-bell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Content Command Center | History Unveiled VA",
  description: "Content automation system for History Unveiled VA",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <html lang="en" className="dark">
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-background font-sans antialiased`}>
        <div className="relative flex min-h-screen flex-col">
          <header className="lg:sticky lg:top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="container flex min-h-14 max-w-screen-2xl flex-wrap items-center gap-3 px-4 py-2">
              <div className="flex min-w-0">
                <Link className="flex items-center space-x-2" href="/">
                  <span className="font-bold text-xl bg-gradient-to-r from-amber-500 to-orange-600 bg-clip-text text-transparent">
                    Content Command Center
                  </span>
                </Link>
              </div>
              {user && (
                <>
                  <NavLinks />
                  <div className="ml-auto flex items-center gap-4">
                    <NotificationBell />
                    <SignOutButton />
                  </div>
                </>
              )}
            </div>
          </header>
          <main className="flex-1">
            {children}
          </main>
        </div>
        <Toaster theme="dark" richColors position="bottom-right" />
      </body>
    </html>
  );
}
