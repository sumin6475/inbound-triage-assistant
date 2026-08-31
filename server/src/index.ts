import express from "express";
import { seed, listMessages } from "./db";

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

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
