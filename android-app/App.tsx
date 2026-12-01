import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated, Easing, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { StatusBar } from "expo-status-bar";
import * as Speech from "expo-speech";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { downloadLocalModel, generateLocalReply } from "./src/localModel";
import { registerAgentBackgroundTask } from "./src/backgroundTasks";
import { approveAgentAction, checkBackendHealth, githubCommitFile, githubFile, githubRepositories, githubTree, inspectFile, prepareGithubCommit, runAgent, streamChat, testManualPlugin, type AgentConfig, type AgentEvent, type Attachment, type GithubRepository, type GithubTreeEntry, type ManualPlugin, type Provider } from "./src/api";
import { credentialsFromSecrets, defaultPreferences, emptySecrets, hydrateManualPlugins, loadChats, loadManualPlugins, loadPreferences, loadSecrets, saveChats, saveManualPlugins, savePreferences, saveSecrets, type AiMode, type Chat, type Preferences, type SecretState } from "./src/storage";
import { CONNECTOR_CATALOG, CONNECTOR_CATEGORIES } from "./src/connectorCatalog";
import { cancelOfflineTask, enqueueOfflineTask, loadOfflineTasks, type OfflineTask } from "./src/offlineQueue";

const personas = ["General Assistant", "Autonomous Agent", "Senior Coder", "Researcher"];
const AI_MODES: Array<{ id: AiMode; title: string; subtitle: string; requirement: string }> = [
  { id: "local_offline", title: "Local AI Offline", subtitle: "On-device conversations and saved tasks", requirement: "A compatible local model/runtime is not installed yet." },
  { id: "level_1_assistant", title: "Level 1 · Advanced Assistant", subtitle: "Chat, writing, learning and supported file help", requirement: "Requires a saved provider key. Direct AI chat works without a hosted backend." },
  { id: "level_2_agent", title: "Level 2 · Autonomous Agent", subtitle: "Plan tasks and use connected tools", requirement: "Requires backend, provider credentials and authorized tools." },
  { id: "level_3_android", title: "Level 3 · Android Controller", subtitle: "Permission-based device workflows", requirement: "Native Accessibility and screen-capture services are not implemented." },
  { id: "level_4_developer", title: "Level 4 · Developer Agent", subtitle: "GitHub workspace and coding workflows", requirement: "GitHub workspace exists; sandboxed execution and build automation need setup." },
  { id: "level_5_super_agent", title: "Level 5 · Personal Super Agent", subtitle: "Orchestrated assistant, agents and tools", requirement: "Combines only capabilities that are actually configured and verified." }
];
const colors = { bg: "#080d1c", panel: "#111a2e", panel2: "#172440", text: "#f4f7ff", muted: "#94a8c7", accent: "#67e8f9", purple: "#a78bfa", danger: "#fb7185", green: "#6ee7b7" };
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function App() {
  const [tab, setTab] = useState<"chat" | "suggestions" | "agent" | "library" | "connectors" | "settings">("chat");
  const [prefs, setPrefs] = useState<Preferences>(defaultPreferences);
  const [secrets, setSecrets] = useState<SecretState>(emptySecrets);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string>();
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [agentGoal, setAgentGoal] = useState("");
  const [agentEvents, setAgentEvents] = useState<AgentEvent[]>([]);
  const [approval, setApproval] = useState<{ id: string; token: string; action: string; reason: string; expiresAt: string }>();
  const [settingsStatus, setSettingsStatus] = useState<{ kind: "success" | "error"; message: string }>();
  const [backendStatus, setBackendStatus] = useState<{ kind: "success" | "error"; message: string }>();
  const [workspaceRepos, setWorkspaceRepos] = useState<GithubRepository[]>([]);
  const [workspaceRepo, setWorkspaceRepo] = useState<GithubRepository>();
  const [workspaceBranch, setWorkspaceBranch] = useState("main");
  const [workspaceTree, setWorkspaceTree] = useState<GithubTreeEntry[]>([]);
  const [workspacePath, setWorkspacePath] = useState("");
  const [workspaceContent, setWorkspaceContent] = useState("");
  const [workspaceStatus, setWorkspaceStatus] = useState("");
  const [plugins, setPlugins] = useState<ManualPlugin[]>([]);
  const [pluginStatus, setPluginStatus] = useState("");
  const [offlineTasks, setOfflineTasks] = useState<OfflineTask[]>([]);
  const [historyVisible, setHistoryVisible] = useState(false);
  const [modelDownload, setModelDownload] = useState<{ running: boolean; progress: number; message: string }>({ running: false, progress: 0, message: "" });
  useSpeechRecognitionEvent("result", event => { const transcript = event.results?.[0]?.transcript?.trim(); if (transcript) setInput(current => current ? `${current} ${transcript}` : transcript); });

  useEffect(() => { void registerAgentBackgroundTask().catch(() => undefined); }, []);

  useEffect(() => { void (async () => { setPrefs(await loadPreferences()); const savedPlugins = await loadManualPlugins(); try { setSecrets({ ...emptySecrets, ...(await loadSecrets()) }); setPlugins(await hydrateManualPlugins(savedPlugins)); } catch (error) { setSecrets(emptySecrets); setPlugins(savedPlugins); setSettingsStatus({ kind: "error", message: error instanceof Error ? error.message : "Secure credential storage is unavailable; credentials were not loaded." }); } setOfflineTasks(await loadOfflineTasks()); const saved = await loadChats(); setChats(saved); const fresh: Chat = { id: uid(), title: "New chat", messages: [], pinned: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }; setChats(current => [fresh, ...current]); setActiveChatId(fresh.id); })(); }, []);
  useEffect(() => { if (chats.length) void saveChats(chats); }, [chats]);

  const config = useMemo<AgentConfig>(() => ({ baseUrl: prefs.backendUrl, backendSecret: secrets.backendSecret || undefined, credentials: credentialsFromSecrets(secrets, prefs.models), githubToken: secrets.github || undefined, webhookAllowlist: prefs.webhookAllowlist, manualPlugins: plugins }), [prefs, secrets, plugins]);
  const saveSettings = async (nextPrefs: Preferences, nextSecrets: SecretState) => {
    setSettingsStatus(undefined);
    try {
      await savePreferences(nextPrefs);
      setPrefs(nextPrefs);
    } catch (error) {
      setSettingsStatus({ kind: "error", message: error instanceof Error ? `Preferences could not be saved: ${error.message}` : "Preferences could not be saved." });
      return;
    }
    try {
      await saveSecrets(nextSecrets);
      setSecrets(nextSecrets);
      setSettingsStatus({ kind: "success", message: "Preferences and credentials saved. Credentials are protected by Android SecureStore." });
    } catch (error) {
      setSettingsStatus({ kind: "error", message: `Non-secret preferences were saved, but credentials were NOT saved. ${error instanceof Error ? error.message : "Secure credential storage failed."}` });
    }
  };
  const installLocalModel = async () => {
    setModelDownload({ running: true, progress: 0, message: "Downloading Qwen 0.5B GGUF model…" });
    try {
      await downloadLocalModel(progress => setModelDownload({ running: true, progress, message: `Downloading model: ${Math.round(progress * 100)}%` }));
      setModelDownload({ running: false, progress: 1, message: "Model downloaded and verified. Select Local AI Offline to use it." });
    } catch (error) {
      setModelDownload({ running: false, progress: 0, message: error instanceof Error ? error.message : "Model download failed." });
    }
  };
  const startVoiceInput = async () => {
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) throw new Error("Microphone and speech-recognition permission is required.");
      ExpoSpeechRecognitionModule.start({ lang: "en-US", interimResults: false, continuous: false });
    } catch (error) { Alert.alert("Voice input unavailable", error instanceof Error ? error.message : "Speech recognition could not start."); }
  };
  const testBackend = async (url: string) => {
    setBackendStatus(undefined);
    try {
      const result = await checkBackendHealth(url);
      setBackendStatus({ kind: "success", message: `Backend reachable: ${result.service ?? "agent API"}.` });
    } catch (error) {
      setBackendStatus({ kind: "error", message: error instanceof Error ? error.message : "Backend health check failed." });
    }
  };
  const loadWorkspaceRepos = async () => { setWorkspaceStatus("Loading repositories…"); try { const repos = await githubRepositories(config); setWorkspaceRepos(repos); setWorkspaceStatus(repos.length ? "Select a repository to browse its files." : "No repositories returned by GitHub."); } catch (error) { setWorkspaceStatus(error instanceof Error ? error.message : "Could not load repositories."); } };
  const loadWorkspaceTree = async (repo: GithubRepository) => { const [owner, name] = repo.full_name.split("/"); setWorkspaceRepo(repo); setWorkspaceBranch(repo.default_branch ?? "main"); setWorkspaceStatus("Loading repository files…"); try { const result = await githubTree(config, { owner, repo: name, branch: repo.default_branch ?? "main" }); setWorkspaceTree(result.tree.filter(entry => entry.type === "blob").slice(0, 300)); setWorkspaceStatus("Choose a file to inspect or edit."); } catch (error) { setWorkspaceStatus(error instanceof Error ? error.message : "Could not load repository files."); } };
  const openWorkspaceFile = async (path: string) => { if (!workspaceRepo) return; const [owner, name] = workspaceRepo.full_name.split("/"); setWorkspacePath(path); setWorkspaceStatus("Reading file…"); try { const result = await githubFile(config, { owner, repo: name, path, branch: workspaceBranch }); setWorkspaceContent(result.content); setWorkspaceStatus(`Loaded ${path}. Changes are local until you press Commit.`); } catch (error) { setWorkspaceStatus(error instanceof Error ? error.message : "Could not read file."); } };
  const commitWorkspaceFileNow = async (owner: string, name: string, path: string, branch: string, content: string) => { const payload = { owner, repo: name, path, branch, content, message: `Update ${path} from HkTube Agent` }; setWorkspaceStatus("Preparing the confirmed GitHub commit…"); try { const challenge = await prepareGithubCommit(config, payload); const grant = await approveAgentAction(config, challenge.approvalId, challenge.approvalToken); setWorkspaceStatus("Committing approved changes to GitHub…"); await githubCommitFile(config, { ...payload, approvalId: challenge.approvalId, approvalGrant: grant.approvalGrant }); setWorkspaceStatus(`Committed ${path} to ${branch}.`); } catch (error) { setWorkspaceStatus(error instanceof Error ? error.message : "Could not commit file."); } };
  const commitWorkspaceFile = () => { if (!workspaceRepo || !workspacePath) return; const [owner, name] = workspaceRepo.full_name.split("/"); Alert.alert("Confirm GitHub commit", `Create a commit in ${owner}/${name}, branch ${workspaceBranch}, file ${workspacePath}? Review the editor contents before continuing.`, [{ text: "Cancel", style: "cancel" }, { text: "Commit", onPress: () => { void commitWorkspaceFileNow(owner, name, workspacePath, workspaceBranch, workspaceContent); } }]); };
  const savePlugin = async (plugin: ManualPlugin) => {
    const next = [...plugins.filter(item => item.id !== plugin.id), plugin];
    try {
      await saveManualPlugins(next);
      setPlugins(next);
      setPluginStatus(`${plugin.name} saved on this device. Any credential is stored separately in Android SecureStore.`);
    } catch (error) {
      setPluginStatus(error instanceof Error ? error.message : "Connector could not be saved.");
    }
  };
  const removePlugin = async (id: string) => {
    const next = plugins.filter(plugin => plugin.id !== id);
    try {
      await saveManualPlugins(next);
      setPlugins(next);
      setPluginStatus("Connector removed from this device.");
    } catch (error) {
      setPluginStatus(error instanceof Error ? error.message : "Connector could not be removed.");
    }
  };
  const testPlugin = async (plugin: ManualPlugin) => { setPluginStatus(`Testing ${plugin.name}…`); try { const result = await testManualPlugin(config, plugin); setPluginStatus(result.ok ? `${plugin.name} responded successfully (${result.status}).` : `${plugin.name} responded with HTTP ${result.status}.`); } catch (error) { setPluginStatus(error instanceof Error ? error.message : "Connector test failed."); } };
  const activeChat = chats.find(chatItem => chatItem.id === activeChatId);
  const updateChat = (updater: (chatItem: Chat) => Chat) => setChats(current => current.map(chatItem => chatItem.id === activeChatId ? updater(chatItem) : chatItem));
  const newChat = () => { const chatItem: Chat = { id: uid(), title: "New chat", messages: [], pinned: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }; setChats(current => [chatItem, ...current]); setActiveChatId(chatItem.id); setHistoryVisible(false); setTab("chat"); };

  const pickAttachment = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true, multiple: false });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;
    try {
      const dataBase64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: "base64" as any });
      const attachment: Attachment = { name: asset.name, mimeType: asset.mimeType ?? "application/octet-stream", dataBase64, sizeBytes: asset.size ?? Math.floor(dataBase64.length * 0.75) };
      if (prefs.backendUrl.trim() && prefs.mode !== "local_offline") await inspectFile(config, attachment);
      setAttachments(current => [...current, attachment]);
    } catch (error) { Alert.alert("Attachment error", error instanceof Error ? error.message : "Could not read file"); }
  };

  const send = async () => {
    const text = input.trim();
    if ((!text && !attachments.length) || busy) return;
    if (!activeChatId) { newChat(); return; }
    setInput(""); setBusy(true);
    const userMessage = { id: uid(), role: "user" as const, content: `${text}${attachments.length ? `\n\nAttachments: ${attachments.map(file => file.name).join(", ")}` : ""}` };
    const assistantId = uid();
    updateChat(chatItem => ({ ...chatItem, title: chatItem.messages.length ? chatItem.title : text.slice(0, 42) || "Attachment chat", messages: [...chatItem.messages, userMessage, { id: assistantId, role: "assistant", content: "" }], updatedAt: new Date().toISOString() }));
    try {
      if (prefs.mode === "local_offline") {
        if (attachments.length) throw new Error("Local model attachment analysis is not enabled yet. Remove attachments and send a text prompt for offline inference.");
        const history = [...(activeChat?.messages ?? []).map(message => ({ role: message.role, content: message.content })), { role: "user" as const, content: text }];
        const reply = await generateLocalReply(history);
        updateChat(chatItem => ({ ...chatItem, messages: chatItem.messages.map(message => message.id === assistantId ? { ...message, content: reply } : message) }));
      } else {
        await streamChat(config, { messages: [...(activeChat?.messages ?? []).map(message => ({ role: message.role, content: message.content })), { role: "user", content: text || "Please analyze the attached files." }], provider: prefs.provider, systemPrompt: "You are Salman Assistant. Be accurate, transparent about uncertainty, and never claim an action happened without evidence.", attachments }, event => {
          if (event.type === "token") updateChat(chatItem => ({ ...chatItem, messages: chatItem.messages.map(message => message.id === assistantId ? { ...message, content: message.content + (event.text ?? "") } : message) }));
          if (event.type === "error") updateChat(chatItem => ({ ...chatItem, messages: chatItem.messages.map(message => message.id === assistantId ? { ...message, content: "Error: " + (event.error ?? "stream failed") } : message) }));
        });
      }
    } catch (error) { updateChat(chatItem => ({ ...chatItem, messages: chatItem.messages.map(message => message.id === assistantId ? { ...message, content: "Error: " + (error instanceof Error ? error.message : "Request failed") } : message) })); }
    setAttachments([]); setBusy(false);
  };

  const startAgent = async () => {
    if (!agentGoal.trim() || busy) return;
    setBusy(true); setAgentEvents([]); setApproval(undefined);
    if (prefs.mode === "local_offline") {
      try {
        const reply = await generateLocalReply([{ role: "user", content: `Create a safe, practical plan for this task. Do not claim to perform external actions: ${agentGoal}` }]);
        setAgentEvents([{ type: "plan", data: reply }, { type: "done", data: "Local model generated this plan. No external actions were performed." }]);
      } catch (error) {
        const task = await enqueueOfflineTask(agentGoal);
        setOfflineTasks(await loadOfflineTasks());
        setAgentEvents([{ type: "error", data: error instanceof Error ? error.message : "Local inference unavailable." }, { type: task.status, data: { id: task.id, goal: task.goal, reason: task.reason } }]);
      } finally { setBusy(false); }
      return;
    }
    if (!prefs.backendUrl.trim()) {
      try {
        const task = await enqueueOfflineTask(agentGoal);
        setOfflineTasks(await loadOfflineTasks());
        setAgentEvents([{ type: task.status, data: { id: task.id, goal: task.goal, reason: task.reason } }]);
      } catch (error) {
        setAgentEvents([{ type: "error", data: error instanceof Error ? error.message : "Could not save offline task." }]);
      } finally { setBusy(false); }
      return;
    }
    try { await runAgent(config, agentGoal, event => { setAgentEvents(current => [...current, event]); if (event.type === "approval_required") { const data = event.data as any; setApproval({ id: data.id, token: data.approvalToken, action: data.action, reason: data.reason, expiresAt: data.expiresAt }); } }, [], prefs.provider); } catch (error) { setAgentEvents(current => [...current, { type: "error", data: error instanceof Error ? error.message : "Agent failed" }]); } finally { setBusy(false); }
  };
  const approve = async () => { if (!approval) return; try { const result = await approveAgentAction(config, approval.id, approval.token); setApproval(undefined); setBusy(true); await runAgent(config, agentGoal, event => setAgentEvents(current => [...current, event]), [result.approvalGrant], prefs.provider); } catch (error) { Alert.alert("Approval failed", error instanceof Error ? error.message : "Could not approve action"); } finally { setBusy(false); } };
  const toggleBookmark = (messageId: string) => updateChat(chatItem => ({ ...chatItem, messages: chatItem.messages.map(message => message.id === messageId ? { ...message, bookmarked: !message.bookmarked } : message) }));
  const togglePin = (chatId: string) => setChats(current => current.map(chatItem => chatItem.id === chatId ? { ...chatItem, pinned: !chatItem.pinned } : chatItem));

  return <SafeAreaView style={styles.safe}><StatusBar style="light" /><View style={styles.container}>{tab === "chat" && <ChatScreen activeChat={activeChat} history={chats.filter(item => item.id !== activeChatId)} openHistory={() => setHistoryVisible(true)} input={input} setInput={setInput} send={send} onVoice={startVoiceInput} onSpeak={(text: string) => Speech.speak(text, { language: "en-US", rate: 0.95 })} busy={busy} pickAttachment={pickAttachment} attachments={attachments} removeAttachment={(name: string) => setAttachments(current => current.filter(file => file.name !== name))} toggleBookmark={toggleBookmark} newChat={newChat} backendConfigured={Boolean(prefs.backendUrl.trim())} providerConfigured={Boolean(secrets[prefs.provider])} mode={prefs.mode} modes={AI_MODES} setMode={(mode: AiMode) => { const next = { ...prefs, mode }; setPrefs(next); void savePreferences(next); }} provider={prefs.provider} setProvider={(provider: Provider) => { const next = { ...prefs, provider }; setPrefs(next); void savePreferences(next); }} persona={prefs.persona} setPersona={(persona: string) => { const next = { ...prefs, persona }; setPrefs(next); void savePreferences(next); }} />} {tab === "suggestions" && <SuggestionsScreen onChoose={(prompt: string) => { setInput(prompt); setTab("chat"); }} />}{tab === "agent" && <AgentScreen goal={agentGoal} setGoal={setAgentGoal} start={startAgent} events={agentEvents} offlineTasks={offlineTasks} cancelTask={async (id: string) => setOfflineTasks(await cancelOfflineTask(id))} busy={busy} />} {tab === "library" && <WorkspaceScreen repos={workspaceRepos} repo={workspaceRepo} branch={workspaceBranch} tree={workspaceTree} path={workspacePath} content={workspaceContent} status={workspaceStatus} loadRepos={loadWorkspaceRepos} selectRepo={loadWorkspaceTree} openFile={openWorkspaceFile} setContent={setWorkspaceContent} commit={commitWorkspaceFile} />} {tab === "connectors" && <ConnectorsScreen plugins={plugins} secrets={secrets} status={pluginStatus} onSave={savePlugin} onRemove={removePlugin} onTest={testPlugin} onOpenSettings={() => setTab("settings")} />} {tab === "settings" && <SettingsScreen prefs={prefs} secrets={secrets} status={settingsStatus} backendStatus={backendStatus} onTestBackend={testBackend} onSave={saveSettings} />}</View><View style={styles.nav}>{([["chat", "✦", "Chat"], ["suggestions", "✧", "Ideas"], ["agent", "⚡", "Agent"], ["library", "⌘", "Work"], ["connectors", "⛓", "Apps"], ["settings", "⚙", "Settings"]] as const).map(([key, glyph, label]) => <Pressable key={key} style={[styles.navItem, tab === key && styles.navActive]} onPress={() => setTab(key)}><Text style={[styles.navGlyph, tab === key && styles.navGlyphActive]}>{glyph}</Text><Text style={[styles.navText, tab === key && styles.navTextActive]}>{label}</Text></Pressable>)}</View><Modal visible={!!approval} transparent animationType="fade"><View style={styles.modalBackdrop}><View style={styles.modal}><Text style={styles.modalTitle}>Approval required</Text><Text style={styles.modalAction}>{approval?.action}</Text><Text style={styles.muted}>{approval?.reason}</Text><Text style={styles.warning}>This approval token expires in 10 minutes and can only be used once.</Text><View style={styles.row}><Pressable style={styles.secondaryButton} onPress={() => setApproval(undefined)}><Text style={styles.buttonText}>Reject</Text></Pressable><Pressable style={styles.primaryButton} onPress={() => void approve()}><Text style={styles.buttonText}>Approve</Text></Pressable></View></View></View></Modal><Modal visible={historyVisible} transparent animationType="slide" onRequestClose={() => setHistoryVisible(false)}><View style={styles.modalBackdrop}><View style={styles.historySheet}><View style={styles.historyHeader}><Text style={styles.modalTitle}>Chat history</Text><Pressable onPress={() => setHistoryVisible(false)}><Text style={styles.accentText}>Close</Text></Pressable></View><Pressable style={styles.primaryButtonWide} onPress={newChat}><Text style={styles.buttonText}>＋ New chat</Text></Pressable><FlatList data={chats.filter(item => item.id !== activeChatId)} keyExtractor={item => item.id} ListEmptyComponent={<Text style={styles.muted}>No previous conversations yet.</Text>} renderItem={({item}) => <Pressable style={styles.historyItem} onPress={() => { setActiveChatId(item.id); setHistoryVisible(false); setTab("chat"); }}><Text style={styles.messageText} numberOfLines={1}>{item.title || "New chat"}</Text><Text style={styles.muted} numberOfLines={1}>{item.messages[item.messages.length - 1]?.content || "No messages"}</Text></Pressable>} /></View></View></Modal></SafeAreaView>;
}

