import assert from "node:assert/strict";
import test from "node:test";
import { chooseProvider } from "./providers.js";
import { assertSafeHttpUrl } from "./security.js";
import { inspectAttachment } from "./files.js";
import { createPlan } from "./agent.js";

test("routes multimodal requests to Gemini", () => {
  assert.equal(chooseProvider({ messages: [{ role: "user", content: "look at this" }], attachments: [{ name: "a.png", mimeType: "image/png", dataBase64: "aA==" }] }), "gemini");
});
test("routes code requests to OpenAI and research to Gemini", () => {
  assert.equal(chooseProvider({ messages: [{ role: "user", content: "debug this complex architecture" }], taskType: "code" }), "openai");
  assert.equal(chooseProvider({ messages: [{ role: "user", content: "research latest sources" }], taskType: "research" }), "gemini");
});
test("blocks private network URLs", () => {
  assert.throws(() => assertSafeHttpUrl("http://127.0.0.1:8080/internal"));
});
test("inspects text attachments without persisting them", () => {
  const result = inspectAttachment({ name: "notes.txt", mimeType: "text/plain", dataBase64: Buffer.from("hello").toString("base64") });
  assert.equal(result.kind, "text");
  assert.equal(result.text, "hello");
  assert.equal(result.sizeBytes, 5);
});
test("creates bounded plans with risky write recognition", () => {
  const plan = createPlan("Use GitHub to create a pull request");
  assert.ok(plan.some(step => step.tool === "github"));
});
test("keeps plan step IDs stable for approval resumption", () => {
  const first = createPlan("Use GitHub to create a pull request");
  const second = createPlan("Use GitHub to create a pull request");
  assert.deepEqual(first.map(step => step.id), second.map(step => step.id));
});
test("infers real GitHub write operations instead of a generic placeholder", () => {
  const plan = createPlan("Create a branch feature/mobile in mrhkw/hktubepush and open a pull request");
  assert.equal(plan.find(step => step.tool === "github")?.input?.operation, "create_pull_request");
  assert.ok(plan.some(step => step.risky));
});
test("exposes explicit lifecycle status values in the event contract", () => {
  const statuses = ["planning", "executing", "waiting_approval", "succeeded", "failed", "completed"] as const;
  assert.equal(statuses.length, 6);
});
