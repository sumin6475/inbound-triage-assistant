import "dotenv/config";
import express from "express";
import { seed, listMessages, saveTriageResult } from "./db";
import { preFilter } from "./preFilter";
import { triageWithLlm } from "./triage";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

seed();

app.get("/api/messages", (_req, res) => {
  try {
    const messages = listMessages();
    res.json({ messages, count: messages.length });
  } catch (error) {
    res.status(500).json({ error: "Failed to list messages" });
  }
});

app.post("/api/triage", async (_req, res) => {
  try {
    const messages = listMessages() as Array<{
      id: string;
      body: string;
      channel: string;
      from_name: string;
      from_org: string;
      subject: string;
    }>;

    let filtered = 0;
    let triaged = 0;
    let failed = 0;

    for (const msg of messages) {
      try {
        const verdict = preFilter(msg);

        if (!verdict.pass) {
          saveTriageResult({
            message_id: msg.id,
            summary: null,
            category: null,
            priority: null,
            next_action: null,
            error: verdict.reason,
          });
          filtered += 1;
          continue;
        }

        const result = await triageWithLlm(msg);
        saveTriageResult({
          message_id: msg.id,
          summary: result.summary,
          category: result.category,
          priority: result.priority,
          next_action: result.next_action,
          error: null,
        });
        triaged += 1;
      } catch (error) {
        console.error(`Failed on ${msg.id}:`, error);
        failed += 1;
        saveTriageResult({
          message_id: msg.id,
          summary: null,
          category: null,
          priority: null,
          next_action: null,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    res.json({ filtered, triaged, failed, total: messages.length });
  } catch (error) {
    res.status(500).json({ error: "Failed to triage messages" });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