function SalmanMascot() {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] });
  return <Animated.View style={[styles.mascotWrap, { transform: [{ scale }] }]}>
    <View style={styles.mascotHalo} /><View style={styles.mascotFace}><View style={styles.mascotAntenna} />
      <View style={styles.mascotEyes}><View style={styles.mascotEye} /><View style={styles.mascotEye} /></View>
      <View style={styles.mascotSmile} /><View style={styles.mascotCheekLeft} /><View style={styles.mascotCheekRight} />
    </View><View style={styles.mascotBody}><Text style={styles.mascotSpark}>✦</Text><Text style={styles.mascotName}>SALMAN</Text></View>
  </Animated.View>;
}
function ChatScreen(props: any) { const activeMode = props.modes.find((item: any) => item.id === props.mode) ?? props.modes[0]; return <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}><View style={styles.header}><View><Text style={styles.title}>Salman Ka Bot</Text><Text style={styles.muted}>{props.backendConfigured ? "Agent backend URL saved" : props.providerConfigured ? "Direct AI chat · backend optional" : "Offline-first · save a provider key for online chat"}</Text></View><View style={styles.headerActions}><Pressable onPress={props.openHistory} style={styles.iconButton}><Text style={styles.iconButtonText}>•••</Text></Pressable><Pressable onPress={props.newChat} style={styles.smallButton}><Text style={styles.buttonText}>＋</Text></Pressable></View></View><View style={styles.modePanel}><Text style={styles.modeHeading}>AI OPERATING MODE</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modeScroller}>{props.modes.map((mode: any) => <Pressable key={mode.id} style={[styles.modeCard, props.mode === mode.id && styles.modeCardActive]} onPress={() => props.setMode(mode.id)}><Text style={styles.modeCardTitle}>{mode.title}</Text><Text style={styles.modeCardSubtitle}>{mode.subtitle}</Text></Pressable>)}</ScrollView><Text style={styles.modeStatus}>{activeMode.requirement}</Text></View><ScrollView style={styles.flex} contentContainerStyle={styles.messages}>{!props.activeChat?.messages.length && <View style={styles.empty}><SalmanMascot /><Text style={styles.emptyTitle}>Hi, I am Salman</Text><Text style={styles.muted}>Your personal assistant. What shall we do today?</Text><View style={styles.suggestionGrid}>{["Open an app on my phone","Explain a photo or document","Help me write something","Plan my day","Find a coding error","Search the web"].map(item => <Pressable key={item} style={styles.suggestion} onPress={() => props.setInput(item)}><Text style={styles.suggestionText}>{item}</Text></Pressable>)}</View></View>}{props.activeChat?.messages.map((message: any) => <View key={message.id} style={[styles.bubble, message.role === "user" ? styles.userBubble : styles.assistantBubble]}><Text style={styles.bubbleRole}>{message.role === "user" ? "You" : "Assistant"}</Text><Text style={styles.messageText}>{message.content || (props.busy ? "Thinking…" : "")}</Text>{message.role === "assistant" && <Pressable onPress={() => props.toggleBookmark(message.id)}><Text style={styles.bookmark}>{message.bookmarked ? "★ Bookmarked" : "☆ Bookmark"}</Text></Pressable>}</View>)}</ScrollView><View style={styles.composer}><View style={styles.selectorRow}><Pressable style={styles.chip} onPress={props.onVoice}><Text style={styles.chipText}>🎙 Voice</Text></Pressable>{props.history?.flatMap((chat: Chat) => chat.messages).filter((message: any) => message.role === "assistant").slice(-1).map((message: any) => <Pressable key={message.id} style={styles.chip} onPress={() => props.onSpeak(message.content)}><Text style={styles.chipText}>🔊 Read reply</Text></Pressable>)}</View>{props.backendConfigured && <View style={styles.selectorRow}>{(["openai", "gemini", "groq"] as Provider[]).map((provider: Provider) => <Pressable key={provider} style={[styles.chip, props.provider === provider && styles.chipActive]} onPress={() => props.setProvider(provider)}><Text style={styles.chipText}>{provider}</Text></Pressable>)}</View>}<View style={styles.selectorRow}>{["General Assistant", "Autonomous Agent", "Senior Coder", "Researcher"].map((persona: string) => <Pressable key={persona} style={[styles.chip, props.persona === persona && styles.chipActive]} onPress={() => props.setPersona(persona)}><Text style={styles.chipText}>{persona}</Text></Pressable>)}</View>{props.attachments.length > 0 && <ScrollView horizontal>{props.attachments.map((file: Attachment) => <Pressable key={file.name} style={styles.attachment} onPress={() => props.removeAttachment(file.name)}><Text style={styles.attachmentText}>{file.name} ×</Text></Pressable>)}</ScrollView>}<View style={styles.inputRow}><Pressable style={styles.attachButton} onPress={() => void props.pickAttachment()}><Text style={styles.buttonText}>＋</Text></Pressable><TextInput style={styles.input} value={props.input} onChangeText={props.setInput} placeholder="Message Salman Assistant…" placeholderTextColor={colors.muted} multiline /><Pressable style={styles.primaryButton} onPress={() => void props.send()} disabled={props.busy}><Text style={styles.buttonText}>{props.busy ? "…" : "Send"}</Text></Pressable></View></View></KeyboardAvoidingView>; }

