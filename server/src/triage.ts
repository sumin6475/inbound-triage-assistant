import fs from "node:fs";
import path from "node:path";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";

const client = new OpenAI();

const TriageSchema = z.object({
  summary: z.string(),
  category: z.enum([
    "prospect",
    "existing_client",
    "business_outreach",
    "noise",
    "unclear",
  ]),
  priority: z.enum(["low", "medium", "high"]),
  next_action: z.string(),
});

const systemPrompt = fs.readFileSync(
  path.resolve(process.cwd(), "..", "prompts", "triage.md"),
  "utf-8",
);

export async function triageWithLlm(message: {
  id: string;
  channel: string;
  from_name: string;
  from_org: string;
  subject: string;
  body: string;
}) {
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  if (!process.env.OPENAI_API_KEY || !model) {
    throw new Error("Missing OPENAI_API_KEY or OPENAI_MODEL");
  }
  try {
    const response = await client.responses.parse({
      model,
      instructions: systemPrompt,
      input: JSON.stringify({
        channel: message.channel,
        from_name: message.from_name,
        from_org: message.from_org,
        subject: message.subject,
        body: message.body,
      }),
      text: {
        format: zodTextFormat(TriageSchema, "triage_result"),
      },
    });

    if (!response.output_parsed) {
      throw new Error("Failed to parse model response");
    }

    return response.output_parsed;
  } catch (error) {
    console.error(`Failed to triage message ${message.id}:`, error);
    throw error;
  }
}
