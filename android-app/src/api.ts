export type Provider = "openai" | "gemini" | "groq";
export type Attachment = { name: string; mimeType: string; dataBase64: string; sizeBytes: number };
export type Credentials = Partial<Record<Provider, { apiKey: string; model?: string }>>;
export type ChatMessage = { role: "user" | "assistant"; content: string };
export type AgentEvent = { type: string; stepId?: string; data?: any };
export type ManualPlugin = { id: string; name: string; baseUrl: string; auth: "none" | "bearer" | "api_key" | "basic"; secret?: string; headerName?: string; username?: string; password?: string; allowedHosts?: string[]; enabled?: boolean };

export type AgentConfig = {
  baseUrl: string;
  backendSecret?: string;
  credentials: Credentials;
  githubToken?: string;
  webhookAllowlist?: string[];
  manualPlugins?: ManualPlugin[];
};
export type GithubRepository = { id: number; full_name: string; name: string; owner?: { login: string }; default_branch?: string; private?: boolean };
export type GithubTreeEntry = { path: string; type: "blob" | "tree"; size?: number };

const cleanBase = (baseUrl: string) => baseUrl.trim().replace(/\/$/, "");
const requireBaseUrl = (baseUrl: string) => {
  const value = cleanBase(baseUrl);
  if (!value) throw new Error("Backend URL is not configured. Open Settings, enter your HTTPS backend URL, and press Save.");
  let parsed: URL;
  try { parsed = new URL(value); } catch { throw new Error("Backend URL is invalid. Enter a complete HTTPS URL."); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error("Backend URL must use HTTPS and cannot contain embedded credentials, query parameters, or a fragment.");
  return value;
};
const headers = (config: AgentConfig) => ({ "content-type": "application/json", ...(config.backendSecret ? { "x-agent-secret": config.backendSecret } : {}) });
const request = async <T>(config: AgentConfig, path: string, body: unknown): Promise<T> => {
  const baseUrl = requireBaseUrl(config.baseUrl);
  try {
    const response = await fetch(`${baseUrl}${path}`, { method: "POST", headers: headers(config), body: JSON.stringify(body) });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(json.error ?? `Backend request failed (${response.status})`);
    return json as T;
  } catch (error) { if (error instanceof Error && !/Network request failed|Failed to fetch/.test(error.message)) throw error; throw new Error(`Could not reach the backend at ${baseUrl}. Check the URL, HTTPS certificate, and network connection.`); }
};

export const chat = (config: AgentConfig, input: { messages: ChatMessage[]; provider: Provider; systemPrompt?: string; attachments?: Attachment[] }) => request<{ provider: Provider; model: string; text: string }>(config, "/v1/chat", { ...input, credentials: config.credentials, taskType: input.attachments?.length ? "multimodal" : "chat" });

const parseSse = (lineBuffer: string, onEvent: (event: any) => void) => {
  const chunks = lineBuffer.split(/\r?\n\r?\n/);
  const remainder = chunks.pop() ?? "";
  for (const chunk of chunks) {
    const line = chunk.split(/\r?\n/).find(item => item.startsWith("data:"));
    if (!line) continue;
    try { onEvent(JSON.parse(line.slice(5).trim())); } catch { /* ignore malformed partial event */ }
  }
  return remainder;
};

const streamDirectProviderChat = async (config: AgentConfig, input: { messages: ChatMessage[]; provider: Provider; systemPrompt?: string; attachments?: Attachment[] }, onEvent: (event: any) => void) => {
  const credential = config.credentials[input.provider];
  if (!credential?.apiKey) throw new Error(`No ${input.provider.toUpperCase()} API key is saved. Open Settings and save the provider key in Android SecureStore.`);
  const model = credential.model?.trim();
  let endpoint = "";
  let headers: Record<string, string> = { "content-type": "application/json", accept: "text/event-stream" };
  let body: Record<string, unknown>;
  if (input.provider === "gemini") {
    const contents: Array<{ role: "model" | "user"; parts: Array<Record<string, unknown>> }> = input.messages.map(message => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }]
    }));
    if (input.attachments?.length) {
      const lastUser = [...contents].reverse().find(message => message.role === "user");
      if (lastUser) lastUser.parts.push(...input.attachments.map(file => ({ inline_data: { mime_type: file.mimeType, data: file.dataBase64 } })));
    }
    endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || "gemini-2.0-flash")}:streamGenerateContent?alt=sse`;
    headers["x-goog-api-key"] = credential.apiKey;
    body = {
      ...(input.systemPrompt ? { systemInstruction: { parts: [{ text: input.systemPrompt }] } } : {}),
      contents,
      generationConfig: { temperature: 0.2, maxOutputTokens: 4096 }
    };
  } else {
    const messages: Array<Record<string, unknown>> = [
      ...(input.systemPrompt ? [{ role: "system", content: input.systemPrompt }] : []),
      ...input.messages.map(message => ({ role: message.role, content: message.content }))
    ];
    if (input.attachments?.length) {
      const images = input.attachments.filter(file => file.mimeType.startsWith("image/"));
      if (images.length && input.provider === "groq") throw new Error("The selected Groq model may not support image input. Select Gemini or an OpenAI vision-capable model for image analysis.");
      if (images.length) {
        const lastUser = [...messages].reverse().find(message => message.role === "user");
        if (lastUser) lastUser.content = [
          { type: "text", text: String(lastUser.content ?? "") },
          ...images.map(file => ({ type: "image_url", image_url: { url: `data:${file.mimeType};base64,${file.dataBase64}` } }))
        ];
      }
      const unsupported = input.attachments.filter(file => !file.mimeType.startsWith("image/"));
      if (unsupported.length) {
        const lastUser = [...messages].reverse().find(message => message.role === "user");
        if (lastUser) lastUser.content = `${String(lastUser.content ?? "")}\n\nFiles not transmitted by this provider route: ${unsupported.map(file => file.name).join(", ")}`;
      }
    }
    const base = input.provider === "openai" ? "https://api.openai.com/v1" : "https://api.groq.com/openai/v1";
    endpoint = `${base}/chat/completions`;
    headers.authorization = `Bearer ${credential.apiKey}`;
    body = { model: model || (input.provider === "openai" ? "gpt-4o-mini" : "llama-3.3-70b-versatile"), messages, temperature: 0.2, max_tokens: 4096, stream: true };
  }
  let response: Response;
  try {
    response = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify(body) });
  } catch {
    throw new Error(`Could not reach ${input.provider.toUpperCase()}. Check the internet connection and provider availability.`);
  }
  if (!response.ok) throw new Error(`${input.provider.toUpperCase()} request failed (HTTP ${response.status}). Check the saved key, model name, and provider quota.`);
  onEvent({ type: "provider", provider: input.provider, model: model || (input.provider === "gemini" ? "gemini-2.0-flash" : input.provider === "openai" ? "gpt-4o-mini" : "llama-3.3-70b-versatile") });
  const reader = response.body?.getReader();
  if (!reader) {
    const json = await response.json() as any;
    const text = input.provider === "gemini"
      ? json.candidates?.[0]?.content?.parts?.map((part: any) => part.text ?? "").join("") ?? ""
      : json.choices?.[0]?.message?.content ?? "";
    if (text) onEvent({ type: "token", text });
    onEvent({ type: "done" });
    return;
  }
  const decoder = new TextDecoder();
  let buffer = "";
  const consume = (chunk: string) => {
    const blocks = chunk.split(/\r?\n\r?\n/);
    const remainder = blocks.pop() ?? "";
    for (const block of blocks) {
      const dataLine = block.split(/\r?\n/).find(line => line.startsWith("data:"));
      if (!dataLine) continue;
      const raw = dataLine.slice(5).trim();
      if (!raw || raw === "[DONE]") continue;
      try {
        const json = JSON.parse(raw) as any;
        const text = input.provider === "gemini"
          ? json.candidates?.[0]?.content?.parts?.map((part: any) => part.text ?? "").join("") ?? ""
          : json.choices?.[0]?.delta?.content ?? "";
        if (text) onEvent({ type: "token", text });
      } catch {
        onEvent({ type: "error", error: "The provider returned an unreadable streaming event." });
      }
    }
    return remainder;
  };
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer = consume(buffer + decoder.decode(value, { stream: true }));
    }
    if (buffer.trim()) consume(`${buffer}\n\n`);
    onEvent({ type: "done" });
  } finally {
    reader.releaseLock();
  }
};

export const streamChat = async (config: AgentConfig, input: { messages: ChatMessage[]; provider: Provider; systemPrompt?: string; attachments?: Attachment[] }, onEvent: (event: any) => void) => {
  if (!config.baseUrl.trim()) return streamDirectProviderChat(config, input, onEvent);
  const baseUrl = requireBaseUrl(config.baseUrl);
  let response: Response;
  try { response = await fetch(`${baseUrl}/v1/chat/stream`, { method: "POST", headers: headers(config), body: JSON.stringify({ ...input, stream: true, credentials: config.credentials, taskType: input.attachments?.length ? "multimodal" : "chat" }) }); }
  catch { throw new Error(`Could not reach the backend at ${baseUrl}. Check the URL, HTTPS certificate, and network connection.`); }
  if (!response.ok) throw new Error(`Chat request failed (${response.status}): ${(await response.text()).slice(0, 500)}`);
  if (!response.body?.getReader) { onEvent(await response.json()); return; }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer = parseSse(buffer + decoder.decode(value, { stream: true }), onEvent);
  }
  if (buffer.trim()) parseSse(`${buffer}\n\n`, onEvent);
};

export const planAgent = (config: AgentConfig, goal: string, provider: Provider | "auto" = "auto") => request<{ steps: any[]; planner?: string; note?: string }>(config, "/v1/agent/plan", { goal, credentials: config.credentials, provider, manualPlugins: config.manualPlugins });
export const runAgent = async (config: AgentConfig, goal: string, onEvent: (event: AgentEvent) => void, approvalGrants: string[] = [], provider: Provider | "auto" = "auto") => {
  const baseUrl = requireBaseUrl(config.baseUrl);
  let response: Response;
  try { response = await fetch(`${baseUrl}/v1/agent/run`, { method: "POST", headers: headers(config), body: JSON.stringify({ goal, credentials: config.credentials, provider, githubToken: config.githubToken, webhookAllowlist: config.webhookAllowlist, manualPlugins: config.manualPlugins, approvalGrants, taskType: "agent" }) }); }
  catch { throw new Error(`Could not reach the backend at ${baseUrl}. Check the URL, HTTPS certificate, and network connection.`); }
  if (!response.ok) throw new Error(`Agent request failed (${response.status}): ${(await response.text()).slice(0, 500)}`);
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Streaming is not supported by this device");
  const decoder = new TextDecoder(); let buffer = "";
  while (true) { const { done, value } = await reader.read(); if (done) break; buffer = parseSse(buffer + decoder.decode(value, { stream: true }), onEvent); }
  if (buffer.trim()) parseSse(`${buffer}\n\n`, onEvent);
};
export const approveAgentAction = (config: AgentConfig, approvalId: string, approvalToken: string) => request<{ ok: true; approvedActionId: string; approvalGrant: string }>(config, "/v1/agent/approve", { approvalId, approvalToken });
export const inspectFile = (config: AgentConfig, attachment: Attachment) => request<any>(config, "/v1/files/inspect", { attachment });
export const githubRepositories = (config: AgentConfig) => request<GithubRepository[]>(config, "/v1/github/repositories", { githubToken: config.githubToken });
export const githubTree = (config: AgentConfig, input: { owner: string; repo: string; branch: string }) => request<{ tree: GithubTreeEntry[] }>(config, "/v1/github/tree", { ...input, githubToken: config.githubToken });
export const githubFile = (config: AgentConfig, input: { owner: string; repo: string; path: string; branch: string }) => request<{ path: string; sha: string; content: string }>(config, "/v1/github/file", { ...input, githubToken: config.githubToken });
export type GithubCommitInput = { owner: string; repo: string; path: string; branch: string; content: string; message: string };
export const prepareGithubCommit = (config: AgentConfig, input: GithubCommitInput) => request<{ approvalId: string; approvalToken: string; action: string; reason: string; expiresAt: string }>(config, "/v1/github/commit-file/prepare", input);
export const githubCommitFile = (config: AgentConfig, input: GithubCommitInput & { approvalId: string; approvalGrant: string }) => request<any>(config, "/v1/github/commit-file", { ...input, githubToken: config.githubToken });
export const testManualPlugin = (config: AgentConfig, plugin: ManualPlugin) => request<{ ok: boolean; status: number; url: string; body: string }>(config, "/v1/connectors/manual/test", [plugin]);

export const testProviderCredential = async (provider: Provider, apiKey: string): Promise<{ ok: true; modelCount?: number }> => {
  const key = apiKey.trim();
  if (!key) throw new Error(`Enter a ${provider.toUpperCase()} API key first.`);
  let url: string;
  let headers: Record<string, string>;
  if (provider === "gemini") {
    url = "https://generativelanguage.googleapis.com/v1beta/models";
    headers = { "x-goog-api-key": key };
  } else {
    url = provider === "groq" ? "https://api.groq.com/openai/v1/models" : "https://api.openai.com/v1/models";
    headers = { authorization: `Bearer ${key}` };
  }
  let response: Response;
  try { response = await fetch(url, { method: "GET", headers }); }
  catch { throw new Error(`Could not reach ${provider.toUpperCase()}. Check internet access and try again.`); }
  if (!response.ok) {
    const detail = await response.json().catch(() => ({})) as { error?: { message?: string } };
    const message = detail.error?.message?.slice(0, 180);
    if (response.status === 401 || response.status === 403) throw new Error(`${provider.toUpperCase()} rejected this key (HTTP ${response.status}). Check that it is active and copied completely.`);
    if (response.status === 429) throw new Error(`${provider.toUpperCase()} rate limit or quota reached. The key was not changed.`);
    throw new Error(message ? `${provider.toUpperCase()} key test failed: ${message}` : `${provider.toUpperCase()} key test failed (HTTP ${response.status}).`);
  }
  const payload = await response.json().catch(() => ({})) as { data?: unknown[]; models?: unknown[] };
  return { ok: true, modelCount: Array.isArray(payload.data) ? payload.data.length : Array.isArray(payload.models) ? payload.models.length : undefined };
};

export const checkBackendHealth = async (baseUrl: string, backendSecret?: string): Promise<{ ok: true; authenticated?: boolean; service?: string; timestamp?: string }> => {
  const normalized = cleanBase(baseUrl);
  if (!normalized) throw new Error("Enter and save an HTTPS backend URL first.");
  const validated = requireBaseUrl(normalized);
  let response: Response;
  try {
    response = await fetch(`${validated}/test`, { method: "POST", headers: { accept: "application/json", "content-type": "application/json", ...(backendSecret?.trim() ? { "x-agent-secret": backendSecret.trim() } : {}) }, body: "{}" });
  } catch {
    throw new Error("Backend could not be reached. Check the HTTPS URL, deployment status, and internet connection.");
  }
  const payload = await response.json().catch(() => ({})) as { ok?: boolean; authenticated?: boolean; error?: string; service?: string; timestamp?: string };
  if (!response.ok) throw new Error(payload.error ?? `Backend connection test failed with HTTP ${response.status}.`);
  if (payload.ok !== true || payload.authenticated !== true) throw new Error("The server responded, but shared-secret validation did not pass.");
  return { ok: true, authenticated: true, service: payload.service, timestamp: payload.timestamp };
};
