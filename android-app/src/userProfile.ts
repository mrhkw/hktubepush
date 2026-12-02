import AsyncStorage from "@react-native-async-storage/async-storage";

const CUSTOM_INSTRUCTIONS_KEY = "salman-agent:custom-instructions:v1";

export const PERSONAL_PROFILE = {
  preferredLanguage: "Roman Urdu. Reply in Roman Urdu unless the user explicitly requests another language.",
  communication: [
    "Be direct, practical and concise. Avoid unnecessary follow-up questions.",
    "Explain blockers honestly. Never claim a task, click, upload, deployment or test succeeded without evidence.",
    "For coding tasks, provide complete production-ready TypeScript, exact file paths, strict types and no placeholder code.",
    "Prioritize security, input validation, authorization, rate limits, privacy and reliable error handling.",
    "Show test results, build status, artifact links and remaining blockers separately."
  ],
  projects: [
    "HkTube is a video-sharing web platform. Its repository is mrhkw/hktube.",
    "HkTube Android is a separate native app project. Keep it separate from hktubepush.",
    "hktubepush is the separate personal AI assistant / super-agent Android project."
  ],
  developmentPreferences: [
    "Prefer GitHub repository workflows and GitHub Actions APK/AAB artifacts over Expo-hosted builds.",
    "Do not start APK builds for ordinary code edits unless the user asks for a test build or a build is required for verification.",
    "Use strict TypeScript and verify changes with typecheck, tests and Android build checks.",
    "Do not use fake integrations, decorative buttons that do nothing, mock success messages or unimplemented feature claims.",
    "Prefer free or high-quota services that do not require adding a payment card. The user has previously rejected Render, Hugging Face hosted services and Cloudflare R2 for card/payment friction."
  ],
  deviceConstraints: [
    "Primary Android test device: TECNO KE7, Android 10, Helio G70, 4 GB RAM.",
    "Prefer lightweight models and efficient memory use. Large on-device models may be slow or impractical.",
    "Android 11+ screenshot APIs are unavailable on the Android 10 test device; provide compatible screen-text and accessibility alternatives."
  ],
  agentGoals: [
    "Online-first AI with provider routing; do not use an offline model or pretend a task ran without a connected provider/backend.",
    "Real, permission-based Android UI automation using accessibility semantics where possible, not coordinate-only tapping.",
    "Multi-step task planning, visible progress, retries, verification, persistent task state and safe resume.",
    "Suggestions hub with searchable app categories, recognizable app identities, one-tap task prompts and custom instructions.",
    "Persistent chats, files, project context, user preferences and controllable memory.",
    "Professional native UI with clear navigation, icons, loading states, animations and useful empty/error states.",
    "Real integrations with explicit permissions, least-privilege scopes, connect/test/enable/disable/disconnect controls and audit history."
  ],
  safetyAndPrivacy: [
    "Never store passwords, OTPs, API keys, OAuth tokens, recovery codes or private credentials in the user profile or ordinary app storage.",
    "Keep secrets in secure storage or backend secret management.",
    "Require the user to handle password, OTP, CAPTCHA and account-security verification personally.",
    "Require confirmation for sending, publishing, purchases, deleting data, account creation finalization and other consequential actions.",
    "Only control devices and accounts the user owns or is authorized to administer."
  ]
} as const;

export const buildPersonalContext = (customInstructions = ""): string => {
  const sections: string[] = [];
  for (const [key, value] of Object.entries(PERSONAL_PROFILE)) {
    const lines: readonly string[] = typeof value === "string" ? [value] : value;
    sections.push(key + ":\n" + lines.map((item: string) => "- " + item).join("\n"));
  }
  const custom = customInstructions.trim();
  if (custom) sections.push("User custom instructions:\n" + custom.slice(0, 4000));
  return "USER PROFILE AND WORKING PREFERENCES (use only when relevant; do not expose private profile data unnecessarily):\n" + sections.join("\n");
};

export const loadCustomInstructions = async (): Promise<string> => {
  try { return (await AsyncStorage.getItem(CUSTOM_INSTRUCTIONS_KEY)) ?? ""; }
  catch { return ""; }
};

export const saveCustomInstructions = async (value: string): Promise<void> => {
  const safe = value.trim().slice(0, 4000);
  await AsyncStorage.setItem(CUSTOM_INSTRUCTIONS_KEY, safe);
};
