import AsyncStorage from "@react-native-async-storage/async-storage";

export type QueueStatus = "queued" | "running" | "completed" | "failed" | "cancelled";
export type QueuedTask = { id: string; kind: "chat" | "agent"; payload: Record<string, unknown>; status: QueueStatus; attempts: number; createdAt: string; updatedAt: string; error?: string };
const KEY = "hktube-agent:offline-task-queue";
const MAX_ATTEMPTS = 3;
const read = async (): Promise<QueuedTask[]> => { try { const raw = await AsyncStorage.getItem(KEY); return raw ? JSON.parse(raw) as QueuedTask[] : []; } catch { return []; } };
const write = async (tasks: QueuedTask[]) => AsyncStorage.setItem(KEY, JSON.stringify(tasks.slice(-100)));
export const loadQueue = read;
export const enqueueTask = async (kind: QueuedTask["kind"], payload: Record<string, unknown>) => {
  const now = new Date().toISOString();
  const task: QueuedTask = { id: `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, kind, payload, status: "queued", attempts: 0, createdAt: now, updatedAt: now };
  const next = [...await read(), task]; await write(next); return task;
};
export const updateQueueTask = async (id: string, patch: Partial<Pick<QueuedTask, "status" | "error">>) => { const next = (await read()).map(task => task.id === id ? { ...task, ...patch, updatedAt: new Date().toISOString() } : task); await write(next); return next; };
export const cancelQueueTask = async (id: string) => updateQueueTask(id, { status: "cancelled" });
export const retryQueueTask = async (id: string) => { const tasks = await read(); const task = tasks.find(item => item.id === id); if (!task) throw new Error("Queued task was not found"); if (task.attempts >= MAX_ATTEMPTS) throw new Error("Retry limit reached for this task"); return updateQueueTask(id, { status: "queued", error: undefined }); };
export const maxQueueAttempts = MAX_ATTEMPTS;
