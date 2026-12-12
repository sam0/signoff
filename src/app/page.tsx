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
      <h1>The decision loop for AI agents.</h1>
      <p>
        Agents propose. A human approves, edits, or rejects. The agent acts and reports back.
        Signoff keeps score.
      </p>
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
