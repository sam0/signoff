import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

const ERRORS: Record<string, string> = {
  not_allowed: "That GitHub account isn't allowed to sign in here.",
  bad_state: "Sign-in expired or was interrupted. Try again.",
  github_failed: "GitHub didn't complete the sign-in. Try again.",
  not_configured: "GitHub sign-in isn't configured on this server yet.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getSession()) redirect("/inbox");
  const { error } = await searchParams;
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="landing">
      <h1>
        Your agent proposes.
        <br />
        <span className="gradient-text">You sign off.</span>
      </h1>
      <p>
        Every idea arrives with why now, the evidence, and a prediction. You approve, edit or reject. The agent acts,
        reports back, and Signoff keeps score.
      </p>
      <div className="loop" aria-label="The loop">
        <span>Listen</span>
        <span>Decide</span>
        <span>Approve</span>
        <span>Post</span>
        <span>Measure</span>
        <span>Learn</span>
      </div>
      {error && ERRORS[error] && <p className="notice notice-error">{ERRORS[error]}</p>}
      <a href="/api/auth/github" className="btn btn-primary btn-block">
        Sign in with GitHub
      </a>
      {isDev && (
        <a href="/api/auth/dev" className="btn btn-secondary btn-block">
          Dev sign-in (local only)
        </a>
      )}
    </div>
  );
}
