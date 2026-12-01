import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { loadOfflineTasks, updateOfflineTask } from "./offlineQueue";
import { loadPreferences, loadSecrets, credentialsFromSecrets, emptySecrets, loadManualPlugins, hydrateManualPlugins } from "./storage";
import { runAgent } from "./api";
import { buildPersonalContext, loadCustomInstructions } from "./userProfile";

export const AGENT_BACKGROUND_TASK = "salman-agent-workmanager-resume-v1";

TaskManager.defineTask(AGENT_BACKGROUND_TASK, async () => {
  try {
    const prefs = await loadPreferences();
    if (!prefs.backendUrl.trim()) return BackgroundTask.BackgroundTaskResult.Success;
    const [secrets, savedPlugins] = await Promise.all([loadSecrets(), loadManualPlugins()]);
    const plugins = await hydrateManualPlugins(savedPlugins);
    const config = {
      baseUrl: prefs.backendUrl,
      backendSecret: secrets.backendSecret,
      credentials: credentialsFromSecrets({ ...emptySecrets, ...secrets }, prefs.models),
      githubToken: secrets.github,
      manualPlugins: plugins,
      webhookAllowlist: prefs.webhookAllowlist,
    };
    const tasks = (await loadOfflineTasks()).filter(task => task.status === "queued_online").slice(0, 2);
    for (const task of tasks) {
      await updateOfflineTask(task.id, { status: "running", reason: "Resumed by Android WorkManager." });
      try {
        const events: string[] = [];
        await runAgent(config, `${buildPersonalContext(await loadCustomInstructions())}\\n\\nUser task: ${task.goal}`, event => {
          if (event.type === "message" || event.type === "done" || event.type === "error") events.push(JSON.stringify(event.data ?? event.type).slice(0, 1_500));
        }, [], prefs.provider);
        await updateOfflineTask(task.id, { status: "completed", reason: events.slice(-3).join("\n") || "Agent run completed." });
      } catch (error) {
        await updateOfflineTask(task.id, { status: "queued_online", attempts: task.attempts + 1, reason: error instanceof Error ? error.message.slice(0, 500) : "Background execution failed." });
      }
    }
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export const registerAgentBackgroundTask = async (): Promise<void> => {
  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
  const registered = await TaskManager.isTaskRegisteredAsync(AGENT_BACKGROUND_TASK);
  if (!registered) await BackgroundTask.registerTaskAsync(AGENT_BACKGROUND_TASK, { minimumInterval: 15 });
};

export const unregisterAgentBackgroundTask = async (): Promise<void> => {
  const registered = await TaskManager.isTaskRegisteredAsync(AGENT_BACKGROUND_TASK);
  if (registered) await BackgroundTask.unregisterTaskAsync(AGENT_BACKGROUND_TASK);
};
