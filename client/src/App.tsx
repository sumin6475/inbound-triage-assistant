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
};

type MessagesResponse = {
  messages: InboundMessage[];
  count: number;
};

export default function App() {
  const [messages, setMessages] = useState<InboundMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadMessage() {
      try {
        const response = await fetch("/api/messages");
        if (!response.ok) {
          throw new Error(`Request failed: ${response.status}`);
        }
        const data: MessagesResponse = await response.json();
        setMessages(data.messages);
      } catch (error) {
        setError(
          error instanceof Error ? error.message : "Failed to load messages",
        );
      } finally {
        setIsLoading(false);
      }
    }
    loadMessage();
  }, []);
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

      {messages.map((msg) => (
        <article key={msg.id} style={{ marginBottom: "2rem" }}>
          <h2>{msg.subject || "(no subject)"}</h2>
          <p>
            {msg.from_name || "(unknown sender)"} from {msg.channel}
          </p>
          <p>{msg.body || "(no body)"}</p>
        </article>
      ))}
    </main>
  );
}
