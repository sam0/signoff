import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Google_Sans } from "next/font/google";
import { getSession } from "@/lib/session";
import { pendingCount } from "@/lib/queries";
import { BrandMark, SearchIcon } from "@/components/Icons";
import { Nav } from "@/components/Nav";
import "./globals.css";

const sans = Google_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap", axes: ["opsz"], adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Signoff",
  description: "The decision loop for AI agents: listen, decide, approve, post, measure, learn.",
  appleWebApp: { capable: true, title: "Signoff", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f8fafd",
  colorScheme: "light",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const pending = session ? await pendingCount() : 0;
  return (
    <html lang="en" className={sans.variable}>
      <body className={session ? "signed-in" : "signed-out"}>
        <header className="appbar">
          <Link href={session ? "/inbox" : "/"} className="brand">
            <BrandMark />
            <span>Signoff</span>
          </Link>
          {session && (
            <form action="/history" className="appbar-search" role="search">
              <SearchIcon />
              <input type="search" name="q" placeholder="Search decisions" aria-label="Search decisions" />
            </form>
          )}
          {!session && (
            <a href="/api/auth/github" className="btn btn-secondary account">
              Sign in
            </a>
          )}
          {session && (
            <div className="account">
              <form action="/api/auth/logout" method="post">
                <button type="submit" className="text-button">
                  Sign out
                </button>
              </form>
              <span className="avatar" title={session.login}>
                {session.login.slice(0, 1).toUpperCase()}
              </span>
            </div>
          )}
        </header>
        <div className="shell">
          {session && <Nav pending={pending} />}
          <main className="page">{children}</main>
        </div>
      </body>
    </html>
  );
}
