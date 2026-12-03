import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import type { Credentials, ManualPlugin } from "./api";

export type Chat = { id: string; title: string; messages: Array<{ id: string; role: "user" | "assistant"; content: string; bookmarked?: boolean }>; pinned: boolean; createdAt: string; updatedAt: string };
export type AiMode = "level_1_assistant" | "level_2_agent";
export type Preferences = { backendUrl: string; googleClientId: string; provider: "openai" | "gemini" | "groq"; persona: string; mode: AiMode; webhookAllowlist: string[]; models: { openai: string; gemini: string; groq: string } };
const PREFS = "hktube-agent:preferences";
const CHATS = "hktube-agent:chats";
const PLUGINS = "hktube-agent:manual-plugins";
const SECRET_PREFIX = "hktube-agent:secret:";
const LEGACY_FALLBACK_SECRETS = `${SECRET_PREFIX}fallback`;
const SECRET_KEYS: Record<keyof SecretState, string> = { openai: "OPENAI_API_KEY", gemini: "GEMINI_API_KEY", groq: "GROQ_API_KEY", github: "GITHUB_TOKEN", backendSecret: "BACKEND_SHARED_SECRET" };

export const defaultPreferences: Preferences = { backendUrl: "", googleClientId: "", provider: "groq", persona: "General Assistant", mode: "level_1_assistant", webhookAllowlist: [], models: { openai: "gpt-4o-mini", gemini: "gemini-2.0-flash", groq: "openai/gpt-oss-120b" } };
const VALID_MODES: AiMode[] = ["level_1_assistant", "level_2_agent"];
const mergePreferences = (value: Partial<Preferences>): Preferences => ({ ...defaultPreferences, ...value, mode: value.mode && VALID_MODES.includes(value.mode) ? value.mode : defaultPreferences.mode, models: { ...defaultPreferences.models, ...(value.models ?? {}), groq: value.models?.groq === "llama-3.3-70b-versatile" ? "openai/gpt-oss-120b" : (value.models?.groq ?? defaultPreferences.models.groq) }, webhookAllowlist: Array.isArray(value.webhookAllowlist) ? value.webhookAllowlist : defaultPreferences.webhookAllowlist });
export const loadPreferences = async (): Promise<Preferences> => { try { const value = await AsyncStorage.getItem(PREFS); return value ? mergePreferences(JSON.parse(value)) : defaultPreferences; } catch { return defaultPreferences; } };
export const savePreferences = async (value: Preferences) => { await AsyncStorage.setItem(PREFS, JSON.stringify(mergePreferences(value))); };
export const loadChats = async (): Promise<Chat[]> => {
  try {
    const value = await AsyncStorage.getItem(CHATS);
    if (!value) return [];
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed as Chat[] : [];
  } catch { return []; }
};
let chatWriteQueue: Promise<void> = Promise.resolve();
export const saveChats = (value: Chat[]): Promise<void> => {
  const snapshot = JSON.stringify(value.slice(0, 100));
  chatWriteQueue = chatWriteQueue.catch(() => undefined).then(() => AsyncStorage.setItem(CHATS, snapshot));
  return chatWriteQueue;
};
export const loadManualPlugins = async (): Promise<ManualPlugin[]> => {
  try { const value = await AsyncStorage.getItem(PLUGINS); return value ? JSON.parse(value) : []; } catch { return []; }
};

let legacyMigration: Promise<void> | undefined;
const checkSecureStore = async (): Promise<boolean> => {
  // Re-check every time. Android may report SecureStore unavailable before a
  // screen lock is configured; caching that false value prevents later saves.
  try { return await SecureStore.isAvailableAsync(); }
  catch { return false; }
};
const migrateLegacyFallback = () => {
  if (!legacyMigration) legacyMigration = (async () => {
    let raw: string | null;
    try { raw = await AsyncStorage.getItem(LEGACY_FALLBACK_SECRETS); }
    catch { throw new Error("Could not inspect legacy credential storage. Credentials were not loaded."); }
    if (!raw) return;
    let parsed: unknown;
    try { parsed = JSON.parse(raw); }
    catch { await AsyncStorage.removeItem(LEGACY_FALLBACK_SECRETS); throw new Error("Legacy credential data was invalid and has been removed. Re-enter credentials in Settings."); }
    const entries = parsed && typeof parsed === "object" ? Object.entries(parsed as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === "string" && Boolean(entry[1])) : [];
    let failure: unknown;
    if (await checkSecureStore()) {
      try { for (const [key, value] of entries) await SecureStore.setItemAsync(key, value); }
      catch (error) { failure = error; }
    } else failure = new Error("SecureStore is unavailable");
    // Never leave the old plaintext copy on disk, even when secure migration fails.
    await AsyncStorage.removeItem(LEGACY_FALLBACK_SECRETS);
    if (failure) throw new Error("Previously saved credentials could not be securely migrated and the plaintext copy was removed. Re-enter them after secure storage is available.");
  })().catch(error => { legacyMigration = undefined; throw error; });
  return legacyMigration;
};
const secureStorageError = () => new Error("Android secure credential storage is unavailable. Configure a device screen lock, restart the app, and try again. Credentials were not saved in plaintext.");
const readProtected = async (key: string): Promise<string | null> => {
  await migrateLegacyFallback();
  if (!(await checkSecureStore())) throw secureStorageError();
  try { return await SecureStore.getItemAsync(key); }
  catch (error) { throw new Error("Android SecureStore could not read a protected credential: " + (error instanceof Error ? error.message : "unknown keystore error") + ". Credentials were not moved to ordinary storage."); }
};
const writeProtectedBatch = async (values: Record<string, string | null>) => {
  if (Object.keys(values).length === 0) return;
  await migrateLegacyFallback();
  if (!(await checkSecureStore())) throw secureStorageError();
  try {
    for (const [key, value] of Object.entries(values)) {
      try {
        if (value) {
          await SecureStore.setItemAsync(key, value);
          const stored = await SecureStore.getItemAsync(key);
          if (stored !== value) throw new Error("SecureStore read-back verification did not match the saved value.");
        } else {
          await SecureStore.deleteItemAsync(key);
          const remaining = await SecureStore.getItemAsync(key);
          if (remaining !== null) throw new Error("SecureStore did not confirm credential deletion.");
        }
      } catch (error) {
        const label = key.replace(SECRET_PREFIX, "").replace(/_/g, " ");
        throw new Error("SecureStore could not save " + label + ": " + (error instanceof Error ? error.message : "Android Keystore rejected the write") + ". Nothing was copied to ordinary app storage.");
      }
    }
  } catch (error) {
    throw error instanceof Error ? error : new Error("Android secure credential storage failed. No plaintext fallback was used.");
  }
};

