export type OperatingMode = "local_offline" | "assistant" | "autonomous_agent" | "phone_controller" | "developer_workspace" | "super_agent";

export type ModeDefinition = {
  id: OperatingMode;
  title: string;
  summary: string;
  status: "implemented" | "partial" | "needs_permission" | "needs_credential";
  actionLabel: string;
  requirements: string;
};

export const MODE_CATALOG: ModeDefinition[] = [
  { id: "local_offline", title: "Local AI Offline", summary: "Qwen3 runs on-device after the model is downloaded; no backend or API key is required.", status: "partial", actionLabel: "Open offline chat", requirements: "One-time model download; device storage and memory required." },
  { id: "assistant", title: "Level 1 · Assistant", summary: "Online chat, writing, explanations, file inspection, and provider-routed responses.", status: "needs_credential", actionLabel: "Open online chat", requirements: "Reachable backend and configured provider credentials." },
  { id: "autonomous_agent", title: "Level 2 · Autonomous Agent", summary: "Plans multi-step work, runs web/GitHub/connectors, streams progress, and gates risky actions.", status: "needs_credential", actionLabel: "Open agent", requirements: "Backend URL plus provider/GitHub credentials for the requested tools." },
  { id: "phone_controller", title: "Level 3 · Android Controller", summary: "Uses the user-enabled Accessibility service for bounded visible-label actions with per-action approval.", status: "needs_permission", actionLabel: "Open phone controller", requirements: "Android Accessibility permission; screen must be visible and unlocked." },
  { id: "developer_workspace", title: "Level 4 · Developer Workspace", summary: "Browses GitHub repositories, reads and edits files, and commits only after explicit confirmation.", status: "needs_credential", actionLabel: "Open workspace", requirements: "GitHub token and reachable backend." },
  { id: "super_agent", title: "Level 5 · Personal Super Agent", summary: "Combines the online planner, local context, connectors, files, and phone workflows through explicit user routing.", status: "partial", actionLabel: "Open orchestrator", requirements: "Capabilities above must be configured separately; no hidden permissions are granted." },
];

export const modeById = (id: OperatingMode) => MODE_CATALOG.find(mode => mode.id === id) ?? MODE_CATALOG[0];
