import { createHash } from "node:crypto";
import { config } from "./config.js";
import { githubTool, manualPluginTool, mcpTool, webFetch, webSearch, webhookTool } from "./connectors.js";
import { chat } from "./providers.js";
import { makeApprovalToken } from "./security.js";
import type { AgentEvent, AgentRequest, ApprovalRequest, PlanStep, ToolName } from "./types.js";

const approvals = new Map<string, { request: ApprovalRequest; token: string; expiresAt: number; consumed: boolean }>();
const approvalGrants = new Map<string, { fingerprint: string; expiresAt: number; consumed: boolean }>();
const writeOperations = new Set(["commit_file", "create_branch", "create_pull_request"]);

const inputString = (value: unknown) => typeof value === "string" ? value : "";
const stepId = (goal: string, index: number) => createHash("sha256").update(`${goal.trim().toLowerCase()}::${index}`).digest("hex").slice(0, 24);
const connectorWords = /plugin|custom api|rest api|external api|manual connector|google|gmail|drive|docs|sheets|calendar|youtube|github|gitlab|bitbucket|vercel|supabase|slack|discord|outlook|teams|notion|linear|jira|trello|dropbox|onedrive|figma|stripe|shopify|airtable|zapier|mcp/;
const matchingPlugin = (goal: string, plugins: AgentRequest["manualPlugins"] = []) => {
  const lower = goal.toLowerCase();
  return plugins.find(plugin => lower.includes(plugin.name.toLowerCase()) || lower.includes(plugin.id.toLowerCase())) ?? (plugins.length === 1 ? plugins[0] : undefined);
};
const inferSteps = (goal: string, manualPlugins: AgentRequest["manualPlugins"] = []): PlanStep[] => {
  let index = 0;
  const nextId = () => stepId(goal, index++);
  const lower = goal.toLowerCase();
  const steps: PlanStep[] = [{ id: nextId(), title: "Understand the request", description: "Validate the goal and identify the required information.", risky: false }];
  if (/search|research|latest|compare/.test(lower)) steps.push({ id: nextId(), title: "Research the request", description: "Search trusted web results and fetch relevant source material.", tool: "web_search", input: { query: goal }, risky: false });
  if (/fetch|read url|open https?:/.test(lower)) steps.push({ id: nextId(), title: "Read the requested page", description: "Fetch the requested public page with SSRF protections.", tool: "web_fetch", input: { url: goal.match(/https?:\/\/[^\s]+/)?.[0] ?? "" }, risky: false });
  if (/github|repository|repo|pull request|commit|branch|file/.test(lower)) steps.push({ id: nextId(), title: "Inspect GitHub context", description: "Use the GitHub connector to inspect the requested repository or file.", tool: "github", input: { operation: "list_repositories" }, risky: false });
  if (/webhook|send request|call api/.test(lower)) steps.push({ id: nextId(), title: "Call the external connector", description: "Send the requested outbound request only after explicit approval.", tool: "webhook", input: {}, risky: true });
  if (connectorWords.test(lower) && !/github|repository|repo|pull request|commit|branch|file/.test(lower)) {
    const plugin = matchingPlugin(goal, manualPlugins);
    steps.push({
      id: nextId(),
      title: plugin ? `Use ${plugin.name}` : "Connect the requested app",
      description: plugin ? "Call the enabled connector using its securely stored credentials." : "This app is not connected yet. Connect it in Connectors, save its credential, then retry this task.",
      tool: "manual_plugin",
      input: plugin ? { pluginId: plugin.id } : { pluginId: "__missing_connector__" },
      risky: true,
    });
  }
  steps.push({ id: nextId(), title: "Prepare the answer", description: "Summarize verified results and remaining actions.", risky: false });
  return steps.slice(0, config.maxAgentSteps);
};

export const createPlan = (goal: string, manualPlugins: AgentRequest["manualPlugins"] = []) => inferSteps(goal, manualPlugins);

const allowedTools = new Set<ToolName>(["web_search", "web_fetch", "github", "webhook", "mcp", "manual_plugin"]);
const allowedGithubOperations = new Set(["list_repositories", "read_file", "create_branch", "commit_file", "create_pull_request"]);
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

