# Inbound Triage Assistant

A local tool that classifies Northwind Advisors' shared inbox with an LLM. For each message it returns a one-line summary, a category, a priority, and a suggested next action. Broken bodies are filtered before the model call; a failed API call on one item does not stop the rest of the batch.

Engineering decisions are in [`RATIONALE.md`](./RATIONALE.md). The prompt lives in [`prompts/triage.md`](./prompts/triage.md).

## Quick start

You need Node.js 20+ and an OpenAI API key.

```bash
git clone https://github.com/sumin6475/inbound-triage-assistant.git
cd inbound-triage-assistant

npm install
npm install --prefix client
npm install --prefix server

cp server/.env.example server/.env
# set OPENAI_API_KEY and OPENAI_MODEL (e.g. gpt-4o-mini)

npm run dev
```

Open the Vite URL printed in the terminal (usually `http://localhost:5173`). The API is at `http://localhost:3001`.

Do not commit `server/.env`. `server/data/` is local SQLite and is gitignored.

## Design choices & tradeoffs

- **React + Express + SQLite.** The UI starts a triage run and displays the results. The API key and LLM call stay on the server. A local SQLite file is enough for this 13-message MVP.
- **Two tables, 1:N.** `messages` holds the original inbound items. `triage_results` appends a new row per run so a prompt change does not overwrite history. The list endpoint joins the latest result per message (`MAX(id)`).
- **Deterministic pre-filter, then LLM.** Near-empty or garbled bodies (`inb-010`, `inb-011`) never reach the model. They are stored with `error` set and classification fields null.
- **Structured Outputs + Zod.** `responses.parse` with `zodTextFormat(TriageSchema)` constrains `category` and `priority` to the allowed enums. If `output_parsed` is missing, that row is stored as an error and the loop continues.

## Airtable

Not implemented. Two tables, one linked relationship:

- **Inbound Messages** — `id`, `received_at`, `channel`, `from_name`, `from_org`, `subject`, `body`
- **Triage Results** — `summary`, `category` (single select), `priority` (single select), `next_action`, `error`, linked to Inbound Messages

Relationship: one message → many results. A prompt change adds a new result row instead of overwriting. Category as a single select means taxonomy growth is adding an option, not a migration.

## n8n automation

Not implemented. After a triage run, an n8n webhook would fire:

- **IF** `priority = high` and `error` is empty → Slack `#inbound-urgent` (summary + `next_action`)
- **ELSE IF** `error` is set or `category = unclear` → Slack `#inbound-review`

I would use n8n rather than Zapier because this app talks to local SQLite; n8n can hit `localhost` without a tunnel.

## How I used AI

I used Cursor to scaffold Express/Vite, to type the SQLite helpers, and to fix syntax and API errors while I was wiring the LLM call. Taxonomy, priority rules, and what counts as broken bodies were my calls after reading the 13 messages.

One override: an early draft sent broken bodies to the model and asked it to guess. I did not want a `.` or a truncated MIME part turned into a fake intent, so I put a deterministic pre-filter in front of the LLM (`server/src/preFilter.ts`). I also compared the stored outputs with the category definitions and found that `inb-004` was classified as `prospect` even though the prompt defines recruiting as `business_outreach`.