type SuggestionItem = { id: string; title: string; category: "Daily" | "Research" | "Coding" | "Files" | "Creative"; icon: string; tint: string; description: string; prompt: string };
const SUGGESTION_ITEMS: SuggestionItem[] = [
  { id: "daily-plan", title: "Plan my day", category: "Daily", icon: "☀", tint: "#263f68", description: "Turn priorities into a realistic schedule.", prompt: "Help me plan my day. Ask only for essential missing details, then create a realistic prioritized schedule." },
  { id: "daily-learn", title: "Learn something", category: "Daily", icon: "✧", tint: "#49356d", description: "Explain a topic in simple steps.", prompt: "Teach me a topic step by step in simple language, with a short example and a quick knowledge check." },
  { id: "research", title: "Research a topic", category: "Research", icon: "⌕", tint: "#174d59", description: "Build a structured research brief.", prompt: "Research this topic using reliable sources. Separate verified facts, uncertainty, and recommendations, and include source links: " },
  { id: "compare", title: "Compare options", category: "Research", icon: "⇄", tint: "#514126", description: "Compare features, trade-offs and cost.", prompt: "Compare these options in a clear table. Evaluate features, cost, limitations, risks, and recommend the strongest choice based on evidence: " },
  { id: "debug", title: "Debug my code", category: "Coding", icon: "{ }", tint: "#164c42", description: "Trace errors and propose tested fixes.", prompt: "Act as a senior TypeScript engineer. Find the root cause, explain the failure, propose a complete type-safe fix, and list tests to verify it. Code/error: " },
  { id: "review", title: "Review a project", category: "Coding", icon: "⌘", tint: "#263f68", description: "Audit architecture, security and quality.", prompt: "Review my project architecture, code quality, performance, accessibility, security and missing features. Prioritize issues by severity and give actionable fixes." },
  { id: "document", title: "Understand a file", category: "Files", icon: "▤", tint: "#514126", description: "Summarize an uploaded document.", prompt: "Analyze the attached file. Summarize its structure, key facts, important details, risks, and unanswered questions. Do not invent information not present in the file." },
  { id: "extract", title: "Extract information", category: "Files", icon: "⇲", tint: "#49356d", description: "Turn documents into structured notes.", prompt: "Extract the important information from the attached file into organized notes. Preserve exact names, figures, dates and terminology." },
  { id: "write", title: "Write something", category: "Creative", icon: "✎", tint: "#174d59", description: "Draft clear content in your chosen tone.", prompt: "Help me write a polished piece of content. First infer the audience and purpose from my brief, then produce a complete draft: " },
  { id: "ideas", title: "Generate ideas", category: "Creative", icon: "✺", tint: "#514126", description: "Explore practical ideas and next steps.", prompt: "Generate 10 original, practical ideas for this goal. Explain the value, effort, risks and first step for each: " }
];
const SUGGESTION_CATEGORIES = ["All", "Daily", "Research", "Coding", "Files", "Creative"] as const;
function SuggestionsScreen({ onChoose }: { onChoose: (prompt: string) => void }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof SUGGESTION_CATEGORIES)[number]>("All");
  const filtered = SUGGESTION_ITEMS.filter(item =>
    (category === "All" || item.category === category) &&
    (!query.trim() || `${item.title} ${item.description} ${item.prompt}`.toLowerCase().includes(query.trim().toLowerCase()))
  );
  return <ScrollView style={styles.flex} contentContainerStyle={styles.suggestionsPage} keyboardShouldPersistTaps="handled">
    <View style={styles.header}><View style={styles.flex}><Text style={styles.title}>Explore ideas</Text><Text style={styles.muted}>Useful starting points for your next task.</Text></View><View style={styles.ideasBadge}><Text style={styles.ideasBadgeText}>✦ AI</Text></View></View>
    <View style={styles.suggestionHero}><Text style={styles.heroEyebrow}>SALMAN ASSISTANT</Text><Text style={styles.heroTitle}>What would you like to get done?</Text><Text style={styles.heroCopy}>Choose a suggestion to place a ready-to-edit prompt in your chat.</Text></View>
    <TextInput style={styles.textField} value={query} onChangeText={setQuery} placeholder="Search suggestions..." placeholderTextColor={colors.muted} autoCapitalize="none" />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionFilters}>{SUGGESTION_CATEGORIES.map(item => <Pressable key={item} style={[styles.chip, category === item && styles.chipActive]} onPress={() => setCategory(item)}><Text style={styles.chipText}>{item}</Text></Pressable>)}</ScrollView>
    <View style={styles.suggestionCards}>{filtered.map(item => <Pressable key={item.id} style={styles.suggestionCard} onPress={() => onChoose(item.prompt)}>
      <View style={[styles.suggestionIcon, { backgroundColor: item.tint }]}><Text style={styles.suggestionIconText}>{item.icon}</Text></View>
      <Text style={styles.suggestionCategory}>{item.category.toUpperCase()}</Text><Text style={styles.suggestionCardTitle}>{item.title}</Text><Text style={styles.suggestionCardCopy}>{item.description}</Text>
      <View style={styles.suggestionUse}><Text style={styles.suggestionUseText}>Use prompt  ↗</Text></View>
    </Pressable>)}</View>
    {filtered.length === 0 && <View style={styles.emptyWorkspace}><Text style={styles.emptyTitle}>No matching suggestions</Text><Text style={styles.muted}>Try another search or category.</Text></View>}
  </ScrollView>;
}

