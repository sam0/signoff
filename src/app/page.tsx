import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

const ERRORS: Record<string, string> = {
  not_allowed: "That GitHub account isn't allowed to sign in here.",
  bad_state: "Sign-in expired or was interrupted. Try again.",
  github_failed: "GitHub didn't complete the sign-in. Try again.",
  not_configured: "GitHub sign-in isn't configured on this server yet.",
};

export default async function Landing({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getSession()) redirect("/inbox");
  const { error } = await searchParams;
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="landing">
      <section className="hero">
        <h1>
          Your agent proposes.
          <br />
          <span className="hero-accent">You sign off.</span>
        </h1>
        <p className="hero-sub">Approve your AI agent&apos;s ideas in one tap, and see which ones actually worked.</p>
        {error && ERRORS[error] && <p className="notice notice-error">{ERRORS[error]}</p>}
        <div className="hero-actions">
          <a href="/api/auth/github" className="btn btn-primary btn-lg">
            Sign in with GitHub
          </a>
          {isDev && (
            <a href="/api/auth/dev" className="btn btn-text btn-lg">
              Dev sign-in
            </a>
          )}
        </div>
      </section>

      {/* One example idea: the whole product in a single card. */}
      <figure className="example" aria-label="Example of an idea from an agent">
        <div className="card example-card">
          <span className="example-from">From your agent</span>
          <span className="idea-title">Post reel: Guess the Player, Auction Special</span>
          <span className="idea-why">IPL mini-auction is tomorrow. Guess the Player reels bring 1.6x more follows.</span>
          <div className="example-foot">
            <span className="idea-meta">~28 new followers</span>
            <span className="example-buttons" aria-hidden>
              <span className="btn btn-text btn-sm">Later</span>
              <span className="btn btn-tonal btn-sm">Approve</span>
            </span>
          </div>
        </div>
        <figcaption>Every idea comes with why, why now, and what it should bring.</figcaption>
      </figure>

      <footer className="credit">
        Built by{" "}
        <a href="https://sam0.github.io/" target="_blank" rel="noopener noreferrer">
          Sameer Sitaram
        </a>
        <span aria-hidden> · </span>
        <a href="https://github.com/sam0/signoff" target="_blank" rel="noopener noreferrer">
          Source
        </a>
      </footer>
    </div>
  );
}
