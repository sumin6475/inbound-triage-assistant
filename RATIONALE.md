# Engineering Rationale

## a. Data & taxonomy

I chose five categories after reading the 13 messages: `prospect`, `existing_client`, `business_outreach`, `noise`, and `unclear`.

I grouped vendor sales, recruiting messages, and referral proposals under `business_outreach`. The current MVP does not route these subtypes to different systems or display them differently, so separate categories would not change the application's behavior. I kept `noise` separate from `unclear` because a known newsletter and a message with insufficient context represent different situations.

The prompt defines three priority levels. A concrete deadline, same-day request, existing-client complaint, or qualified prospect can be `high`. A human request without immediate urgency can be `medium`. Optional outreach, automated content, and insufficient context can be `low`. These rules guide the model, but the model still makes the final classification and can produce a result that does not match the rules.

The database stores `category` and `priority` as text in `triage_results` (`server/src/db.ts`, lines 23–31). The allowed values are validated by the Zod schema in `server/src/triage.ts`, lines 9–20. If the taxonomy doubled, I would need to update both the prompt and the Zod enum, but I would not need to change the database column type.

The table can store multiple result rows for the same `message_id`. The list query currently returns only the latest result using `MAX(id)` (`server/src/db.ts`, lines 62–77). The current schema does not store a `prompt_version`, and the UI does not compare previous results.

## b. Reliable structure

The expected result has four fields: `summary`, `category`, `priority`, and `next_action`. Their types and allowed enum values are defined by `TriageSchema` in `server/src/triage.ts`, lines 9–20.

The LLM call uses `responses.parse()` with `zodTextFormat()` (`server/src/triage.ts`, lines 40–53). If the SDK returns no `output_parsed` value, `triageWithLlm()` throws an error.

Each message is handled inside its own `try/catch` in `server/src/index.ts`, lines 38–76. If an LLM call or parsing step fails, the application stores null classification fields and the error message for that item. The loop then continues with the next message, so one failed item does not stop the whole batch.

The pre-filter runs before the LLM. A body is marked `near_empty` when it is empty or contains no letters or numbers. A body is marked `garbled` when it contains a null character or a Unicode replacement character (`server/src/preFilter.ts`, lines 5–22). Filtered items do not call the LLM.

The current implementation does not retry malformed model output. It also does not set a temperature, store a separate status, or record the model and prompt version with each result.

## c. Where the model was wrong

The clearest incorrect result in the stored run is `inb-004`.

The message came from TalentBridge Recruiting and offered a senior job opportunity. The prompt defines recruiting messages as `business_outreach`, but the model returned `prospect / medium`. The suggested action also told the recipient to respond about the job opportunity.

I detected the mismatch by comparing the original message, the stored model result, and the category definition in `prompts/triage.md`. The result matched the required JSON structure, but its category was semantically incorrect. This shows that schema validation can enforce the output shape but cannot guarantee that the classification is correct.

The current application does not automatically correct this result. It stores and displays the model output, so the mistake remains visible for review. I did not create an automated evaluation or a committed gold-label dataset.

## d. Edge cases

`inb-010` has a body containing only a period. The pre-filter returns `near_empty` because the body contains no letters or numbers.

`inb-011` contains null characters, replacement characters, and truncated MIME content. The pre-filter returns `garbled` because it detects the null or replacement characters.

For both messages, the server stores `summary`, `category`, `priority`, and `next_action` as null. It stores `near_empty` or `garbled` in the `error` column (`server/src/index.ts`, lines 40–53). The UI displays the empty-field placeholders and the error value. These two messages do not reach the LLM.

An empty subject alone is not treated as malformed. `inb-005` has an empty subject, but its body contains a clear existing-client complaint and a same-day callback request, so it goes through the normal LLM path. This behavior matches Decision Rule 5 in `prompts/triage.md`.

`inb-008` also goes through the normal path because its newsletter content is readable. The stored result is `noise / low`.

The current pre-filter is limited to the patterns in the provided dataset. It does not detect every type of encoding problem, truncated email, or low-quality message.

## e. Scale & risk

The current endpoint processes messages sequentially with a `for` loop and waits for each LLM call before starting the next one (`server/src/index.ts`, lines 38–64). At 10,000 messages per day, this would create a throughput and latency bottleneck.

The application also uses a single SQLite file. This is enough for a local 13-message MVP, but concurrent workers would create write-contention and operational limitations. A larger system would need a queue, bounded worker concurrency, retry handling, and a database designed for concurrent access.

The current pre-filter removes only the two malformed examples. All other readable messages are sent to the LLM, so higher volume would also increase API cost and processing time.

The biggest product risk is a silent semantic misclassification. The `inb-004` result demonstrates that a response can pass the Zod schema while still having the wrong category. A time-sensitive existing-client message classified too low would have more serious consequences.

The current tool only stores and displays suggestions. It does not automatically reply, archive messages, or route work to an external system, which limits the impact of a wrong result. For a production version, I would require human review before consequential actions and store the model and prompt version with each result. Those controls are not implemented in this MVP.

The server currently sends the sender name, organization, subject, channel, and body to OpenAI. It does not mask personal information. A real advisory-firm deployment would require a separate review of data retention, access, and masking requirements.