const parsePlannerJson = (text: string): unknown => {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first < 0 || last <= first) throw new Error("Planner returned no JSON object.");
  return JSON.parse(trimmed.slice(first, last + 1)) as unknown;
};

export const createSmartPlan = async (goal: string, request: Pick<AgentRequest, "credentials" | "provider" | "manualPlugins" | "maxSteps">) => {
  const fallback = createPlan(goal, request.manualPlugins);
  try {
    const connectedPlugins = (request.manualPlugins ?? []).filter(plugin => plugin.enabled !== false).map(plugin => ({ id: plugin.id, name: plugin.name }));
    const planned = await chat({
      credentials: request.credentials,
      provider: request.provider,
      taskType: "agent",
      systemPrompt: "You are a task planner for a permissioned Android personal assistant. Return ONLY valid JSON with shape {\"steps\":[{\"title\":string,\"description\":string,\"tool\":\"web_search\"|\"web_fetch\"|\"github\"|\"webhook\"|\"mcp\"|\"manual_plugin\"|null,\"input\":object}]}. Use only tools from that list. Break the goal into the smallest useful steps, never claim execution, never invent connected apps, and use manual_plugin only with a listed connected plugin ID. For GitHub use only list_repositories, read_file, create_branch, commit_file, create_pull_request. Prefer read-only actions. Do not plan sending, publishing, deleting, purchases or external writes without a separate approval step.",
      messages: [{ role: "user", content: `Goal: ${goal}\nConnected manual plugins: ${JSON.stringify(connectedPlugins)}\nAvailable tools: web_search(query), web_fetch(url), github(operation, owner, repo, path, branch, content, message), webhook(url, method, body), mcp(url, method, params), manual_plugin(pluginId, path, method, body). Return 1 to ${Math.min(config.maxAgentSteps, request.maxSteps ?? config.maxAgentSteps)} steps.` }],
      maxTokens: 1800,
      temperature: 0.1
    });
    const parsed = parsePlannerJson(planned.text);
    if (!isRecord(parsed) || !Array.isArray(parsed.steps)) throw new Error("Planner response did not contain a steps array.");
    const steps: PlanStep[] = [];
    for (const raw of parsed.steps.slice(0, Math.min(config.maxAgentSteps, request.maxSteps ?? config.maxAgentSteps))) {
      if (!isRecord(raw) || typeof raw.title !== "string" || typeof raw.description !== "string") continue;
      const tool = typeof raw.tool === "string" && allowedTools.has(raw.tool as ToolName) ? raw.tool as ToolName : undefined;
      const input = isRecord(raw.input) ? raw.input : {};
      if (tool === "github" && typeof input.operation === "string" && !allowedGithubOperations.has(input.operation)) continue;
      if (tool === "manual_plugin") {
        const pluginId = inputString(input.pluginId);
        if (!(request.manualPlugins ?? []).some(plugin => plugin.id === pluginId && plugin.enabled !== false)) continue;
      }
      const risky = tool === "webhook" || tool === "mcp" || tool === "manual_plugin" || (tool === "github" && writeOperations.has(inputString(input.operation)));
      steps.push({
        id: stepId(goal, steps.length),
        title: raw.title.slice(0, 120),
        description: raw.description.slice(0, 500),
        ...(tool ? { tool } : {}),
        input: JSON.parse(JSON.stringify(input)) as Record<string, unknown>,
        risky
      });
    }
    if (!steps.length) throw new Error("Planner returned no valid executable steps.");
    return { steps, planner: "model", note: `Planned with ${planned.provider} / ${planned.model}.` };
  } catch (error) {
    return { steps: fallback, planner: "rule-based fallback", note: error instanceof Error ? error.message : "Model planner unavailable." };
  }
};

const stepRequiresApproval = (step: PlanStep) => step.risky || (step.tool === "github" && writeOperations.has(inputString(step.input?.operation)));

