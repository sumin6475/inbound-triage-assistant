export type PreFilterVerdict =
  | { pass: true }
  | { pass: false; reason: "near_empty" | "garbled" };

function isNearEmpty(body: string): boolean {
  const text = body.trim();
  if (text === "") return true;
  return !/\p{L}|\p{N}/u.test(text);
}

function isGarbled(body: string): boolean {
  return body.includes("\u0000") || body.includes("\uFFFD");
}

export function preFilter(message: { body: string }): PreFilterVerdict {
  if (isNearEmpty(message.body ?? "")) {
    return { pass: false, reason: "near_empty" };
  }
  if (isGarbled(message.body ?? "")) {
    return { pass: false, reason: "garbled" };
  }
  return { pass: true };
}
