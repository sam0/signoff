import Link from "next/link";

export default function NotFound() {
  return (
    <div className="landing">
      <h1>Not found</h1>
      <p>That page or proposal doesn&apos;t exist.</p>
      <Link href="/inbox" className="btn btn-secondary btn-block">
        Back to inbox
      </Link>
    </div>
  );
}
