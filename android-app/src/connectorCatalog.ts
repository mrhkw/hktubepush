export type ConnectorCategory = "AI" | "Google" | "Developer" | "Communication" | "Productivity" | "Storage" | "Content" | "Infrastructure" | "Automation" | "Social" | "Media" | "Work" | "Design" | "Shopping";
export type ConnectorDefinition = { id: string; name: string; category: ConnectorCategory; auth: "OAuth" | "API key" | "MCP" | "Webhook" | "Android UI"; description: string; capabilities: string[]; status: "ready" | "setup_required" };
const c = (id: string, name: string, category: ConnectorCategory, auth: ConnectorDefinition["auth"], description: string, capabilities: string[], status: ConnectorDefinition["status"] = "setup_required"): ConnectorDefinition => ({ id, name, category, auth, description, capabilities, status });
export const CONNECTOR_CATALOG: ConnectorDefinition[] = [
  c("groq", "Groq", "AI", "API key", "Direct provider chat; agent tools need the trusted backend.", ["chat", "planning", "summaries"], "ready"),
  c("openai", "OpenAI", "AI", "API key", "Direct provider chat; agent tools need the trusted backend.", ["coding", "reasoning", "vision"], "ready"),
  c("gemini", "Gemini", "AI", "API key", "Direct provider chat and Google account access use separate credentials.", ["research", "vision", "audio"], "ready"),
  c("google", "Google Workspace", "Google", "OAuth", "One Google OAuth flow covers the Gmail and Drive read-only foundation.", ["Gmail", "Drive", "shared consent"], "ready"),
  c("github", "GitHub", "Developer", "API key", "Browse repositories and make confirmed file commits through the trusted backend.", ["repositories", "files", "confirmed commits"], "ready"),
  c("custom-rest", "Custom REST API", "Automation", "Webhook", "Add a user-owned HTTPS endpoint with a host allowlist and protected credential.", ["REST", "health test", "allowlist"], "ready"),

  ...[
    ["youtube","YouTube","Media"],["gmail","Gmail","Communication"],["chrome","Chrome","Browser"],["whatsapp","WhatsApp","Communication"],["instagram","Instagram","Social"],["drive","Google Drive","Storage"],["maps","Google Maps","Content"],["calendar","Google Calendar","Productivity"],["chatgpt","ChatGPT","AI"],["gemini-app","Gemini App","AI"],["spotify","Spotify","Media"],["slack","Slack","Work"],["settings","Android Settings","Automation"],["tiktok","TikTok","Media"],["facebook","Facebook","Social"],["messenger","Messenger","Communication"],
    ["x","X","Social"],["linkedin","LinkedIn","Work"],["reddit","Reddit","Social"],["pinterest","Pinterest","Design"],
    ["snapchat","Snapchat","Social"],["telegram","Telegram","Communication"],["discord","Discord","Communication"],
    ["outlook","Microsoft Outlook","Productivity"],["onedrive","OneDrive","Storage"],["teams","Microsoft Teams","Work"],
    ["zoom","Zoom","Work"],["notion","Notion","Productivity"],["trello","Trello","Productivity"],
    ["asana","Asana","Productivity"],["todoist","Todoist","Productivity"],["dropbox","Dropbox","Storage"],
    ["onenote","Microsoft OneNote","Productivity"],["gitlab","GitLab","Developer"],["bitbucket","Bitbucket","Developer"],
    ["vercel","Vercel","Developer"],["supabase","Supabase","Developer"],["figma","Figma","Design"],["canva","Canva","Design"],
    ["netflix","Netflix","Media"],["twitch","Twitch","Media"],["prime-video","Prime Video","Media"],
    ["daraz","Daraz","Shopping"],["amazon","Amazon","Shopping"],["microsoft-copilot","Microsoft Copilot","AI"],
    ["perplexity","Perplexity","AI"],["claude","Claude","AI"]
  ].map(([id,name,category]) => c(id,name,category as ConnectorCategory,"Android UI",
    "On-device UI access only. Requires the app installed and Salman Accessibility enabled; no official API/OAuth connection is configured.",
    ["open app","inspect visible screen","approved UI actions"],"setup_required"))
];
export const CONNECTOR_CATEGORIES = ["All", ...Array.from(new Set(CONNECTOR_CATALOG.map(item => item.category)))];
