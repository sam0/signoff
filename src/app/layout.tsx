import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { getSession } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "Signoff",
  description: "The decision loop for AI agents.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f6f4" },
    { media: "(prefers-color-scheme: dark)", color: "#151515" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <Link href={session ? "/inbox" : "/"} className="brand">
            Signoff
          </Link>
          {session && (
            <form action="/api/auth/logout" method="post">
              <button type="submit" className="link-button">
                Sign out
              </button>
            </form>
          )}
        </header>
        <main className="page">{children}</main>
      </body>
    </html>
  );
}
