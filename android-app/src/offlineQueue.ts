import AsyncStorage from "@react-native-async-storage/async-storage";

export type OfflineTaskStatus = "queued_online" | "needs_local_model" | "running" | "completed" | "failed" | "cancelled";

export type OfflineTask = {
  id: string;
  goal: string;
  status: OfflineTaskStatus;
  reason: string;
  attempts: number;
  createdAt: string;
  updatedAt: string;
};

const STORAGE_KEY = "salman-agent:offline-task-queue:v1";
const MAX_TASKS = 500;

const makeId = (): string => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const isNetworkRequired = (goal: string): boolean => {
  const normalized = goal.toLowerCase();
  return /\b(search (the )?web|search online|latest|current price|domain price|check domain|open website|browse|gmail|email|youtube|tiktok|github|repository|commit|push|pull request|download|upload|send message|post video|publish|weather|news)\b/.test(normalized)
    || /https?:\/\//.test(normalized);
};

const normalizeTasks = (value: unknown): OfflineTask[] => {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is OfflineTask => {
    if (!item || typeof item !== "object") return false;
    const task = item as Partial<OfflineTask>;
    return typeof task.id === "string"
      && typeof task.goal === "string"
      && (["queued_online", "needs_local_model", "running", "completed", "failed", "cancelled"] as OfflineTaskStatus[]).includes(task.status as OfflineTaskStatus)
      && typeof task.reason === "string"
      && typeof task.createdAt === "string"
      && typeof task.updatedAt === "string";
  }).slice(0, MAX_TASKS);
};

export const loadOfflineTasks = async (): Promise<OfflineTask[]> => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? normalizeTasks(JSON.parse(raw) as unknown) : [];
  } catch {
    return [];
  }
};

const persistTasks = async (tasks: OfflineTask[]): Promise<void> => {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(tasks.slice(0, MAX_TASKS)));
};

export const enqueueOfflineTask = async (goal: string): Promise<OfflineTask> => {
  const normalizedGoal = goal.trim();
  if (!normalizedGoal) throw new Error("Task description is required.");

  const now = new Date().toISOString();
  const networkRequired = isNetworkRequired(normalizedGoal);
  const task: OfflineTask = {
    id: makeId(),
    goal: normalizedGoal,
    status: networkRequired ? "queued_online" : "needs_local_model",
    reason: networkRequired
      ? "This task needs an online connection or an authenticated online adapter. It has been saved, not executed."
      : "The on-device language model is not installed yet. This task has been saved, not executed.",
    attempts: 0,
    createdAt: now,
    updatedAt: now,
  };

  const tasks = await loadOfflineTasks();
  await persistTasks([task, ...tasks.filter(item => item.status !== "cancelled")]);
  return task;
};

export const updateOfflineTask = async (taskId: string, patch: Partial<Pick<OfflineTask, "status" | "reason" | "attempts">>): Promise<OfflineTask[]> => {
  const now = new Date().toISOString();
  const tasks = (await loadOfflineTasks()).map(task => task.id === taskId
    ? { ...task, ...patch, updatedAt: now }
    : task);
  await persistTasks(tasks);
  return tasks;
};

export const cancelOfflineTask = async (taskId: string): Promise<OfflineTask[]> => {
  const now = new Date().toISOString();
  const tasks = (await loadOfflineTasks()).map(task => task.id === taskId
    ? { ...task, status: "cancelled" as const, reason: "Cancelled by the user.", updatedAt: now }
    : task);
  await persistTasks(tasks);
  return tasks;
};
