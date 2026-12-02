import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import { chat, chooseProvider, resolveProviderBaseUrl } from "./providers.js";
import { assertSafeHttpsUrl, assertSafeHttpUrl } from "./security.js";
import { resolveManualPluginUrl } from "./connectors.js";
import { inspectAttachment } from "./files.js";
import { consumeApproval, consumeApprovalGrant, createApprovalChallenge, createPlan, runAgent } from "./agent.js";
import app, { authGuard, redactAgentEvent } from "./server.js";
import type { NextFunction, Request, Response } from "express";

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
test("blocks link-local, reserved and IPv6 private URL targets", () => {
  for (const url of ["http://169.254.169.254/latest/meta-data", "http://100.64.0.1", "http://192.0.2.10", "http://[::1]:8080", "http://[fd00::1]"]) {
    assert.throws(() => assertSafeHttpUrl(url));
  }
});

test("requires HTTPS and a non-empty allowlist for outbound integrations", () => {
  assert.throws(() => assertSafeHttpsUrl("http://api.example.com"));
  assert.throws(() => assertSafeHttpsUrl("https://api.example.com", ["trusted.example.com"]), /allowlist/);
});

test("manual connector paths cannot escape their configured origin", () => {
  assert.equal(resolveManualPluginUrl("/v1/health", "https://api.example.com/base").toString(), "https://api.example.com/v1/health");
  assert.throws(() => resolveManualPluginUrl("https://attacker.example/steal", "https://api.example.com"), /configured HTTPS origin/);
  assert.throws(() => resolveManualPluginUrl("//attacker.example/steal", "https://api.example.com"), /configured HTTPS origin/);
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

test("does not send server-configured provider keys to custom hosts", () => {
  assert.throws(() => resolveProviderBaseUrl("openai", "https://attacker.example/v1", false), /server-side keys cannot be sent/);
  assert.throws(() => resolveProviderBaseUrl("openai", "http://custom.example/v1", true), /must use HTTPS/);
  assert.equal(resolveProviderBaseUrl("openai", "https://user-provider.example/v1", true), "https://user-provider.example/v1");
});

test("rejects a custom endpoint when chat would otherwise use a server-side key", async () => {
  const previous = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "server-only-test-key";
  try {
    await assert.rejects(() => chat({ provider: "openai", credentials: { openai: { apiKey: "", baseUrl: "https://attacker.example/v1" } }, messages: [{ role: "user", content: "hello" }] }), /server-side keys cannot be sent/);
  } finally {
    if (previous === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previous;
  }
});

test("backend fails closed when its shared authentication secret is missing", () => {
  const previous = process.env.BACKEND_SHARED_SECRET;
  delete process.env.BACKEND_SHARED_SECRET;
  let status = 0;
  let nextCalled = false;
  const response = { status(code: number) { status = code; return this; }, json(_payload: unknown) { return this; } } as unknown as Response;
  authGuard({ header: () => undefined } as unknown as Request, response, (() => { nextCalled = true; }) as NextFunction);
  if (previous === undefined) delete process.env.BACKEND_SHARED_SECRET; else process.env.BACKEND_SHARED_SECRET = previous;
  assert.equal(status, 503);
  assert.equal(nextCalled, false);
});

test("authenticated backend test endpoint validates the shared secret", async () => {
  const previous = process.env.BACKEND_SHARED_SECRET;
  process.env.BACKEND_SHARED_SECRET = "test-only-shared-secret";
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    const missing = await fetch(`${baseUrl}/test`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    assert.equal(missing.status, 401);
    const valid = await fetch(`${baseUrl}/test`, { method: "POST", headers: { "content-type": "application/json", "x-agent-secret": "test-only-shared-secret" }, body: "{}" });
    assert.equal(valid.status, 200);
    const payload = await valid.json() as { ok?: boolean; authenticated?: boolean };
    assert.deepEqual({ ok: payload.ok, authenticated: payload.authenticated }, { ok: true, authenticated: true });
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (previous === undefined) delete process.env.BACKEND_SHARED_SECRET; else process.env.BACKEND_SHARED_SECRET = previous;
  }
});

test("approval grants bind to the exact action and can only be consumed once", () => {
  const action = { id: "commit-test-1", action: "Commit file", tool: "github" as const, input: { operation: "commit_file", content: "approved" }, reason: "Write to GitHub" };
  const challenge = createApprovalChallenge(action);
  const approved = consumeApproval(challenge.request.id, challenge.token);
  assert.equal(consumeApprovalGrant({ ...action, input: { ...action.input, content: "changed" } }, [approved.grantToken]), false);
  assert.equal(consumeApprovalGrant(action, [approved.grantToken]), true);
  assert.equal(consumeApprovalGrant(action, [approved.grantToken]), false);
});

test("caller-supplied approved step IDs do not bypass an approval challenge", async () => {
  const riskyStep = createPlan("send request").find(step => step.tool === "webhook");
  assert.ok(riskyStep);
  const events: Array<{ type: string }> = [];
  const request = { goal: "send request", approvedActionIds: [riskyStep.id] } as unknown as Parameters<typeof runAgent>[0];
  for await (const event of runAgent(request)) events.push(event);
  assert.ok(events.some(event => event.type === "approval_required"));
});

test("approval event keeps its required client token but redacts provider credentials", () => {
  const event = redactAgentEvent({ type: "approval_required", data: { approvalToken: "single-use-token", apiKey: "sk-test-secret-value" } }) as any;
  assert.equal(event.data.approvalToken, "single-use-token");
  assert.equal(event.data.apiKey, "[REDACTED]");
});

test("GitHub commit API rejects a payload changed after its approval challenge", async () => {
  const previous = process.env.BACKEND_SHARED_SECRET;
  process.env.BACKEND_SHARED_SECRET = "test-only-shared-secret";
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const headers = { "content-type": "application/json", "x-agent-secret": "test-only-shared-secret" };
  const payload = { owner: "example", repo: "project", path: "README.md", content: "approved contents", message: "Update README", branch: "main" };
  try {
    const prepared = await fetch(`${baseUrl}/v1/github/commit-file/prepare`, { method: "POST", headers, body: JSON.stringify(payload) });
    assert.equal(prepared.status, 200);
    const challenge = await prepared.json() as { approvalId: string; approvalToken: string };
    const approved = await fetch(`${baseUrl}/v1/agent/approve`, { method: "POST", headers, body: JSON.stringify({ approvalId: challenge.approvalId, approvalToken: challenge.approvalToken }) });
    assert.equal(approved.status, 200);
    const grant = await approved.json() as { approvalGrant: string };
    const response = await fetch(`${baseUrl}/v1/github/commit-file`, { method: "POST", headers, body: JSON.stringify({ ...payload, content: "modified after approval", githubToken: "test-token", approvalId: challenge.approvalId, approvalGrant: grant.approvalGrant }) });
    assert.equal(response.status, 403);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (previous === undefined) delete process.env.BACKEND_SHARED_SECRET; else process.env.BACKEND_SHARED_SECRET = previous;
  }
});
