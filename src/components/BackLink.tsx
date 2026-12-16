"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "./Icons";

// Goes back to wherever you came from inside Signoff (Home, History, Stats),
// and to Home when the page was opened directly.
export function BackLink() {
  const router = useRouter();
  return (
    <Link
      href="/inbox"
      className="back"
      onClick={(e) => {
        if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) {
          e.preventDefault();
          router.back();
        }
      }}
    >
      <ArrowLeft /> Back
    </Link>
  );
}
