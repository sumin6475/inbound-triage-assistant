import Database from "better-sqlite3";
import path from "node:path";
import fs from "fs";

const dataDir = path.resolve(process.cwd(), "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const db = new Database(path.join(dataDir, "triage.db"));

db.exec(`
    CREATE TABLE IF NOT EXISTS messages(
    id TEXT PRIMARY KEY,
    received_at TEXT,
    channel TEXT,
    from_name TEXT,
    from_org TEXT,
    subject TEXT,
    body TEXT, 
    raw_json TEXT)`);

db.exec(`CREATE TABLE IF NOT EXISTS triage_results (
    id INTEGER PRIMARY KEY,
    message_id TEXT NOT NULL,
    summary TEXT,
    category TEXT,
    priority TEXT,
    next_action TEXT,
    error TEXT,
    created_at TEXT DEFAULT (datetime('now')))`);

export function seed() {
  const filePath = path.resolve(process.cwd(), "inbound.json");
  const rawData = fs.readFileSync(filePath, "utf-8");
  const sanitized = rawData.replace(/\\x([0-9a-fA-F]{2})/g, "\\u00$1");
  const messages = JSON.parse(sanitized);

  if (!Array.isArray(messages)) {
    throw new Error("inbound.json must contain an array");
  }

  const insert = db.prepare(
    `INSERT OR REPLACE INTO messages (id, received_at, channel, from_name, from_org, subject, body, raw_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  for (const msg of messages) {
    insert.run(
      msg.id,
      msg.received_at,
      msg.channel,
      msg.from_name,
      msg.from_org,
      msg.subject,
      msg.body,
      JSON.stringify(msg),
    );
  }
  console.log(`Seeded ${messages.length} messages into the database`);
}

export function listMessages() {
  return db
    .prepare(
      `SELECT m.id, m.received_at, m.channel, m.from_name, m.from_org, m.subject, m.body, 
      t.summary, t.category, t.priority, t.next_action, t.error 
      FROM messages m 
      LEFT JOIN (
      SELECT message_id, summary, category, priority, next_action, error 
      FROM triage_results
      WHERE id IN (
      SELECT MAX(id) FROM triage_results GROUP BY message_id
      ) 
      )t ON t.message_id = m.id 
      ORDER BY m.received_at`,
    )
    .all();
}

export function saveTriageResult(row: {
  message_id: string;
  summary: string | null;
  category: string | null;
  priority: string | null;
  next_action: string | null;
  error: string | null;
}) {
  db.prepare(
    `INSERT INTO triage_results (message_id, summary, category, priority, next_action, error) VALUES (@message_id, @summary, @category, @priority, @next_action, @error)`,
  ).run(row);
}
