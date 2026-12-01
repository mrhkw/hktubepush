import * as FileSystem from "expo-file-system/legacy";
import { initLlama, type LlamaContext } from "llama.rn";

const MODEL_FILE = "Qwen3-0.6B-Q8_0.gguf";
const MODEL_BYTES = 639_446_688;
const MODEL_URL = `https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/main/${MODEL_FILE}`;
const MODEL_DIR = `${FileSystem.documentDirectory ?? ""}models/`;
let context: LlamaContext | undefined;
let activeDownload: FileSystem.DownloadResumable | undefined;

export type DownloadProgress = { written: number; total: number; fraction: number };
export const localModelPath = () => `${MODEL_DIR}${MODEL_FILE}`;
export const isLocalModelDownloaded = async () => {
  try { const info = await FileSystem.getInfoAsync(localModelPath()); return info.exists && (info.size ?? 0) === MODEL_BYTES; }
  catch { return false; }
};

export const downloadLocalModel = async (onProgress: (progress: DownloadProgress) => void) => {
  if (!FileSystem.documentDirectory) throw new Error("Private app storage is unavailable");
  await FileSystem.makeDirectoryAsync(MODEL_DIR, { intermediates: true });
  const existing = await FileSystem.getInfoAsync(localModelPath());
  if (existing.exists && existing.size === MODEL_BYTES) return localModelPath();
  if (existing.exists) await FileSystem.deleteAsync(localModelPath(), { idempotent: true });
  const task = FileSystem.createDownloadResumable(MODEL_URL, localModelPath(), {}, data => {
    const total = data.totalBytesExpectedToWrite > 0 ? data.totalBytesExpectedToWrite : MODEL_BYTES;
    onProgress({ written: data.totalBytesWritten, total, fraction: Math.max(0, Math.min(1, data.totalBytesWritten / total)) });
  });
  activeDownload = task;
  const result = await task.downloadAsync();
  activeDownload = undefined;
  if (!result) throw new Error("Model download did not complete");
  const finalInfo = await FileSystem.getInfoAsync(localModelPath());
  if (!finalInfo.exists || finalInfo.size !== MODEL_BYTES) {
    await FileSystem.deleteAsync(localModelPath(), { idempotent: true });
    throw new Error("Downloaded model size did not match the official model artifact; download removed");
  }
  return localModelPath();
};
export const pauseLocalModelDownload = async () => { if (activeDownload) await activeDownload.pauseAsync(); };
export const resumeLocalModelDownload = async () => { if (activeDownload) await activeDownload.resumeAsync(); };
export const cancelLocalModelDownload = async () => { if (activeDownload) { await activeDownload.cancelAsync(); activeDownload = undefined; } };
export const deleteLocalModel = async () => { await releaseLocalModel(); await FileSystem.deleteAsync(localModelPath(), { idempotent: true }); };

export const loadLocalModel = async () => {
  if (context) return context;
  if (!(await isLocalModelDownloaded())) throw new Error("Download the offline model first");
  context = await initLlama({
    model: localModelPath(),
    n_ctx: 1024,
    n_batch: 128,
    n_threads: 2,
    n_gpu_layers: 0,
    use_mlock: false,
  });
  return context;
};

export const runLocalChat = async (messages: Array<{ role: "user" | "assistant"; content: string }>) => {
  const model = await loadLocalModel();
  const recent = messages.slice(-6);
  const boundedMessages = recent.map((message, index) => ({
    role: message.role,
    content: message.content.slice(0, recent.length === 1 ? 3000 : index === recent.length - 1 ? 1200 : 250),
  }));
  const result = await model.completion({
    messages: boundedMessages,
    n_predict: 160,
    temperature: 0.65,
    top_p: 0.8,
    top_k: 20,
    chat_template_kwargs: { enable_thinking: false },
    stop: ["</s>", "<|end|>", "<|eot_id|>", "<|end_of_turn|>"],
  });
  return result.text.trim();
};

export const releaseLocalModel = async () => {
  if (!context) return;
  await context.release();
  context = undefined;
};

export const localModelArtifact = { name: "Qwen3 0.6B Q8_0", bytes: MODEL_BYTES, source: MODEL_URL };
