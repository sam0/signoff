import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { LandingDemo } from "./LandingDemo";

const ERRORS: Record<string, string> = {
  not_allowed: "That GitHub account isn't allowed to sign in here.",
  bad_state: "Sign-in expired or was interrupted. Try again.",
  github_failed: "GitHub didn't complete the sign-in. Try again.",
  not_configured: "GitHub sign-in isn't configured on this server yet.",
};

const STEPS = [
  { n: 1, name: "Your agent pitches", text: "Each idea comes with why now and how many followers it should bring." },
  { n: 2, name: "You decide", text: "Approve, edit or reject in one tap. Or save it for later." },
  { n: 3, name: "It gets smarter", text: "Signoff scores the real result, so the next pitch is better." },
];

export default async function Landing({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getSession()) redirect("/inbox");
  const { error } = await searchParams;
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">The approval inbox for AI agents</p>
          <h1>
            Your AI agent posts only what <span className="hero-accent">you approve.</span>
          </h1>
          <p className="hero-sub">It pitches ideas. You say yes or no. It learns what works.</p>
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
          <p className="hero-fine">Invite only for now.</p>
        </div>
        <div className="hero-demo">
          <LandingDemo />
          <p className="demo-hint">Try it: tap Approve</p>
        </div>
      </section>

      <section aria-labelledby="how-title">
        <h2 id="how-title" className="sr-only">
          How it works
        </h2>
        <ol className="steps">
          {STEPS.map((s) => (
            <li key={s.n} className="steps-item">
              <span className="steps-n">{s.n}</span>
              <span className="steps-name">{s.name}</span>
              <span className="steps-text">{s.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="proof" aria-labelledby="proof-title">
        <p className="proof-label" id="proof-title">
          Running live
        </p>
        <p className="proof-text">
          <a href="https://www.instagram.com/googlyiq/" target="_blank" rel="noopener noreferrer">
            @googlyiq
          </a>
          , an Instagram cricket quiz channel. An AI agent makes every reel, and every new one goes through Signoff first.
        </p>
      </section>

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