export const testSecureStorage = async (): Promise<void> => {
  await migrateLegacyFallback();
  if (!(await checkSecureStore())) throw secureStorageError();
  const key = SECRET_PREFIX + "diagnostic:" + Date.now();
  const value = "secure-test-" + Math.random().toString(36).slice(2);
  try {
    await SecureStore.setItemAsync(key, value);
    const stored = await SecureStore.getItemAsync(key);
    if (stored !== value) throw new Error("SecureStore returned a different value during read-back verification.");
  } catch (error) {
    throw new Error("Android secure storage self-test failed: " + (error instanceof Error ? error.message : "Keystore test failed") + ". Check Android lock-screen security and device Keystore.");
  } finally {
    try { await SecureStore.deleteItemAsync(key); } catch { /* Diagnostic key contains no secret. */ }
  }
};

export const saveManualPlugins = async (plugins: ManualPlugin[]) => {
  const safe = plugins.map(plugin => ({ ...plugin, secret: undefined, password: undefined }));
  const previous = await loadManualPlugins();
  const currentIds = new Set(plugins.map(plugin => plugin.id));
  const protectedValues: Record<string, string | null> = {};
  for (const plugin of plugins) {
    if (plugin.secret !== undefined) protectedValues[`${SECRET_PREFIX}PLUGIN_${plugin.id}_SECRET`] = plugin.secret || null;
    if (plugin.password !== undefined) protectedValues[`${SECRET_PREFIX}PLUGIN_${plugin.id}_PASSWORD`] = plugin.password || null;
  }
  for (const plugin of previous) if (!currentIds.has(plugin.id)) {
    protectedValues[`${SECRET_PREFIX}PLUGIN_${plugin.id}_SECRET`] = null;
    protectedValues[`${SECRET_PREFIX}PLUGIN_${plugin.id}_PASSWORD`] = null;
  }
  await writeProtectedBatch(protectedValues);
  await AsyncStorage.setItem(PLUGINS, JSON.stringify(safe));
};
export const hydrateManualPlugins = async (plugins: ManualPlugin[]) => Promise.all(plugins.map(async plugin => ({ ...plugin, secret: (await readProtected(`${SECRET_PREFIX}PLUGIN_${plugin.id}_SECRET`)) || undefined, password: (await readProtected(`${SECRET_PREFIX}PLUGIN_${plugin.id}_PASSWORD`)) || undefined })));
export const loadSecrets = async (): Promise<Partial<SecretState>> => {
  const keys: Array<keyof SecretState> = ["openai", "gemini", "groq", "github", "backendSecret"];
  const values = await Promise.all(keys.map(async key => {
    const canonical = `${SECRET_PREFIX}${SECRET_KEYS[key]}`;
    const current = await readProtected(canonical);
    if (current) return [key, current] as const;
    const legacy = await readProtected(`${SECRET_PREFIX}${key}`);
    if (legacy) await writeProtectedBatch({ [canonical]: legacy });
    return [key, legacy ?? ""] as const;
  }));
  return Object.fromEntries(values) as Partial<SecretState>;
};
export const saveSingleSecret = async (key: keyof SecretState, value: string): Promise<void> => {
  const storageKey = SECRET_PREFIX + SECRET_KEYS[key];
  await writeProtectedBatch({ [storageKey]: value.trim() || null });
};

export type SaveSecretsResult = { storage: "secure" };
export const saveSecrets = async (secrets: SecretState): Promise<SaveSecretsResult> => {
  const keys: Array<keyof SecretState> = ["openai", "gemini", "groq", "github", "backendSecret"];
  const values: Record<string, string | null> = {};
  for (const key of keys) values[`${SECRET_PREFIX}${SECRET_KEYS[key]}`] = secrets[key].trim() || null;
  await writeProtectedBatch(values);
  return { storage: "secure" };
};
export type SecretState = { openai: string; gemini: string; groq: string; github: string; backendSecret: string };
export const emptySecrets: SecretState = { openai: "", gemini: "", groq: "", github: "", backendSecret: "" };
export const credentialsFromSecrets = (secrets: SecretState, models = defaultPreferences.models): Credentials => ({ openai: secrets.openai ? { apiKey: secrets.openai, model: models.openai } : undefined, gemini: secrets.gemini ? { apiKey: secrets.gemini, model: models.gemini } : undefined, groq: secrets.groq ? { apiKey: secrets.groq, model: models.groq } : undefined });
