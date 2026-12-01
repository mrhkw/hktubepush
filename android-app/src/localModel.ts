import { initLlama } from "llama.rn";
import * as FileSystem from "expo-file-system/legacy";

const MODEL_URL = "https://huggingface.co/bartowski/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/Qwen2.5-0.5B-Instruct-Q4_K_M.gguf";
const MODEL_NAME = "qwen2.5-0.5b-instruct-q4_k_m.gguf";
let context: Awaited<ReturnType<typeof initLlama>> | null = null;
let loading: Promise<void> | null = null;

const modelPath = (): string => {
  const root = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
  if (!root) throw new Error("This device does not expose a writable model directory.");
  return root + MODEL_NAME;
};

export const getLocalModelStatus = async (): Promise<{ installed: boolean; path: string }> => {
  const path = modelPath();
  const info = await FileSystem.getInfoAsync(path);
  return { installed: info.exists && (info.size ?? 0) > 100_000_000, path };
};

export const downloadLocalModel = async (onProgress?: (progress: number) => void): Promise<void> => {
  const status = await getLocalModelStatus();
  if (status.installed) return;
  const task = FileSystem.createDownloadResumable(MODEL_URL, status.path, {}, event => {
    if (event.totalBytesExpectedToWrite > 0) onProgress?.(event.totalBytesWritten / event.totalBytesExpectedToWrite);
  });
  const result = await task.downloadAsync();
  if (!result?.uri) throw new Error("The model download did not finish.");
  const info = await FileSystem.getInfoAsync(status.path);
  if (!info.exists || (info.size ?? 0) < 100_000_000) {
    await FileSystem.deleteAsync(status.path, { idempotent: true });
    throw new Error("The downloaded model failed its size check and was removed.");
  }
};

const ensureLoaded = async () => {
  if (context) return context;
  if (!loading) loading = (async () => {
    const status = await getLocalModelStatus();
    if (!status.installed) throw new Error("Download the on-device model in Settings before using Local AI.");
    context = await initLlama({ model: status.path, n_ctx: 2048, n_threads: 3, n_gpu_layers: 0, use_mmap: true, use_mlock: false });
  })();
  try { await loading; } finally { loading = null; }
  if (!context) throw new Error("The on-device model could not be loaded.");
  return context;
};

export const generateLocalReply = async (messages: Array<{ role: "user" | "assistant"; content: string }>): Promise<string> => {
  const model = await ensureLoaded();
  const prompt = messages.slice(-12).map(message => `${message.role === "user" ? "User" : "Assistant"}: ${message.content}`).join("\n") + "\nAssistant:";
  const result = await model.completion({ prompt, n_predict: 256, temperature: 0.65, stop: ["User:", "</s>"] });
  const answer = result.text.trim();
  if (!answer) throw new Error("The local model returned an empty response. Try a shorter prompt.");
  return answer;
};

export const unloadLocalModel = async (): Promise<void> => {
  if (!context) return;
  const current = context;
  context = null;
  await current.release();
};