function AgentScreen({ goal, setGoal, start, events, offlineTasks, cancelTask, busy }: { goal: string; setGoal: (value: string) => void; start: () => void; events: AgentEvent[]; offlineTasks: OfflineTask[]; cancelTask: (id: string) => Promise<void>; busy: boolean }) { return <View style={styles.flex}><View style={styles.header}><View><Text style={styles.title}>Live Agent</Text><Text style={styles.muted}>Plan → execute → verify → report</Text></View></View>{offlineTasks.length > 0 && <View style={styles.event}><Text style={styles.eventType}>Saved offline tasks</Text>{offlineTasks.slice(0, 5).map((task: OfflineTask) => <View key={task.id} style={{ marginTop: 8 }}><Text style={styles.messageText}>{task.goal}</Text><Text style={styles.muted}>{task.status.replace("_", " ")} · {task.reason}</Text>{task.status !== "cancelled" && <Pressable style={styles.smallButton} onPress={() => void cancelTask(task.id)}><Text style={styles.buttonText}>Cancel task</Text></Pressable>}</View>)}</View>}<TextInput style={styles.agentInput} value={goal} onChangeText={setGoal} placeholder="e.g. Research the latest HkTube security risks" placeholderTextColor={colors.muted} multiline /><Pressable style={styles.primaryButtonWide} onPress={() => void start()} disabled={busy}><Text style={styles.buttonText}>{busy ? "Running…" : "Plan & Run"}</Text></Pressable><ScrollView style={styles.flex} contentContainerStyle={styles.events}>{events.map((event: AgentEvent, index: number) => <View key={`${index}-${event.type}`} style={styles.event}><Text style={[styles.eventType, event.type === "error" ? { color: colors.danger } : event.type === "approval_required" ? { color: colors.purple } : { color: colors.accent }]}>{event.type.replace("_", " ")}</Text><Text style={styles.messageText}>{typeof event.data === "string" ? event.data : JSON.stringify(event.data, null, 2)}</Text></View>)}</ScrollView></View>; }
function WorkspaceScreen({ repos, repo, branch, tree, path, content, status, loadRepos, selectRepo, openFile, setContent, commit }: any) {
  return <ScrollView style={styles.flex} contentContainerStyle={styles.workspace}><View style={styles.header}><View><Text style={styles.title}>Workspace</Text><Text style={styles.muted}>Connect a GitHub repository, inspect files, and make verified changes.</Text></View><Pressable style={styles.smallButton} onPress={() => void loadRepos()}><Text style={styles.buttonText}>Sync GitHub</Text></Pressable></View>{status ? <Text style={styles.workspaceStatus}>{status}</Text> : null}{!repo && <><Text style={styles.section}>Repositories</Text>{repos.length ? repos.map((item: GithubRepository) => <Pressable key={item.id} style={styles.repoCard} onPress={() => void selectRepo(item)}><View style={styles.flex}><Text style={styles.messageText}>{item.full_name}</Text><Text style={styles.muted}>{item.private ? "Private" : "Public"} · default branch {item.default_branch ?? "main"}</Text></View><Text style={styles.accentText}>Open</Text></Pressable>) : <View style={styles.emptyWorkspace}><Text style={styles.emptyTitle}>No repository connected</Text><Text style={styles.muted}>Press Sync GitHub after saving your GitHub token in Settings.</Text></View>}</>}{repo && <><View style={styles.repoHeader}><View style={styles.flex}><Text style={styles.section}>{repo.full_name}</Text><Text style={styles.muted}>Branch: {branch}</Text></View><Pressable style={styles.secondaryButton} onPress={() => void loadRepos()}><Text style={styles.buttonText}>Change repo</Text></Pressable></View><View style={styles.workspaceColumns}><View style={styles.fileList}>{tree.map((entry: GithubTreeEntry) => <Pressable key={entry.path} style={[styles.fileRow, path === entry.path && styles.fileRowActive]} onPress={() => void openFile(entry.path)}><Text style={styles.fileText}>{entry.path}</Text></Pressable>)}</View><View style={styles.editor}><Text style={styles.label}>{path || "Select a file"}</Text><TextInput style={styles.editorInput} value={content} onChangeText={setContent} multiline editable={!!path} textAlignVertical="top" placeholder="Choose a file from the repository tree" placeholderTextColor={colors.muted} /><Pressable style={styles.primaryButtonWide} disabled={!path} onPress={() => Alert.alert("Commit to GitHub", `Commit changes to ${path} on ${branch}?`, [{ text: "Cancel", style: "cancel" }, { text: "Commit", onPress: () => void commit() }])}><Text style={styles.buttonText}>Commit file</Text></Pressable></View></View></>}</ScrollView>;
}
function ConnectorMarketplace({ secrets, onOpenSettings, onAddManual }: { secrets: SecretState; onOpenSettings: () => void; onAddManual: () => void }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const filtered = CONNECTOR_CATALOG.filter(item => (!query.trim() || `${item.name} ${item.description} ${item.capabilities.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase())) && (category === "All" || item.category === category));
  const hasCredential = (id: string) => id === "openai" ? Boolean(secrets.openai) : id === "gemini" ? Boolean(secrets.gemini) : id === "groq" ? Boolean(secrets.groq) : id === "github" ? Boolean(secrets.github) : false;
  return <View style={styles.marketplace}>
    <Text style={styles.section}>Connector catalog</Text>
    <Text style={styles.muted}>A catalog entry is not a live connection. Only credentials saved below are shown as configured.</Text>
    <TextInput style={styles.textField} value={query} onChangeText={setQuery} placeholder="Search apps, tools, or capabilities" placeholderTextColor={colors.muted} />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectorRow}>{CONNECTOR_CATEGORIES.map(item => <Pressable key={item} style={[styles.chip, category === item && styles.chipActive]} onPress={() => setCategory(item)}><Text style={styles.chipText}>{item}</Text></Pressable>)}</ScrollView>
    {filtered.map(item => {
      const credentialSaved = hasCredential(item.id);
      const stateLabel = credentialSaved ? "Credential saved" : item.status === "ready" ? "Adapter available" : "Not integrated";
      const stateColor = credentialSaved ? colors.green : item.status === "ready" ? colors.accent : colors.muted;
      const setup = () => {
        if (["openai", "gemini", "groq", "github"].includes(item.id)) { onOpenSettings(); return; }
        if (item.id === "custom-rest") { onAddManual(); return; }
        Alert.alert(item.name, "This connector is catalogued but its official OAuth/API integration is not implemented in this build. It is not connected and cannot execute tasks.");
      };
      return <View key={item.id} style={styles.marketplaceCard}>
        <View style={styles.marketplaceCardHeader}><View style={styles.flex}><Text style={styles.messageText}>{item.name}</Text><Text style={styles.muted}>{item.category} · {item.auth}</Text></View><Text style={[styles.connectorState, { color: stateColor }]}>{stateLabel}</Text></View>
        <Text style={styles.muted}>{item.description}</Text><Text style={styles.capabilityText}>{item.capabilities.join(" · ")}</Text>
        <Pressable style={styles.secondaryButton} onPress={setup}><Text style={styles.buttonText}>{item.id === "custom-rest" ? "Add connector" : ["openai", "gemini", "groq", "github"].includes(item.id) ? "Open credential settings" : "Integration details"}</Text></Pressable>
      </View>;
    })}
  </View>;
}
function ConnectorsScreen({ plugins, secrets, status, onSave, onRemove, onTest, onOpenSettings }: { plugins: ManualPlugin[]; secrets: SecretState; status: string; onSave: (plugin: ManualPlugin) => Promise<void>; onRemove: (id: string) => Promise<void>; onTest: (plugin: ManualPlugin) => Promise<void>; onOpenSettings: () => void }) {
  const [draft, setDraft] = useState<ManualPlugin>({ id: "", name: "", baseUrl: "", auth: "none", enabled: true });
  const [showForm, setShowForm] = useState(false);
  const submit = async () => {
    if (!draft.name.trim() || !draft.baseUrl.trim()) { Alert.alert("Missing details", "Enter a connector name and HTTPS endpoint."); return; }
    const plugin = { ...draft, id: draft.id || uid(), name: draft.name.trim(), baseUrl: draft.baseUrl.trim() };
    await onSave(plugin);
    setDraft({ id: "", name: "", baseUrl: "", auth: "none", enabled: true });
    setShowForm(false);
  };
  return <ScrollView style={styles.flex} contentContainerStyle={styles.workspace} keyboardShouldPersistTaps="handled">
    <View style={styles.header}><View style={styles.flex}><Text style={styles.title}>Connectors</Text><Text style={styles.muted}>Connect services and control what the agent can access.</Text></View><Pressable style={styles.smallButton} onPress={() => setShowForm(value => !value)}><Text style={styles.buttonText}>{showForm ? "Close" : "+ Add"}</Text></Pressable></View>
    <ConnectorMarketplace secrets={secrets} onOpenSettings={onOpenSettings} onAddManual={() => setShowForm(true)} />
    <View style={styles.connectorCard}><Text style={styles.section}>Built-in tools</Text><Text style={styles.messageText}>GitHub workspace</Text><Text style={styles.muted}>Uses the GitHub credential from Settings. Repository browsing and confirmed file commits are supported when the backend is configured.</Text><Text style={styles.messageText}>Web research · MCP · Webhooks</Text><Text style={styles.muted}>Web research is available through the backend. MCP and webhook actions require endpoint allowlists and approval.</Text></View>
    {showForm && <View style={styles.connectorCard}>
      <Text style={styles.section}>Manual REST connector</Text><Text style={styles.muted}>Only connect services you trust. Use HTTPS and restrict allowed hosts. Credentials are stored in Android SecureStore.</Text>
      <TextInput style={styles.textField} value={draft.name} onChangeText={name => setDraft(current => ({ ...current, name }))} placeholder="Connector name" placeholderTextColor={colors.muted} />
      <TextInput style={styles.textField} value={draft.baseUrl} onChangeText={baseUrl => setDraft(current => ({ ...current, baseUrl }))} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://api.example.com/health" placeholderTextColor={colors.muted} />
      <View style={styles.selectorRow}>{(["none", "bearer", "api_key", "basic"] as const).map(auth => <Pressable key={auth} style={[styles.chip, draft.auth === auth && styles.chipActive]} onPress={() => setDraft(current => ({ ...current, auth }))}><Text style={styles.chipText}>{auth.replace("_", " ")}</Text></Pressable>)}</View>
      {draft.auth === "api_key" && <TextInput style={styles.textField} value={draft.headerName ?? ""} onChangeText={headerName => setDraft(current => ({ ...current, headerName }))} autoCapitalize="none" placeholder="Header name (x-api-key)" placeholderTextColor={colors.muted} />}
      {draft.auth === "basic" && <><TextInput style={styles.textField} value={draft.username ?? ""} onChangeText={username => setDraft(current => ({ ...current, username }))} autoCapitalize="none" placeholder="Username" placeholderTextColor={colors.muted} /><TextInput style={styles.textField} value={draft.password ?? ""} onChangeText={password => setDraft(current => ({ ...current, password }))} secureTextEntry placeholder="Password" placeholderTextColor={colors.muted} /></>}
      {draft.auth !== "none" && draft.auth !== "basic" && <TextInput style={styles.textField} value={draft.secret ?? ""} onChangeText={secret => setDraft(current => ({ ...current, secret }))} secureTextEntry autoCapitalize="none" placeholder={draft.auth === "bearer" ? "Bearer token" : "API key"} placeholderTextColor={colors.muted} />}
      <TextInput style={styles.textField} value={(draft.allowedHosts ?? []).join(", ")} onChangeText={value => setDraft(current => ({ ...current, allowedHosts: value.split(",").map(item => item.trim()).filter(Boolean) }))} autoCapitalize="none" placeholder="Allowed hosts, comma separated" placeholderTextColor={colors.muted} />
      <Pressable style={styles.primaryButtonWide} onPress={() => void submit()}><Text style={styles.buttonText}>Save connector</Text></Pressable>
    </View>}
    {status ? <Text style={styles.workspaceStatus}>{status}</Text> : null}
    <Text style={styles.section}>Saved connectors</Text>
    {plugins.length === 0 ? <View style={styles.emptyWorkspace}><Text style={styles.emptyTitle}>No manual connectors</Text><Text style={styles.muted}>Add a REST endpoint when a task needs one.</Text></View> : plugins.map(plugin => <View key={plugin.id} style={styles.connectorRow}>
      <View style={styles.flex}><Text style={styles.messageText}>{plugin.name}</Text><Text style={styles.muted}>{plugin.baseUrl} · {plugin.auth}</Text><Text style={styles.muted}>{plugin.enabled === false ? "Disabled" : "Enabled"}</Text></View>
      <View style={styles.connectorActions}><Pressable style={styles.secondaryButton} onPress={() => void onTest(plugin)}><Text style={styles.buttonText}>Test</Text></Pressable><Pressable style={styles.secondaryButton} onPress={() => void onSave({ ...plugin, enabled: plugin.enabled === false })}><Text style={styles.buttonText}>{plugin.enabled === false ? "Enable" : "Disable"}</Text></Pressable><Pressable style={styles.dangerButton} onPress={() => void onRemove(plugin.id)}><Text style={styles.buttonText}>Delete</Text></Pressable></View>
    </View>)}
  </ScrollView>;
}
function SettingsScreen({ prefs, secrets, status, backendStatus, onTestBackend, onSave }: { prefs: Preferences; secrets: SecretState; status?: { kind: "success" | "error"; message: string }; backendStatus?: { kind: "success" | "error"; message: string }; onTestBackend: (url: string) => Promise<void>; onSave: (prefs: Preferences, secrets: SecretState) => Promise<void> }) {
  const [draftPrefs, setDraftPrefs] = useState(prefs);
  const [draftSecrets, setDraftSecrets] = useState(secrets);
  useEffect(() => { setDraftPrefs(prefs); }, [prefs]);
  useEffect(() => { setDraftSecrets(secrets); }, [secrets]);
  const setSecret = (key: keyof SecretState, value: string) => setDraftSecrets(current => ({ ...current, [key]: value }));
  return <ScrollView contentContainerStyle={styles.settings} keyboardShouldPersistTaps="handled"><Text style={styles.title}>Settings & Connectors</Text><Text style={styles.section}>On-device AI model</Text><Text style={styles.muted}>Qwen 0.5B Q4 GGUF. The first download is several hundred MB and requires free storage. Inference runs locally after download.</Text><Pressable style={styles.secondaryButton} disabled={modelDownload.running} onPress={() => void installLocalModel()}><Text style={styles.buttonText}>{modelDownload.running ? "Downloading…" : "Download / verify local model"}</Text></Pressable>{modelDownload.message ? <Text style={styles.saveStatus}>{modelDownload.message}</Text> : null}<Text style={styles.muted}>Provider keys are stored in Android SecureStore. Without a backend URL, online chat connects directly to the selected AI provider; agent tools, GitHub workspace and external connectors still require your trusted HTTPS backend.</Text><Text style={styles.label}>Backend URL</Text><TextInput style={styles.textField} value={draftPrefs.backendUrl} onChangeText={backendUrl => setDraftPrefs(current => ({ ...current, backendUrl }))} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://your-backend.example.com" placeholderTextColor={colors.muted} /><Pressable style={styles.secondaryButton} onPress={() => void onTestBackend(draftPrefs.backendUrl)}><Text style={styles.buttonText}>Test backend connection</Text></Pressable>{backendStatus && <Text style={[styles.saveStatus, { color: backendStatus.kind === "success" ? colors.green : colors.danger }]}>{backendStatus.message}</Text>}<Text style={styles.label}>Backend auth secret (required by this server)</Text><TextInput style={styles.textField} value={draftSecrets.backendSecret} onChangeText={value => setSecret("backendSecret", value)} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="x-agent-secret" placeholderTextColor={colors.muted} /><Text style={styles.section}>Provider API keys and models</Text>{(["openai", "gemini", "groq"] as const).map(key => <View key={key}><Text style={styles.label}>{key.toUpperCase()} API key</Text><TextInput style={styles.textField} value={draftSecrets[key]} onChangeText={value => setSecret(key, value)} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder={`Paste ${key} key`} placeholderTextColor={colors.muted} /><Text style={styles.label}>{key.toUpperCase()} model</Text><TextInput style={styles.textField} value={draftPrefs.models[key]} onChangeText={value => setDraftPrefs(current => ({ ...current, models: { ...current.models, [key]: value } }))} autoCapitalize="none" autoCorrect={false} placeholder="Provider model id" placeholderTextColor={colors.muted} /></View>)}<Text style={styles.section}>GitHub connector</Text><Text style={styles.label}>GitHub token</Text><TextInput style={styles.textField} value={draftSecrets.github} onChangeText={value => setSecret("github", value)} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Paste GitHub token" placeholderTextColor={colors.muted} /><Text style={styles.label}>Webhook/MCP allowlist (comma separated hosts)</Text><TextInput style={styles.textField} value={draftPrefs.webhookAllowlist.join(", ")} onChangeText={value => setDraftPrefs(current => ({ ...current, webhookAllowlist: value.split(",").map(item => item.trim()).filter(Boolean) }))} autoCapitalize="none" autoCorrect={false} placeholder="api.example.com" placeholderTextColor={colors.muted} /><Text style={styles.muted}>Only allowlisted HTTPS hosts can receive outbound connector writes.</Text><Pressable style={styles.primaryButtonWide} onPress={() => void onSave(draftPrefs, draftSecrets)}><Text style={styles.buttonText}>Save settings securely</Text></Pressable>{status && <Text style={[styles.saveStatus, { color: status.kind === "success" ? colors.green : colors.danger }]}>{status.message}</Text>}</ScrollView>;
}
const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.bg }, container: { flex: 1, paddingHorizontal: 16 }, flex: { flex: 1 }, header: { paddingTop: 12, paddingBottom: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, title: { color: colors.text, fontSize: 23, fontWeight: "800" }, muted: { color: colors.muted, fontSize: 13, lineHeight: 20 }, messages: { paddingVertical: 12, gap: 12 }, empty: { alignItems: "center", marginTop: 28, gap: 8, paddingBottom: 22 }, mascotWrap: { width: 142, height: 164, alignItems: "center", justifyContent: "center", marginBottom: 8 }, mascotHalo: { position: "absolute", width: 136, height: 136, borderRadius: 68, backgroundColor: "#172a50", borderWidth: 1, borderColor: "#425b91" }, mascotFace: { width: 92, height: 82, borderRadius: 30, backgroundColor: "#b9e8ff", borderWidth: 4, borderColor: "#718fc9", alignItems: "center", justifyContent: "center", marginTop: 4 }, mascotAntenna: { position: "absolute", width: 6, height: 18, borderRadius: 4, backgroundColor: colors.accent, top: -18 }, mascotEyes: { flexDirection: "row", gap: 22, marginTop: 5 }, mascotEye: { width: 9, height: 12, borderRadius: 6, backgroundColor: "#162344" }, mascotSmile: { width: 22, height: 10, borderBottomWidth: 3, borderColor: "#162344", borderRadius: 12, marginTop: 4 }, mascotCheekLeft: { position: "absolute", width: 10, height: 6, borderRadius: 6, backgroundColor: "#f39db4", left: 9, top: 47 }, mascotCheekRight: { position: "absolute", width: 10, height: 6, borderRadius: 6, backgroundColor: "#f39db4", right: 9, top: 47 }, mascotBody: { width: 80, height: 39, marginTop: -3, borderRadius: 17, backgroundColor: "#8c75e9", borderWidth: 3, borderColor: "#b9a9ff", alignItems: "center", justifyContent: "center" }, mascotSpark: { position: "absolute", color: "#fff", fontSize: 13, top: -14, right: -9 }, mascotName: { color: "white", fontSize: 9, fontWeight: "900", letterSpacing: 2 }, emptyTitle: { color: colors.text, fontWeight: "800", fontSize: 22 }, bubble: { borderRadius: 16, padding: 13, maxWidth: "94%" }, userBubble: { backgroundColor: "#25446a", alignSelf: "flex-end" }, assistantBubble: { backgroundColor: colors.panel, alignSelf: "flex-start" }, bubbleRole: { color: colors.accent, fontSize: 11, fontWeight: "800", marginBottom: 5, textTransform: "uppercase" }, messageText: { color: colors.text, fontSize: 15, lineHeight: 22 }, bookmark: { color: colors.accent, marginTop: 9, fontSize: 12 }, composer: { paddingVertical: 8, gap: 8 }, selectorRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" }, chip: { borderRadius: 14, borderWidth: 1, borderColor: "#2a3b5d", paddingHorizontal: 9, paddingVertical: 6 }, chipActive: { borderColor: colors.accent, backgroundColor: "#164151" }, chipText: { color: colors.text, fontSize: 11 }, inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 }, input: { flex: 1, minHeight: 44, maxHeight: 110, color: colors.text, backgroundColor: colors.panel, borderRadius: 15, paddingHorizontal: 13, paddingVertical: 11 }, primaryButton: { backgroundColor: "#2563eb", borderRadius: 13, paddingHorizontal: 14, paddingVertical: 12, alignItems: "center" }, primaryButtonWide: { backgroundColor: "#2563eb", borderRadius: 13, padding: 14, alignItems: "center", marginVertical: 10 }, secondaryButton: { backgroundColor: colors.panel2, borderRadius: 12, padding: 13, flex: 1, alignItems: "center" }, dangerButton: { backgroundColor: "#7f1d1d", borderRadius: 12, padding: 13, flex: 1, alignItems: "center" }, smallButton: { backgroundColor: colors.panel2, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 }, buttonText: { color: "white", fontWeight: "800" }, attachButton: { backgroundColor: colors.panel2, width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" }, attachment: { backgroundColor: "#143f56", padding: 8, borderRadius: 10, marginRight: 6 }, attachmentText: { color: colors.accent, fontSize: 12 }, nav: { flexDirection: "row", minHeight: 64, borderTopWidth: 1, borderTopColor: "#1a2945", backgroundColor: colors.panel, paddingBottom: Platform.OS === "android" ? 8 : 2, paddingTop: 5 }, navItem: { flex: 1, minHeight: 56, alignItems: "center", justifyContent: "center", paddingVertical: 5, gap: 2 }, navActive: { borderTopWidth: 2, borderTopColor: colors.accent, backgroundColor: "#13243e" }, navGlyph: { color: colors.muted, fontSize: 17, fontWeight: "800" }, navGlyphActive: { color: colors.accent }, navText: { color: colors.muted, fontSize: 11 }, navTextActive: { color: colors.text, fontWeight: "800" }, agentInput: { minHeight: 100, backgroundColor: colors.panel, borderRadius: 15, color: colors.text, padding: 13, textAlignVertical: "top" }, events: { paddingVertical: 12, gap: 10 }, event: { backgroundColor: colors.panel, borderRadius: 14, padding: 12 }, eventType: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", marginBottom: 5 }, listItem: { backgroundColor: colors.panel, padding: 15, borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 10 }, workspace: { paddingVertical: 15, paddingBottom: 40 }, workspaceStatus: { backgroundColor: colors.panel, color: colors.accent, borderRadius: 12, padding: 12, marginBottom: 10 }, repoCard: { backgroundColor: colors.panel, padding: 15, borderRadius: 14, flexDirection: "row", alignItems: "center", marginBottom: 8 }, repoHeader: { flexDirection: "row", alignItems: "center", gap: 10 }, accentText: { color: colors.accent, fontWeight: "800" }, emptyWorkspace: { alignItems: "center", paddingVertical: 80 }, workspaceColumns: { gap: 12 }, fileList: { backgroundColor: colors.panel, borderRadius: 14, maxHeight: 220, padding: 6 }, fileRow: { padding: 10, borderRadius: 8 }, fileRowActive: { backgroundColor: colors.panel2 }, fileText: { color: colors.text, fontSize: 12 }, editor: { backgroundColor: colors.panel, borderRadius: 14, padding: 12 }, editorInput: { minHeight: 260, color: colors.text, backgroundColor: colors.bg, borderRadius: 10, padding: 12, fontFamily: Platform.OS === "android" ? "monospace" : undefined }, modePanel: { backgroundColor: colors.panel, borderRadius: 15, padding: 10, marginBottom: 6, gap: 7 }, modeHeading: { color: colors.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.2 }, modeScroller: { gap: 8, paddingVertical: 2 }, modeCard: { width: 174, minHeight: 66, borderRadius: 12, borderWidth: 1, borderColor: "#2a3b5d", backgroundColor: colors.bg, padding: 9, justifyContent: "center", gap: 4 }, modeCardActive: { borderColor: colors.accent, backgroundColor: "#164151" }, modeCardTitle: { color: colors.text, fontSize: 11, fontWeight: "800" }, modeCardSubtitle: { color: colors.muted, fontSize: 10, lineHeight: 14 }, modeStatus: { color: colors.muted, fontSize: 10, lineHeight: 14 }, settings: { paddingVertical: 15, gap: 8 }, connectorCard: { backgroundColor: colors.panel, borderRadius: 16, padding: 15, marginBottom: 12, gap: 8 }, connectorRow: { backgroundColor: colors.panel, borderRadius: 14, padding: 13, marginBottom: 9, gap: 10 }, connectorActions: { flexDirection: "row", gap: 7 }, marketplace: { marginBottom: 12 }, marketplaceCard: { backgroundColor: colors.panel, borderRadius: 14, padding: 13, marginTop: 9, gap: 7 }, marketplaceCardHeader: { flexDirection: "row", alignItems: "center" }, connectorState: { fontSize: 11, fontWeight: "800" }, capabilityText: { color: colors.accent, fontSize: 11 }, disabledButton: { backgroundColor: colors.panel2, borderRadius: 12, padding: 13, alignItems: "center", opacity: 0.8 }, label: { color: colors.muted, fontSize: 12, fontWeight: "700", marginTop: 7 }, textField: { backgroundColor: colors.panel, borderRadius: 12, color: colors.text, padding: 13 }, section: { color: colors.accent, fontSize: 15, fontWeight: "800", marginTop: 14 }, saveStatus: { fontSize: 13, fontWeight: "800", textAlign: "center", paddingBottom: 24 }, modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,.72)", justifyContent: "center", padding: 20 }, modal: { backgroundColor: colors.panel, borderRadius: 20, padding: 20, gap: 10 }, historySheet: { backgroundColor: colors.panel, borderRadius: 22, padding: 18, maxHeight: "82%", minHeight: "45%" }, historyHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }, historyItem: { backgroundColor: colors.panel2, borderRadius: 13, padding: 13, marginTop: 8 }, headerActions: { flexDirection: "row", alignItems: "center", gap: 8 }, iconButton: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.panel2, alignItems: "center", justifyContent: "center" }, iconButtonText: { color: colors.text, fontWeight: "900", letterSpacing: 2 }, suggestionGrid: { width: "100%", flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 18, justifyContent: "center" }, suggestionsPage: { paddingTop: 8, paddingBottom: 32, gap: 12 }, ideasBadge: { backgroundColor: "#243d63", borderRadius: 13, paddingHorizontal: 12, paddingVertical: 8 }, ideasBadgeText: { color: colors.accent, fontWeight: "900" }, suggestionHero: { backgroundColor: "#182b4a", borderWidth: 1, borderColor: "#38557f", borderRadius: 20, padding: 18, marginBottom: 4 }, heroEyebrow: { color: colors.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.5 }, heroTitle: { color: colors.text, fontSize: 22, fontWeight: "900", marginTop: 8, lineHeight: 28 }, heroCopy: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 6 }, suggestionFilters: { flexDirection: "row", gap: 7, paddingVertical: 4 }, suggestionCards: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }, suggestionCard: { width: "48%", minHeight: 190, backgroundColor: colors.panel, borderWidth: 1, borderColor: "#263b5c", borderRadius: 17, padding: 12, gap: 7 }, suggestionIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" }, suggestionIconText: { color: "white", fontSize: 19, fontWeight: "900" }, suggestionCategory: { color: colors.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1 }, suggestionCardTitle: { color: colors.text, fontSize: 15, fontWeight: "800" }, suggestionCardCopy: { color: colors.muted, fontSize: 11, lineHeight: 16, flex: 1 }, suggestionUse: { borderTopWidth: 1, borderTopColor: "#2a3b5d", paddingTop: 8, marginTop: 3 }, suggestionUseText: { color: colors.accent, fontSize: 11, fontWeight: "800" }, suggestion: { borderWidth: 1, borderColor: "#314466", backgroundColor: colors.panel, borderRadius: 14, padding: 11, maxWidth: "48%" }, suggestionText: { color: colors.text, fontSize: 12 }, modalTitle: { color: colors.text, fontSize: 20, fontWeight: "800" }, modalAction: { color: colors.purple, fontSize: 16, fontWeight: "800" }, warning: { color: "#fbbf24", fontSize: 12 }, row: { flexDirection: "row", gap: 10, marginTop: 10 } });
