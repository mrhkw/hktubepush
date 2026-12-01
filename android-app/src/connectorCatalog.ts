export type ConnectorCategory = "AI" | "Google" | "Developer" | "Communication" | "Productivity" | "Storage" | "Content" | "Infrastructure" | "Automation";
export type ConnectorDefinition = { id: string; name: string; category: ConnectorCategory; auth: "OAuth" | "API key" | "MCP" | "Webhook"; description: string; capabilities: string[]; status: "ready" | "setup_required" };
const c = (id: string, name: string, category: ConnectorCategory, auth: ConnectorDefinition["auth"], description: string, capabilities: string[], status: ConnectorDefinition["status"] = "setup_required"): ConnectorDefinition => ({ id, name, category, auth, description, capabilities, status });
export const CONNECTOR_CATALOG: ConnectorDefinition[] = [
  c("groq", "Groq", "AI", "API key", "Direct provider chat; agent tools need the trusted backend.", ["chat", "planning", "summaries"], "ready"),
  c("openai", "OpenAI", "AI", "API key", "Direct provider chat; agent tools need the trusted backend.", ["coding", "reasoning", "vision"], "ready"),
  c("gemini", "Gemini", "AI", "API key", "Direct provider chat and Google account access use separate credentials.", ["research", "vision", "audio"], "ready"),
  c("google", "Google Workspace", "Google", "OAuth", "One Google OAuth flow covers the Gmail and Drive read-only foundation.", ["Gmail", "Drive", "shared consent"], "ready"),
  c("github", "GitHub", "Developer", "API key", "Browse repositories and make confirmed file commits through the trusted backend.", ["repositories", "files", "confirmed commits"], "ready"),
  c("custom-rest", "Custom REST API", "Automation", "Webhook", "Add a user-owned HTTPS endpoint with a host allowlist and protected credential.", ["REST", "health test", "allowlist"], "ready"),
];
export const CONNECTOR_CATEGORIES = ["All", ...Array.from(new Set(CONNECTOR_CATALOG.map(item => item.category)))];
