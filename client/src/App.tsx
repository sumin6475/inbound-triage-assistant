import { useState, useEffect } from "react";
import "./App.css";

type InboundMessage = {
  id: string;
  received_at: string;
  channel: string;
  from_name: string;
  from_org: string;
  subject: string;
  body: string;
  summary: string | null;
  category: string | null;
  priority: string | null;
  next_action: string | null;
  error: string | null;
};

type MessagesResponse = {
  messages: InboundMessage[];
  count: number;
};

export default function App() {
  const [messages, setMessages] = useState<InboundMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isTriaging, setIsTriaging] = useState(false);

  async function loadMessage() {
    const response = await fetch("/api/messages");
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`);
    }
    const data: MessagesResponse = await response.json();
    setMessages(data.messages);
  }

  useEffect(() => {
    loadMessage()
      .catch((error) => {
        setError(
          error instanceof Error ? error.message : "Failed to load messages",
        );
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  async function runTriage() {
    setIsTriaging(true);
    setError(null);
    try {
      const response = await fetch("/api/triage", { method: "POST" });
      if (!response.ok) {
        throw new Error(`Triage failed: ${response.status}`);
      }
      await loadMessage();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Failed to triage messages",
      );
    } finally {
      setIsTriaging(false);
    }
  }
  if (isLoading) {
    return <main>Loading messages...</main>;
  }

  if (error) {
    return (
      <main>
        <h1>Inbound Messages</h1>
        <p role="alert">Could not load messages: {error}</p>
      </main>
    );
  }
  return (
    <main>
      <h1>Inbound Messages</h1>
      <p>{messages.length} messages loaded</p>
      <button onClick={runTriage} disabled={isTriaging}>
        {isTriaging ? "Triaging..." : "Run Triage"}
      </button>

      {messages.map((msg) => (
        <article key={msg.id} style={{ marginBottom: "2rem" }}>
          <h2>
            <strong>Subject:</strong> {msg.subject || "(no subject)"}
          </h2>
          <p>
            <strong>From:</strong> {msg.from_name || "(unknown sender)"} from{" "}
            {msg.channel}
          </p>
          <p>
            <strong>Body:</strong> {msg.body || "(no body)"}
          </p>
          <p>
            <strong>Summary:</strong> {msg.summary || "(no summary)"}
          </p>
          <p>
            <strong>Category:</strong> {msg.category || "(no category)"}
          </p>
          <p>
            <strong>Priority:</strong> {msg.priority || "(no priority)"}
          </p>
          <p>
            <strong>Next Action:</strong>{" "}
            {msg.next_action || "(no next action)"}
          </p>
          {msg.error ? (
            <p role="alert">
              <strong>Error:</strong> {msg.error}
            </p>
          ) : null}
        </article>
      ))}
    </main>
  );
}
