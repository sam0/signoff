import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Inter, Space_Grotesk } from "next/font/google";
import { getSession } from "@/lib/session";
import { pendingCount } from "@/lib/queries";
import { BrandMark } from "@/components/Icons";
import { TabBar } from "@/components/TabBar";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space", display: "swap" });

export const metadata: Metadata = {
  title: "Signoff",
  description: "The decision loop for AI agents: listen, decide, approve, post, measure, learn.",
  appleWebApp: { capable: true, title: "Signoff", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0c10" },
    { media: "(prefers-color-scheme: light)", color: "#f4f5f9" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const pending = session ? await pendingCount() : 0;
  return (
    <html lang="en" className={`${inter.variable} ${space.variable}`}>
      <body>
        <header className="topbar">
          <Link href={session ? "/inbox" : "/"} className="brand">
            <BrandMark />
            Signoff
          </Link>
          {session && (
            <div className="avatar-menu">
              <span className="avatar" title={session.login}>
                {session.login.slice(0, 1)}
              </span>
              <form action="/api/auth/logout" method="post">
                <button type="submit" className="link-button">
                  Sign out
                </button>
              </form>
            </div>
          )}
        </header>
        <main className="page">{children}</main>
        {session && <TabBar pending={pending} />}
      </body>
    </html>
  );
}
