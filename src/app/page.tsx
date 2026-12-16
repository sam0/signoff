import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

const ERRORS: Record<string, string> = {
  not_allowed: "That GitHub account isn't allowed to sign in here.",
  bad_state: "Sign-in expired or was interrupted. Try again.",
  github_failed: "GitHub didn't complete the sign-in. Try again.",
  not_configured: "GitHub sign-in isn't configured on this server yet.",
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getSession()) redirect("/inbox");
  const { error } = await searchParams;
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">The decision loop for AI agents</span>
          <h1>
            Your agent proposes.
            <br />
            <span className="gradient-text">You sign off.</span>
          </h1>
          <p className="hero-sub">
            Every idea shows up with why now, the evidence, and a prediction.
            Approve it in one tap. Signoff tracks what happened, so your agent
            learns what works.
          </p>
          {error && ERRORS[error] && (
            <p className="notice notice-error">{ERRORS[error]}</p>
          )}
          <div className="hero-actions">
            <a href="/api/auth/github" className="btn btn-primary btn-lg">
              <GitHubIcon /> Sign in with GitHub
            </a>
            {isDev && (
              <a href="/api/auth/dev" className="btn btn-secondary btn-lg">
                Dev sign-in
              </a>
            )}
          </div>
          <p className="hero-note">
            Signoff never posts anything itself. Your agent does the work; you
            keep the final say.
          </p>
        </div>

        <div className="hero-demo" aria-hidden>
          <div className="demo-card demo-proposal">
            <div className="card-meta">
              <span className="chip chip-type">Reel</span>
              <span>googlyiq · 1h ago</span>
            </div>
            <div className="demo-title">Guess the Player: Auction Special</div>
            <div className="card-why">
              <b>Why now</b> The IPL auction is tomorrow. This format brings
              1.6× more follows.
            </div>
            <div className="demo-foot">
              <span className="chip chip-target">Goal: 2,500 views</span>
              <span className="demo-btns">
                <span className="demo-btn ghost">Reject</span>
                <span className="demo-btn go">Approve</span>
              </span>
            </div>
          </div>
          <div className="demo-card demo-result">
            <div className="label">Result · 72h</div>
            <div className="demo-result-line">
              <span className="demo-big hit">2,940</span> views vs <b>2,500</b>{" "}
              predicted
              <span className="chip chip-approved">Hit</span>
            </div>
            <div className="pva-track">
              <div className="pva-fill" style={{ width: "85%" }} />
              <div className="pva-target" style={{ left: "72%" }} />
            </div>
          </div>
          <div className="demo-card demo-followers">
            <div className="label">Followers</div>
            <div className="demo-big">606</div>
            <span className="delta delta-up">▲ 126 this week</span>
          </div>
          <span className="demo-tag">Example</span>
        </div>
      </section>

      <section className="cycle" aria-labelledby="loop-title">
        <div className="cycle-head">
          <span className="eyebrow">How it works</span>
          <h2 id="loop-title">A loop, not a to-do list.</h2>
          <p className="cycle-sub">
            Every decision feeds the next one. The more you sign off, the
            sharper your agent gets.
          </p>
        </div>
        <Ring />
        <ol className="cycle-steps">
          {STEPS.map((s, i) => (
            <li key={s.name}>
              <span
                className="step-num"
                style={{ "--c": s.color } as React.CSSProperties}
              >
                {i + 1}
              </span>
              <div>
                <b>{s.name}</b>
                <span>{s.text}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="credit">
        <span>
          Built by <b>{MAKER.name}</b>, a product manager building with AI
          agents. GooglyIQ is customer zero.
        </span>
        <nav aria-label="About the maker">
          {MAKER.links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {l.label}
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
}

const STEPS = [
  {
    name: "Learn",
    color: "#1a73e8",
    text: "Your agent reads the room and sends a daily pulse: what's trending and why it matters.",
  },
  {
    name: "Propose",
    color: "#7b5cd6",
    text: "It pitches an idea with why now, the evidence, and a prediction.",
  },
  {
    name: "Sign off",
    color: "#c5487d",
    text: "You approve, edit or reject in one tap. Then the agent posts.",
  },
  {
    name: "Measure",
    color: "#1e8e3e",
    text: "Signoff scores the call, predicted vs actual, and feeds it back into Learn.",
  },
];

// The loop, drawn: four stops on a ring, clockwise, with a dot running round.
function Ring() {
  const R = 150;
  const C = 200;
  const pos = (deg: number) => [
    C + R * Math.cos((deg * Math.PI) / 180),
    C + R * Math.sin((deg * Math.PI) / 180),
  ];
  const stops = [-90, 0, 90, 180];
  return (
    <div
      className="ring"
      role="img"
      aria-label="A loop: Learn, Propose, Sign off, Measure, then back to Learn"
    >
      <svg viewBox="0 0 400 400" aria-hidden>
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1a73e8" />
            <stop offset="0.5" stopColor="#7b5cd6" />
            <stop offset="1" stopColor="#c5487d" />
          </linearGradient>
        </defs>
        <circle className="ring-track" cx={C} cy={C} r={R} />
        {[-45, 45, 135, 225].map((deg) => {
          const [x, y] = pos(deg);
          return (
            <path
              key={deg}
              className="ring-arrow"
              d="M-5,-7 L3,0 L-5,7"
              transform={`translate(${x} ${y}) rotate(${deg + 90})`}
            />
          );
        })}
        <circle className="ring-runner" r="7">
          <animateMotion
            dur="9s"
            repeatCount="indefinite"
            path={`M${C},${C - R} A${R},${R} 0 1,1 ${C - 0.01},${C - R}`}
          />
        </circle>
      </svg>
      {STEPS.map((s, i) => {
        const [x, y] = pos(stops[i]);
        return (
          <span
            key={s.name}
            className="ring-node"
            style={{ left: `${x / 4}%`, top: `${y / 4}%` }}
          >
            <span
              className="step-num"
              style={{ "--c": s.color } as React.CSSProperties}
            >
              {i + 1}
            </span>
            {s.name}
          </span>
        );
      })}
      <div className="ring-center">
        <strong>Every call makes the next one smarter.</strong>
        <span>Learn → Do → Learn</span>
      </div>
    </div>
  );
}

// Who built this. Shown on the sign-in page.
const MAKER = {
  name: "Sameer Sitaram",
  links: [
    { label: "sam0.github.io", href: "https://sam0.github.io/" },
    { label: "GitHub", href: "https://github.com/sam0" },
    { label: "Source code", href: "https://github.com/sam0/signoff" },
    {
      label: "GooglyIQ on Instagram",
      href: "https://www.instagram.com/googlyiq/",
    },
  ],
};

function GitHubIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="18"
      height="18"
      fill="currentColor"
      aria-hidden
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}
