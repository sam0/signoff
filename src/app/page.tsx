export default function Home() {
  return (
    <main style={{ maxWidth: 560, margin: "0 auto", padding: "48px 20px" }}>
      <h1 style={{ marginBottom: 4 }}>Signoff</h1>
      <p style={{ marginTop: 0, color: "#555" }}>The decision loop for AI agents.</p>
      <p>
        Agents propose. A human approves, edits, or rejects. The agent acts and reports back.
        Signoff keeps score.
      </p>
      <p style={{ color: "#555" }}>
        Right now only the agent API is live. The inbox comes next.
      </p>
    </main>
  );
}
