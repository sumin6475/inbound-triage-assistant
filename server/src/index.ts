import express from "express";
import fs from "node:fs/promises";
import path from "node:path";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

app.get("/api/messages", async (req, res) => {
  try {
    const filePath = path.resolve(process.cwd(), "inbound.json");
    const rawData = await fs.readFile(filePath, "utf-8");
    const sanitized = rawData.replace(/\\x([0-9a-fA-F]{2})/g, "\\u00$1");
    const messages = JSON.parse(sanitized);

    if (!Array.isArray(messages)) {
      return res
        .status(400)
        .json({ error: "inbound.json must contain an array" });
    }
    return res.json({ messages, count: messages.length });
  } catch (error) {
    return res.status(500).json({ error: "Failed to load inbound messages" });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
