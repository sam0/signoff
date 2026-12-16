import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

const ERRORS: Record<string, string> = {
  not_allowed: "That GitHub account isn't allowed to sign in here.",
  bad_state: "Sign-in expired or was interrupted. Try again.",
  github_failed: "GitHub didn't complete the sign-in. Try again.",
  not_configured: "GitHub sign-in isn't configured on this server yet.",
};

const STEPS = [
  { name: "Learn", text: "Your agent reads what's trending and why it matters.", color: "#1a73e8", Icon: LearnIcon },
  { name: "Propose", text: "It sends an idea with the evidence and a prediction.", color: "#9334e6", Icon: ProposeIcon },
  { name: "Sign off", text: "You approve, edit or reject. Then it posts.", color: "#d93025", Icon: CheckIcon },
  { name: "Measure", text: "Signoff scores the result against the prediction.", color: "#188038", Icon: MeasureIcon },
];

const MAKER_LINKS = [
  { label: "sam0.github.io", href: "https://sam0.github.io/" },
  { label: "GitHub", href: "https://github.com/sam0" },
  { label: "Source code", href: "https://github.com/sam0/signoff" },
  { label: "GooglyIQ", href: "https://www.instagram.com/googlyiq/" },
];

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getSession()) redirect("/inbox");
  const { error } = await searchParams;
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="landing">
      <section className="hero">
        <h1>
          Your agent proposes.
          <br />
          <span className="gradient-text">You sign off.</span>
        </h1>
        <p className="hero-sub">One inbox to approve your AI agent&apos;s ideas, and see which ones worked.</p>
        {error && ERRORS[error] && <p className="notice notice-error">{ERRORS[error]}</p>}
        <div className="hero-actions">
          <a href="/api/auth/github" className="btn btn-primary btn-lg">
            Sign in with GitHub
          </a>
          {isDev && (
            <a href="/api/auth/dev" className="btn btn-secondary btn-lg">
              Dev sign-in
            </a>
          )}
        </div>
      </section>

      <figure className="shot">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/product-inbox.webp"
          width={1440}
          height={900}
          alt="The Signoff inbox: ideas waiting for approval, with follower growth and today's pulse alongside"
        />
        <figcaption>Sample data</figcaption>
      </figure>

      <section className="how" aria-labelledby="how-title">
        <h2 id="how-title">How it works</h2>
        <p className="how-sub">A loop. Every decision makes the next one smarter.</p>
        <ol className="loop-steps">
          {STEPS.map(({ name, text, color, Icon }) => (
            <li key={name} style={{ "--c": color } as React.CSSProperties}>
              <span className="loop-icon">
                <Icon />
              </span>
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <div className="loop-back" aria-hidden>
          <svg viewBox="0 0 1000 40" preserveAspectRatio="none">
            <path d="M875 4 V20 Q875 34 861 34 H139 Q125 34 125 20 V8" />
            <path d="M119 14 L125 6 L131 14" />
          </svg>
          <span>Back to Learn</span>
        </div>
      </section>

      <footer className="credit">
        <span>
          Built by <b>Sameer Sitaram</b>. Signoff never posts anything itself; your agent does the work and you keep the
          final say.
        </span>
        <nav aria-label="About the maker">
          {MAKER_LINKS.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
              {l.label}
            </a>
          ))}
        </nav>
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
      <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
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
