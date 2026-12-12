import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Signoff",
  description: "The decision loop for AI agents.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, -apple-system, sans-serif",
          lineHeight: 1.5,
          color: "#111",
          background: "#fafafa",
        }}
      >
        {children}
      </body>
    </html>
  );
}
