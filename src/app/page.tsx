import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

const ERRORS: Record<string, string> = {
  not_allowed: "That GitHub account isn't allowed to sign in here.",
  bad_state: "Sign-in expired or was interrupted. Try again.",
  github_failed: "GitHub didn't complete the sign-in. Try again.",
  not_configured: "GitHub sign-in isn't configured on this server yet.",
};

// The loop, clockwise from the top. Three steps are the agent's; one is yours.
const LOOP = [
  { pos: "top", name: "Learn", who: "Agent", text: "Reads trends and past results", Icon: LearnIcon },
  { pos: "right", name: "Propose", who: "Agent", text: "Pitches an idea with a prediction", Icon: ProposeIcon },
  { pos: "bottom", name: "Sign off", who: "You", text: "Approve, edit or reject", Icon: CheckIcon },
  { pos: "left", name: "Measure", who: "Signoff", text: "Scores the real result", Icon: MeasureIcon },
] as const;

export default async function Landing({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getSession()) redirect("/inbox");
  const { error } = await searchParams;
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="landing">
      <section className="hero">
        <p className="eyebrow">The approval inbox for AI agents</p>
        <h1>
          Your agent proposes.
          <br />
          <span className="hero-accent">You sign off.</span>
        </h1>
        <p className="hero-sub">It learns from every call you make.</p>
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

      <section className="loop" aria-labelledby="loop-title">
        <h2 id="loop-title" className="landing-h2">
          How it works
        </h2>
        <div className="ring">
          <div className="ring-track" aria-hidden>
            <svg className="ring-arrows" viewBox="0 0 300 300">
              {[45, 135, 225, 315].map((a) => (
                <path key={a} d="M145 -5.5 L155 0 L145 5.5 Z" transform={`rotate(${a} 150 150)`} />
              ))}
            </svg>
            <span className="ring-runner" />
          </div>
          <p className="ring-center" aria-hidden>
            Every loop,
            <br />
            sharper ideas
          </p>
          <ol className="ring-steps">
            {LOOP.map(({ pos, name, who, text, Icon }, i) => (
              <li key={name} className={`step step-${pos}${who === "You" ? " step-you" : ""}`}>
                <span className="step-dot">
                  <Icon />
                </span>
                <span className="step-copy">
                  <span className="step-name">
                    <span className="sr-only">{i + 1}. </span>
                    {name}
                    <span className="step-who">{who}</span>
                  </span>
                  <span className="step-text">{text}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="ring-repeat">↻ Then it starts again, a little smarter.</p>
        </div>
      </section>

      <section className="example" aria-labelledby="example-title">
        <h2 id="example-title" className="landing-h2">
          What lands in your inbox
        </h2>
        <div className="card example-card" aria-label="Example idea">
          <span className="idea-title">Post reel: Guess the Player, Auction Special</span>
          <span className="idea-why">IPL auction is tomorrow. This format brings 1.6x more follows.</span>
          <div className="example-foot">
            <span className="idea-meta">~28 new followers</span>
            <span className="example-buttons" aria-hidden>
              <span className="btn btn-text btn-sm">Later</span>
              <span className="btn btn-tonal btn-sm">Approve</span>
            </span>
          </div>
        </div>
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

const icon = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};
function LearnIcon() {
  return (
    <svg {...icon}>
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z" />
    </svg>
  );
}
function ProposeIcon() {
  return (
    <svg {...icon}>
      <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3Z" />
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg {...icon}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
function MeasureIcon() {
  return (
    <svg {...icon}>
      <path d="M4 20V11M10 20V5M16 20v-6M21 20H3" />
    </svg>
  );
}