const executeTool = async (step: PlanStep, request: AgentRequest) => {
  if (!step.tool) return { note: step.description };
  if (step.tool === "web_search") return webSearch(step.input ?? { query: request.goal });
  if (step.tool === "web_fetch") return webFetch(step.input ?? {});
  if (step.tool === "github") {
    if (!request.githubToken) throw new Error("GitHub token is required for GitHub connector actions");
    return githubTool(step.input ?? {}, request.githubToken);
  }
  if (step.tool === "webhook") return webhookTool(step.input ?? {}, request.webhookAllowlist ?? []);
  if (step.tool === "mcp") return mcpTool(step.input ?? {}, request.webhookAllowlist ?? []);
  if (step.tool === "manual_plugin") return manualPluginTool(step.input ?? {}, request.manualPlugins ?? []);
  throw new Error(`Unsupported tool ${step.tool}`);
};

const approvalFingerprint = (request: Pick<ApprovalRequest, "id" | "action" | "tool" | "input" | "reason">) => createHash("sha256").update(JSON.stringify({ id: request.id, action: request.action, tool: request.tool, input: request.input, reason: request.reason })).digest("hex");

export const createApprovalChallenge = (action: Omit<ApprovalRequest, "expiresAt">) => {
  const request: ApprovalRequest = { ...action, expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() };
  const token = makeApprovalToken();
  approvals.set(request.id, { request, token, expiresAt: Date.now() + 10 * 60_000, consumed: false });
  return { request, token };
};

const approvalFor = (step: PlanStep) => createApprovalChallenge({ id: step.id, action: step.title, tool: step.tool ?? "webhook", input: step.input ?? {}, reason: step.description });

export async function* runAgent(request: AgentRequest): AsyncGenerator<AgentEvent> {
  const planning = await createSmartPlan(request.goal, request);
  const steps = planning.steps;
  yield { type: "plan", data: { steps, planner: planning.planner, note: planning.note } };
  const grants = request.approvalGrants ?? [];
  const observations: unknown[] = [];
  for (const step of steps) {
    yield { type: "step_started", stepId: step.id, data: { title: step.title, description: step.description } };
    if (stepRequiresApproval(step) && !consumeApprovalGrant({ id: step.id, action: step.title, tool: step.tool ?? "webhook", input: step.input ?? {}, reason: step.description }, grants)) {
      const approval = approvalFor(step);
      yield { type: "approval_required", stepId: step.id, data: { ...approval.request, approvalToken: approval.token } };
      return;
    }
    try {
      const result = await executeTool(step, request);
      observations.push({ step: step.title, result });
      yield { type: "step_completed", stepId: step.id, data: result };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Tool execution failed";
      yield { type: "error", stepId: step.id, data: message };
      return;
    }
  }
  try {
    const summary = await chat({ credentials: request.credentials, provider: request.provider, taskType: "agent", systemPrompt: "You are a careful agent summarizer. Summarize only the supplied observations; clearly label unknowns and never claim an action succeeded without evidence.", messages: [{ role: "user", content: `Goal: ${request.goal}\nObservations:\n${JSON.stringify(observations).slice(0, 50_000)}` }] });
    yield { type: "message", data: summary.text };
  } catch (error) {
    yield { type: "message", data: `Completed available steps. Summary provider unavailable: ${error instanceof Error ? error.message : "unknown error"}` };
  }
  yield { type: "done", data: { completedSteps: observations.length } };
}

export const consumeApproval = (approvalId: string, token: string) => {
  const value = approvals.get(approvalId);
  if (!value || value.consumed || Date.now() > value.expiresAt || value.token !== token) throw new Error("Approval is missing, expired, invalid, or already used");
  value.consumed = true;
  const grantToken = makeApprovalToken();
  approvalGrants.set(grantToken, { fingerprint: approvalFingerprint(value.request), expiresAt: Date.now() + 10 * 60_000, consumed: false });
  return { request: value.request, grantToken };
};

export const consumeApprovalGrant = (action: Pick<ApprovalRequest, "id" | "action" | "tool" | "input" | "reason">, grantTokens: string[] = []) => {
  const fingerprint = approvalFingerprint(action);
  for (const token of grantTokens) {
    const grant = approvalGrants.get(token);
    if (!grant || grant.consumed || Date.now() > grant.expiresAt || grant.fingerprint !== fingerprint) continue;
    grant.consumed = true;
    return true;
  }
  return false;
};
