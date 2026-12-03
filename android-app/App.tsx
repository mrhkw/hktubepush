import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated, AppState, Easing, FlatList, Linking, KeyboardAvoidingView, Modal, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { StatusBar } from "expo-status-bar";
import * as Speech from "expo-speech";
import * as AuthSession from "expo-auth-session";
import Constants from "expo-constants";
import { GOOGLE_SCOPES, saveGoogleAccessToken, listGmailMessages, listDriveFiles } from "./src/googleWorkspace";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { approveAgentAction, checkBackendHealth, githubCommitFile, githubFile, githubRepositories, githubTree, inspectFile, prepareGithubCommit, runAgent, streamChat, testManualPlugin, validateProviderKey, type AgentConfig, type AgentEvent, type Attachment, type GithubRepository, type GithubTreeEntry, type ManualPlugin, type Provider } from "./src/api";
import { credentialsFromSecrets, defaultPreferences, emptySecrets, hydrateManualPlugins, loadChats, loadManualPlugins, loadPreferences, loadSecrets, saveChats, saveManualPlugins, savePreferences, saveSingleSecret, testSecureStorage, type AiMode, type Chat, type Preferences, type SecretState } from "./src/storage";
import { CONNECTOR_CATALOG, CONNECTOR_CATEGORIES } from "./src/connectorCatalog";
import { buildPersonalContext, loadCustomInstructions, saveCustomInstructions } from "./src/userProfile";
import AppSuggestionsScreen from "./src/AppSuggestionsScreen";
import HomeScreen from "./src/HomeScreen";
import SemanticControlPanel from "./src/SemanticControlPanel";
import PhoneAgentPanel from "./src/PhoneAgentPanel";
import { isDeviceControlEnabled, openDeviceControlSettings } from "./src/deviceControl";

const personas = ["General Assistant", "Autonomous Agent", "Senior Coder", "Researcher"];
const AI_MODES: Array<{ id: AiMode; title: string; subtitle: string; requirement: string }> = [
  { id: "level_1_assistant", title: "Online Assistant", subtitle: "Fast chat with your selected provider", requirement: "Save an OpenAI, Gemini or Groq key in Settings." },
  { id: "level_2_agent", title: "Online Agent", subtitle: "Backend tools with approval and verification", requirement: "Save a trusted HTTPS backend URL and secret in Settings." },
];
const colors = { bg: "#080d1c", panel: "#111a2e", panel2: "#172440", text: "#f4f7ff", muted: "#94a8c7", accent: "#67e8f9", purple: "#a78bfa", danger: "#fb7185", green: "#6ee7b7" };
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const connectorIconFor = (id: string, name: string): string => { const icons: Record<string, string> = { groq: 'G', openai: '◎', gemini: '✦', google: 'G', github: '⌘', 'custom-rest': 'API', youtube: '▶', gmail: '✉', chrome: '◉', whatsapp: '◔', instagram: '◎', drive: '△', maps: '⌖', calendar: '▦', chatgpt: '◎', 'gemini-app': '✦', spotify: '♫', slack: '✳', settings: '⚙', tiktok: '♪', facebook: 'f', messenger: 'ϟ', x: '𝕏', linkedin: 'in', reddit: '●', pinterest: 'P', snapchat: '◐', telegram: '➤', discord: '◉', outlook: 'O', onedrive: '☁', teams: 'T', zoom: 'Z', notion: 'N', trello: '▤', asana: 'A', todoist: '✓', dropbox: '◇', onenote: 'N', gitlab: '◆', bitbucket: '◆', vercel: '▲', supabase: 'S', figma: '◈', canva: 'C', netflix: 'N', twitch: '▣', 'prime-video': '▶', daraz: 'D', amazon: 'a', 'microsoft-copilot': '✧', perplexity: 'P', claude: 'C' }; return icons[id] ?? name.slice(0, 1).toUpperCase(); };

function AppContent() {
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
  const [historyVisible, setHistoryVisible] = useState(false);
  const [settingsInitialSection, setSettingsInitialSection] = useState("Overview");
  useSpeechRecognitionEvent("result", event => { const transcript = event.results?.[0]?.transcript?.trim(); if (transcript) setInput(current => current ? `${current} ${transcript}` : transcript); });

  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => {
      if (state !== "active") { /* No background agent work is registered in online-only mode. */ }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => { void (async () => { setPrefs(await loadPreferences()); const savedPlugins = await loadManualPlugins(); try { setSecrets({ ...emptySecrets, ...(await loadSecrets()) }); setPlugins(await hydrateManualPlugins(savedPlugins)); } catch (error) { setSecrets(emptySecrets); setPlugins(savedPlugins); setSettingsStatus({ kind: "error", message: error instanceof Error ? error.message : "Secure credential storage is unavailable; credentials were not loaded." }); } const saved = await loadChats(); setChats(saved); const fresh: Chat = { id: uid(), title: "New chat", messages: [], pinned: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }; setChats(current => [fresh, ...current]); setActiveChatId(fresh.id); })(); }, []);
  useEffect(() => { if (chats.length) void saveChats(chats); }, [chats]);

  const config = useMemo<AgentConfig>(() => ({ baseUrl: prefs.backendUrl, backendSecret: secrets.backendSecret || undefined, credentials: credentialsFromSecrets(secrets, prefs.models), githubToken: secrets.github || undefined, webhookAllowlist: prefs.webhookAllowlist, manualPlugins: plugins }), [prefs, secrets, plugins]);
  const saveProviderCredential = async (provider: Provider, apiKey: string, nextPrefs: Preferences) => {
    setSettingsStatus(undefined);
    try {
      await savePreferences(nextPrefs);
      await saveSingleSecret(provider, apiKey);
      setPrefs(nextPrefs);
      setSecrets(current => ({ ...current, [provider]: apiKey.trim() }));
      setSettingsStatus({ kind: "success", message: provider.toUpperCase() + " key saved in Android SecureStore. Run Test Key to verify the provider accepts it." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Provider credential could not be saved.";
      setSettingsStatus({ kind: "error", message });
      throw error;
    }
  };
  const saveSettings = async (nextPrefs: Preferences, nextSecrets: SecretState) => {
    setSettingsStatus(undefined);
    try {
      await savePreferences(nextPrefs);
      setPrefs(nextPrefs);
    } catch (error) {
      setSettingsStatus({ kind: "error", message: error instanceof Error ? `Preferences could not be saved: ${error.message}` : "Preferences could not be saved." });
      return;
    }
    const saved: Partial<SecretState> = {};
    const failed: string[] = [];
    for (const key of ["openai", "gemini", "groq", "github", "backendSecret"] as const) {
      try {
        await saveSingleSecret(key, nextSecrets[key]);
        saved[key] = nextSecrets[key].trim();
      } catch (error) {
        failed.push(`${key.toUpperCase()}: ${error instanceof Error ? error.message : "SecureStore write failed"}`);
      }
    }
    setSecrets(current => ({ ...current, ...saved }));
    if (failed.length) {
      setSettingsStatus({ kind: "error", message: `Saved ${Object.keys(saved).length}/5 credential slots. Failed: ${failed.join(" | ")}` });
    } else {
      setSettingsStatus({ kind: "success", message: "All preferences and five credential slots were saved and read-back verified in Android SecureStore." });
    }
  };
  const startVoiceInput = async () => {
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) throw new Error("Microphone and speech-recognition permission is required.");
      ExpoSpeechRecognitionModule.start({ lang: "en-US", interimResults: false, continuous: false });
    } catch (error) { Alert.alert("Voice input unavailable", error instanceof Error ? error.message : "Speech recognition could not start."); }
  };
  const testBackend = async (url: string, backendSecret: string) => {
    setBackendStatus(undefined);
    try {
      const result = await checkBackendHealth(url, backendSecret);
      setBackendStatus({ kind: "success", message: `Backend connected and secret verified: ${result.service ?? "agent API"}.` });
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
      if (prefs.backendUrl.trim()) await inspectFile(config, attachment);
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
      const userContext = buildPersonalContext(await loadCustomInstructions());
      if (!secrets[prefs.provider]) throw new Error(`Save your ${prefs.provider.toUpperCase()} API key in Settings before sending a message.`);
      {
        await streamChat(config, { messages: [...(activeChat?.messages ?? []).map(message => ({ role: message.role, content: message.content })), { role: "user", content: text || "Please analyze the attached files." }], provider: prefs.provider, systemPrompt: `You are Salman Assistant. Be accurate, transparent about uncertainty, and never claim an action happened without evidence.\n\n${userContext}`, attachments }, event => {
          if (event.type === "token") updateChat(chatItem => ({ ...chatItem, messages: chatItem.messages.map(message => message.id === assistantId ? { ...message, content: message.content + (event.text ?? "") } : message) }));
          if (event.type === "error") updateChat(chatItem => ({ ...chatItem, messages: chatItem.messages.map(message => message.id === assistantId ? { ...message, content: "Error: " + (event.error ?? "stream failed") } : message) }));
        });
      }
    } catch (error) { updateChat(chatItem => ({ ...chatItem, messages: chatItem.messages.map(message => message.id === assistantId ? { ...message, content: "Error: " + (error instanceof Error ? error.message : "Request failed") } : message) })); }
    setAttachments([]); setBusy(false);
  };

  const startAgent = async () => {
    if (!agentGoal.trim() || busy) return;
    setBusy(true);
    setAgentEvents([]);
    setApproval(undefined);
    let userContext: string;
    try {
      userContext = buildPersonalContext(await loadCustomInstructions());
    } catch (error) {
      setAgentEvents([{ type: "error", data: error instanceof Error ? error.message : "Could not load assistant instructions." }]);
      setBusy(false);
      return;
    }
    if (!prefs.backendUrl.trim() || !secrets.backendSecret.trim()) {
      setAgentEvents([{ type: "setup_required", data: "Agent runtime is not configured. Add the HTTPS backend URL and matching backend shared secret in Settings → Agent & Backend." }]);
      setBusy(false);
      return;
    }
    if (!secrets[prefs.provider].trim()) {
      setAgentEvents([{ type: "setup_required", data: "The selected " + prefs.provider.toUpperCase() + " API key is missing. Save and test a provider key in Settings → AI Providers." }]);
      setBusy(false);
      return;
    }
    try {
      setAgentEvents([{ type: "backend_check", data: "Checking backend authentication and health…" }]);
      await checkBackendHealth(prefs.backendUrl, secrets.backendSecret);
      await runAgent(config, `${userContext}\n\nUser task: ${agentGoal}`, event => {
        setAgentEvents(current => [...current, event]);
        if (event.type === "approval_required") {
          const data = event.data as any;
          setApproval({ id: data.id, token: data.approvalToken, action: data.action, reason: data.reason, expiresAt: data.expiresAt });
        }
      }, [], prefs.provider);
    } catch (error) {
      setAgentEvents(current => [...current, { type: "error", data: error instanceof Error ? error.message : "Agent failed" }]);
    } finally {
      setBusy(false);
    }
  };
  const approve = async () => { if (!approval) return; try { const result = await approveAgentAction(config, approval.id, approval.token); setApproval(undefined); setBusy(true); await runAgent(config, `${buildPersonalContext()}\n\nUser task: ${agentGoal}`, event => setAgentEvents(current => [...current, event]), [result.approvalGrant], prefs.provider); } catch (error) { Alert.alert("Approval failed", error instanceof Error ? error.message : "Could not approve action"); } finally { setBusy(false); } };
  const toggleBookmark = (messageId: string) => updateChat(chatItem => ({ ...chatItem, messages: chatItem.messages.map(message => message.id === messageId ? { ...message, bookmarked: !message.bookmarked } : message) }));
  const togglePin = (chatId: string) => setChats(current => current.map(chatItem => chatItem.id === chatId ? { ...chatItem, pinned: !chatItem.pinned } : chatItem));

  return <SafeAreaView style={styles.safe}><StatusBar style="light" /><View style={styles.container}>{tab === "chat" && <HomeScreen activeChat={activeChat} history={chats.filter(item => item.id !== activeChatId)} openHistory={() => setHistoryVisible(true)} input={input} setInput={setInput} send={send} onVoice={startVoiceInput} onSpeak={(text: string) => Speech.speak(text, { language: "en-US", rate: 0.95 })} busy={busy} pickAttachment={pickAttachment} attachments={attachments} removeAttachment={(name: string) => setAttachments(current => current.filter(file => file.name !== name))} toggleBookmark={toggleBookmark} newChat={newChat} backendConfigured={Boolean(prefs.backendUrl.trim())} providerConfigured={Boolean(secrets[prefs.provider])} mode={prefs.mode} modes={AI_MODES} setMode={(mode: AiMode) => { const next = { ...prefs, mode }; setPrefs(next); void savePreferences(next); }} provider={prefs.provider} setProvider={(provider: Provider) => { const next = { ...prefs, provider }; setPrefs(next); void savePreferences(next); }} persona={prefs.persona} setPersona={(persona: string) => { const next = { ...prefs, persona }; setPrefs(next); void savePreferences(next); }} />} {tab === "suggestions" && <AppSuggestionsScreen onBack={() => setTab("chat")} onChoose={(prompt: string) => { setInput(prompt); setTab("chat"); }} />}{tab === "agent" && <AgentScreen goal={agentGoal} setGoal={setAgentGoal} start={startAgent} events={agentEvents} onOpenSettings={() => { setSettingsInitialSection("Agent & Backend"); setTab("settings"); }} onOpenDeviceAccess={() => { setSettingsInitialSection("Device Access"); setTab("settings"); }} busy={busy} backendConfigured={Boolean(prefs.backendUrl.trim() && secrets.backendSecret.trim())} providerConfigured={Boolean(secrets[prefs.provider].trim())} phoneConfig={{ ...config, baseUrl: "" }} provider={prefs.provider} />} {tab === "library" && <WorkspaceScreen repos={workspaceRepos} repo={workspaceRepo} branch={workspaceBranch} tree={workspaceTree} path={workspacePath} content={workspaceContent} status={workspaceStatus} loadRepos={loadWorkspaceRepos} onOpenSettings={() => setTab("settings")} selectRepo={loadWorkspaceTree} openFile={openWorkspaceFile} setContent={setWorkspaceContent} commit={commitWorkspaceFile} />} {tab === "connectors" && <ConnectorsScreen plugins={plugins} secrets={secrets} status={pluginStatus} onSave={savePlugin} onRemove={removePlugin} onTest={testPlugin} onOpenSettings={() => setTab("settings")} onOpenPhoneControl={() => { setSettingsInitialSection("Device Access"); setTab("settings"); }} />} {tab === "settings" && <SettingsScreen prefs={prefs} secrets={secrets} status={settingsStatus} backendStatus={backendStatus} onTestBackend={testBackend} onSave={saveSettings} onSaveProvider={saveProviderCredential} initialSection={settingsInitialSection} />}</View><View style={styles.nav} accessibilityRole="tablist">{([["chat", "💬", "Home"], ["suggestions", "✨", "Ideas"], ["agent", "⚡", "Agent"], ["library", "🗂️", "Work"], ["connectors", "🔌", "Apps"], ["settings", "⚙️", "Settings"]] as const).map(([key, glyph, label]) => <Pressable key={key} style={[styles.navItem, tab === key && styles.navActive]} onPress={() => setTab(key)}><Text style={[styles.navGlyph, tab === key && styles.navGlyphActive]}>{glyph}</Text><Text style={[styles.navText, tab === key && styles.navTextActive]}>{label}</Text></Pressable>)}</View><Modal visible={!!approval} transparent animationType="fade"><View style={styles.modalBackdrop}><View style={styles.modal}><Text style={styles.modalTitle}>Approval required</Text><Text style={styles.modalAction}>{approval?.action}</Text><Text style={styles.muted}>{approval?.reason}</Text><Text style={styles.warning}>This approval token expires in 10 minutes and can only be used once.</Text><View style={styles.row}><Pressable style={styles.secondaryButton} onPress={() => setApproval(undefined)}><Text style={styles.buttonText}>Reject</Text></Pressable><Pressable style={styles.primaryButton} onPress={() => void approve()}><Text style={styles.buttonText}>Approve</Text></Pressable></View></View></View></Modal><Modal visible={historyVisible} transparent animationType="slide" onRequestClose={() => setHistoryVisible(false)}><View style={styles.modalBackdrop}><View style={styles.historySheet}><View style={styles.historyHeader}><Text style={styles.modalTitle}>Chat history</Text><Pressable onPress={() => setHistoryVisible(false)}><Text style={styles.accentText}>Close</Text></Pressable></View><Pressable style={styles.primaryButtonWide} onPress={newChat}><Text style={styles.buttonText}>＋ New chat</Text></Pressable><FlatList data={chats.filter(item => item.id !== activeChatId)} keyExtractor={item => item.id} ListEmptyComponent={<Text style={styles.muted}>No previous conversations yet.</Text>} renderItem={({item}) => <Pressable style={styles.historyItem} onPress={() => { setActiveChatId(item.id); setHistoryVisible(false); setTab("chat"); }}><Text style={styles.messageText} numberOfLines={1}>{item.title || "New chat"}</Text><Text style={styles.muted} numberOfLines={1}>{item.messages[item.messages.length - 1]?.content || "No messages"}</Text></Pressable>} /></View></View></Modal></SafeAreaView>;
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
function ChatScreen(props: any) { const activeMode = props.modes.find((item: any) => item.id === props.mode) ?? props.modes[0]; return <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}><View style={styles.header}><View><Text style={styles.title}>Salman Ka Bot</Text><Text style={styles.muted}>{props.backendConfigured ? "Agent backend URL saved" : props.providerConfigured ? "Direct AI chat · backend optional" : "Online-first · save a provider key to chat"}</Text></View><View style={styles.headerActions}><Pressable onPress={props.openHistory} style={styles.iconButton}><Text style={styles.iconButtonText}>•••</Text></Pressable><Pressable onPress={props.newChat} style={styles.smallButton}><Text style={styles.buttonText}>＋</Text></Pressable></View></View><View style={styles.modePanel}><Text style={styles.modeHeading}>ONLINE MODE</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modeScroller}>{props.modes.map((mode: any) => <Pressable key={mode.id} style={[styles.modeCard, props.mode === mode.id && styles.modeCardActive]} onPress={() => props.setMode(mode.id)}><Text style={styles.modeCardTitle}>{mode.title}</Text><Text style={styles.modeCardSubtitle}>{mode.subtitle}</Text></Pressable>)}</ScrollView><Text style={styles.modeStatus}>{activeMode.requirement}</Text></View><ScrollView style={styles.flex} contentContainerStyle={styles.messages}>{!props.activeChat?.messages.length && <View style={styles.empty}><SalmanMascot /><Text style={styles.emptyTitle}>Hi, I am Salman</Text><Text style={styles.muted}>Your personal assistant. What shall we do today?</Text><View style={styles.suggestionGrid}>{["Open an app on my phone","Explain a photo or document","Help me write something","Plan my day","Find a coding error","Search the web"].map(item => <Pressable key={item} style={styles.suggestion} onPress={() => props.setInput(item)}><Text style={styles.suggestionText}>{item}</Text></Pressable>)}</View></View>}{props.activeChat?.messages.map((message: any) => <View key={message.id} style={[styles.bubble, message.role === "user" ? styles.userBubble : styles.assistantBubble]}><Text style={styles.bubbleRole}>{message.role === "user" ? "You" : "Assistant"}</Text><Text style={styles.messageText}>{message.content || (props.busy ? "Thinking…" : "")}</Text>{message.role === "assistant" && <Pressable onPress={() => props.toggleBookmark(message.id)}><Text style={styles.bookmark}>{message.bookmarked ? "★ Bookmarked" : "☆ Bookmark"}</Text></Pressable>}</View>)}</ScrollView><View style={styles.composer}><View style={styles.selectorRow}><Pressable style={styles.chip} onPress={props.onVoice}><Text style={styles.chipText}>🎙 Voice</Text></Pressable>{props.history?.flatMap((chat: Chat) => chat.messages).filter((message: any) => message.role === "assistant").slice(-1).map((message: any) => <Pressable key={message.id} style={styles.chip} onPress={() => props.onSpeak(message.content)}><Text style={styles.chipText}>🔊 Read reply</Text></Pressable>)}</View>{props.backendConfigured && <View style={styles.selectorRow}>{(["openai", "gemini", "groq"] as Provider[]).map((provider: Provider) => <Pressable key={provider} style={[styles.chip, props.provider === provider && styles.chipActive]} onPress={() => props.setProvider(provider)}><Text style={styles.chipText}>{provider}</Text></Pressable>)}</View>}<View style={styles.selectorRow}>{["General Assistant", "Autonomous Agent", "Senior Coder", "Researcher"].map((persona: string) => <Pressable key={persona} style={[styles.chip, props.persona === persona && styles.chipActive]} onPress={() => props.setPersona(persona)}><Text style={styles.chipText}>{persona}</Text></Pressable>)}</View>{props.attachments.length > 0 && <ScrollView horizontal>{props.attachments.map((file: Attachment) => <Pressable key={file.name} style={styles.attachment} onPress={() => props.removeAttachment(file.name)}><Text style={styles.attachmentText}>{file.name} ×</Text></Pressable>)}</ScrollView>}<View style={styles.inputRow}><Pressable style={styles.attachButton} onPress={() => void props.pickAttachment()}><Text style={styles.buttonText}>＋</Text></Pressable><TextInput style={styles.input} value={props.input} onChangeText={props.setInput} placeholder="Message Salman Assistant…" placeholderTextColor={colors.muted} multiline /><Pressable style={styles.primaryButton} onPress={() => void props.send()} disabled={props.busy}><Text style={styles.buttonText}>{props.busy ? "…" : "Send"}</Text></Pressable></View></View></KeyboardAvoidingView>; }

function AgentScreen({ goal, setGoal, start, events, onOpenSettings, onOpenDeviceAccess, busy, backendConfigured, providerConfigured, phoneConfig, provider }: { goal: string; setGoal: (value: string) => void; start: () => void; events: AgentEvent[]; onOpenSettings: () => void; onOpenDeviceAccess: () => void; busy: boolean; backendConfigured: boolean; providerConfigured: boolean; phoneConfig: AgentConfig; provider: Provider }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const latest = events.length ? events[events.length - 1] : undefined;
  const failed = events.some(event => event.type === "error");
  const status = busy ? "EXECUTING" : failed ? "NEEDS ATTENTION" : events.length ? "TASK UPDATE" : "STANDBY";
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const presets = [
    { icon: "⌕", title: "Research", prompt: "Research this topic using reliable sources, compare the findings and prepare a concise report." },
    { icon: "⌘", title: "Developer", prompt: "Inspect my connected GitHub repository, identify the highest-priority issue and propose a tested fix." },
    { icon: "▣", title: "Phone operator", prompt: "Open the app I specify on my phone, inspect the visible screen and ask before consequential actions." },
    { icon: "✉", title: "Workspace", prompt: "Review my connected Gmail and Drive data and summarize the relevant items without sending or changing anything." },
    { icon: "▤", title: "Documents", prompt: "Analyze the document I provide, extract key information and create a structured summary." },
    { icon: "⚙", title: "Automation", prompt: "Break this workflow into steps, check available integrations and execute only supported actions with verification." }
  ];
  return <View style={styles.flex}><ScrollView style={styles.flex} contentContainerStyle={styles.agentPage} keyboardShouldPersistTaps="handled">
    <View style={styles.agentHero}>
      <View style={styles.agentHeroTop}>
        <Animated.View style={[styles.agentCore,{transform:[{scale}]}]}><View style={styles.agentCoreInner}><Text style={styles.agentCoreGlyph}>✦</Text></View></Animated.View>
        <View style={styles.flex}><Text style={styles.title}>Agent Command</Text><Text style={styles.muted}>Task orchestration · tools · device operator</Text><View style={styles.agentStatusLine}><View style={[styles.agentStatusDot,{backgroundColor:busy?colors.accent:failed?colors.danger:colors.green}]}/><Text style={styles.agentStatusText}>{status}</Text></View></View>
      </View>
      <View style={styles.agentHealthRow}><View style={styles.agentHealthItem}><Text style={styles.agentHealthValue}>{providerConfigured?"READY":"SETUP"}</Text><Text style={styles.agentHealthLabel}>AI provider</Text></View><View style={styles.agentHealthItem}><Text style={styles.agentHealthValue}>{backendConfigured?"LINKED":"MISSING"}</Text><Text style={styles.agentHealthLabel}>Agent backend</Text></View><View style={styles.agentHealthItem}><Text style={styles.agentHealthValue}>USER</Text><Text style={styles.agentHealthLabel}>Approval owner</Text></View></View>
    </View>
    <PhoneAgentPanel config={phoneConfig} provider={provider} />
    <View style={styles.agentSectionHeader}><Text style={styles.section}>Choose a workflow</Text><Text style={styles.muted}>Tap to prepare a task</Text></View>
    <View style={styles.agentPresetGrid}>{presets.map(item=><Pressable key={item.title} style={styles.agentPreset} onPress={()=>setGoal(item.prompt)}><Text style={styles.agentPresetIcon}>{item.icon}</Text><Text style={styles.agentPresetTitle}>{item.title}</Text><Text style={styles.muted} numberOfLines={2}>{item.prompt}</Text></Pressable>)}</View>
    <View style={styles.connectorCard}>
      <View style={styles.agentSectionHeader}><Text style={styles.section}>Task brief</Text><Text style={styles.charHint}>{goal.length}/1200</Text></View>
      <TextInput style={styles.agentInput} value={goal} onChangeText={setGoal} placeholder="Describe the outcome. Salman will check available tools before acting." placeholderTextColor={colors.muted} multiline maxLength={1200}/>
      <Pressable style={styles.primaryButtonWide} onPress={() => void start()} disabled={busy || !goal.trim()}><Text style={styles.buttonText}>{busy ? "Agent is working…" : "✦  Plan and execute"}</Text></Pressable>
      <View style={styles.settingsActions}><Pressable style={styles.secondaryButton} onPress={onOpenSettings}><Text style={styles.buttonText}>Configure runtime</Text></Pressable><Pressable style={styles.secondaryButton} onPress={onOpenDeviceAccess}><Text style={styles.buttonText}>Device access</Text></Pressable></View>
    </View>
    <View style={styles.agentSectionHeader}><Text style={styles.section}>Execution timeline</Text><Text style={styles.muted}>{events.length} events</Text></View>
    {events.length === 0 ? <View style={styles.agentEmpty}><Text style={styles.agentEmptyGlyph}>◌</Text><Text style={styles.emptyTitle}>Ready for a task</Text><Text style={styles.muted}>The agent verifies its backend before starting. Actions that affect accounts or other people require approval.</Text></View> : <View style={styles.events}>{events.map((event,index)=><View key={String(event.stepId??index)+"-"+event.type} style={styles.agentTimelineRow}><View style={styles.agentTimelineRail}><View style={[styles.agentTimelineDot,{backgroundColor:event.type==="error"?colors.danger:event.type==="approval_required"?colors.purple:colors.accent}]}/>{index!==events.length-1?<View style={styles.agentTimelineLine}/>:null}</View><View style={styles.agentTimelineCard}><Text style={[styles.eventType,event.type==="error"?{color:colors.danger}:event.type==="approval_required"?{color:colors.purple}:{color:colors.accent}]}>{event.type.replace(/_/g," ")}</Text><Text style={styles.messageText}>{typeof event.data==="string"?event.data:JSON.stringify(event.data)}</Text>{event.type==="setup_required"&&<Pressable style={styles.secondaryButton} onPress={onOpenSettings}><Text style={styles.buttonText}>Open setup</Text></Pressable>}</View></View>)}</View>}
    {latest?.type==="error"?<Text style={styles.warning}>The latest task did not complete successfully. Review the error above before retrying.</Text>:null}
    <View style={styles.connectorCard}><Text style={styles.section}>Phone operator</Text><Text style={styles.muted}>Accessibility-based screen reading and semantic controls run in the foreground. Android keeps final permission control. The operator cannot bypass app security, OTPs or CAPTCHA.</Text><SemanticControlPanel/></View>
  </ScrollView></View>;
}
function WorkspaceScreen({ repos, repo, branch, tree, path, content, status, loadRepos, onOpenSettings, selectRepo, openFile, setContent, commit }: any) {
  return <ScrollView style={styles.flex} contentContainerStyle={styles.workspace}><View style={styles.header}><View style={styles.flex}><Text style={styles.title}>Workspace</Text><Text style={styles.muted}>GitHub files and online workspace tools, in one place.</Text></View><Pressable style={styles.smallButton} onPress={() => void loadRepos()}><Text style={styles.buttonText}>Sync</Text></Pressable></View><View style={styles.workspaceQuickRow}><Pressable style={styles.quickCard} onPress={onOpenSettings}><Text style={styles.quickIcon}>GH</Text><View style={styles.flex}><Text style={styles.messageText}>Connect GitHub</Text><Text style={styles.muted}>{repos.length ? "Repository access is ready" : "Open Settings to add token"}</Text></View></Pressable><Pressable style={styles.quickCard} onPress={onOpenSettings}><Text style={styles.quickIcon}>AI</Text><View style={styles.flex}><Text style={styles.messageText}>Online provider</Text><Text style={styles.muted}>Keys and backend setup</Text></View></Pressable></View>{status ? <Text style={styles.workspaceStatus}>{status}</Text> : null}{!repo && <><Text style={styles.section}>Repositories</Text>{repos.length ? repos.map((item: GithubRepository) => <Pressable key={item.id} style={styles.repoCard} onPress={() => void selectRepo(item)}><View style={styles.flex}><Text style={styles.messageText}>{item.full_name}</Text><Text style={styles.muted}>{item.private ? "Private" : "Public"} · default branch {item.default_branch ?? "main"}</Text></View><Text style={styles.accentText}>Open</Text></Pressable>) : <View style={styles.emptyWorkspace}><Text style={styles.emptyTitle}>No repository connected</Text><Text style={styles.muted}>Use Connect GitHub above. The token is stored securely on this device.</Text></View>}</>}{repo && <><View style={styles.repoHeader}><View style={styles.flex}><Text style={styles.section}>{repo.full_name}</Text><Text style={styles.muted}>Branch: {branch}</Text></View><Pressable style={styles.secondaryButton} onPress={() => void loadRepos()}><Text style={styles.buttonText}>Change repo</Text></Pressable></View><View style={styles.workspaceColumns}><View style={styles.fileList}>{tree.map((entry: GithubTreeEntry) => <Pressable key={entry.path} style={[styles.fileRow, path === entry.path && styles.fileRowActive]} onPress={() => void openFile(entry.path)}><Text style={styles.fileText}>{entry.path}</Text></Pressable>)}</View><View style={styles.editor}><Text style={styles.label}>{path || "Select a file"}</Text><TextInput style={styles.editorInput} value={content} onChangeText={setContent} multiline editable={!!path} textAlignVertical="top" placeholder="Choose a file from the repository tree" placeholderTextColor={colors.muted} /><Pressable style={styles.primaryButtonWide} disabled={!path} onPress={() => Alert.alert("Commit to GitHub", `Commit changes to ${path} on ${branch}?`, [{ text: "Cancel", style: "cancel" }, { text: "Commit", onPress: () => void commit() }])}><Text style={styles.buttonText}>Commit file</Text></Pressable></View></View></>}</ScrollView>;
}
function ConnectorMarketplace({ secrets, onOpenSettings, onAddManual, onOpenPhoneControl }: { secrets: SecretState; onOpenSettings: () => void; onAddManual: () => void; onOpenPhoneControl: () => void }) {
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
      const stateLabel = credentialSaved ? "Credential saved · test required" : item.auth === "Android UI" ? "Phone UI only" : item.status === "ready" ? "Adapter available" : "Not integrated";
      const stateColor = credentialSaved ? colors.accent : item.status === "ready" ? colors.accent : colors.muted;
      const setup = () => {
        if (item.auth === "Android UI") { onOpenPhoneControl(); return; }
        if (["openai", "gemini", "groq", "github"].includes(item.id)) { onOpenSettings(); return; }
        if (item.id === "custom-rest") { onAddManual(); return; }
        Alert.alert(item.name, "This connector is catalogued but its official OAuth/API integration is not implemented in this build. It is not connected and cannot execute tasks.");
      };
      return <View key={item.id} style={styles.marketplaceCard}>
        <View style={styles.marketplaceCardHeader}><View style={styles.connectorIcon}><Text style={styles.connectorIconText}>{connectorIconFor(item.id, item.name)}</Text></View><View style={styles.flex}><Text style={styles.messageText}>{item.name}</Text><Text style={styles.muted}>{item.category} · {item.auth}</Text></View><Text style={[styles.connectorState, { color: stateColor }]}>{stateLabel}</Text></View>
        <Text style={styles.muted}>{item.description}</Text><Text style={styles.capabilityText}>{item.capabilities.join(" · ")}</Text>
        <Pressable style={styles.secondaryButton} onPress={setup}><Text style={styles.buttonText}>{item.id === "custom-rest" ? "Add connector" : item.auth === "Android UI" ? "Open phone controls" : ["openai", "gemini", "groq", "github"].includes(item.id) ? "Open credential settings" : "Integration details"}</Text></Pressable>
      </View>;
    })}
  </View>;
}
function ConnectorsScreen({ plugins, secrets, status, onSave, onRemove, onTest, onOpenSettings, onOpenPhoneControl }: { plugins: ManualPlugin[]; secrets: SecretState; status: string; onSave: (plugin: ManualPlugin) => Promise<void>; onRemove: (id: string) => Promise<void>; onTest: (plugin: ManualPlugin) => Promise<void>; onOpenSettings: () => void; onOpenPhoneControl: () => void }) {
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
    <ConnectorMarketplace secrets={secrets} onOpenSettings={onOpenSettings} onAddManual={() => setShowForm(true)} onOpenPhoneControl={onOpenPhoneControl} />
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
function GoogleWorkspaceSection({ clientId }: { clientId: string }) {
  const [status, setStatus] = useState("");
  const trimmedClientId = clientId.trim();
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    { clientId: trimmedClientId, scopes: GOOGLE_SCOPES, responseType: AuthSession.ResponseType.Code, usePKCE: true, redirectUri: AuthSession.makeRedirectUri({ scheme: "salmanagent" }), extraParams: { access_type: "offline", prompt: "consent", include_granted_scopes: "true" } },
    { authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth", tokenEndpoint: "https://oauth2.googleapis.com/token", revocationEndpoint: "https://oauth2.googleapis.com/revoke" }
  );
  useEffect(() => { void (async () => {
    if (response?.type !== "success") return;
    const code = response.params.code;
    if (!code || !request?.codeVerifier) { setStatus("Google authorization code or PKCE verifier is missing."); return; }
    try {
      const tokenResponse = await AuthSession.exchangeCodeAsync({ clientId: trimmedClientId, code, redirectUri: AuthSession.makeRedirectUri({ scheme: "salmanagent" }), extraParams: { code_verifier: request.codeVerifier } }, { tokenEndpoint: "https://oauth2.googleapis.com/token" });
      if (!tokenResponse.accessToken) throw new Error("Google token exchange returned no access token.");
      await saveGoogleAccessToken(tokenResponse.accessToken);
      setStatus("Google account connected securely. Run the Gmail + Drive test to verify access.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Google PKCE token exchange failed."); }
  })(); }, [response, request, trimmedClientId]);
  const testAccess = async () => { try { const [mail, drive] = await Promise.all([listGmailMessages(), listDriveFiles()]); setStatus(`Connected: ${mail.resultSizeEstimate} Gmail matches; ${drive.files.length} Drive files loaded.`); } catch (error) { setStatus(error instanceof Error ? error.message : "Google API test failed."); } };
  return <View><Text style={styles.section}>Google Workspace OAuth</Text><Text style={styles.muted}>Requires a Google Cloud OAuth client ID, Gmail API and Drive API. Read-only scopes only.</Text><><Pressable style={styles.secondaryButton} disabled={!request} onPress={() => void promptAsync()}><Text style={styles.buttonText}>Connect Google account</Text></Pressable><Pressable style={styles.secondaryButton} onPress={() => void testAccess()}><Text style={styles.buttonText}>Test Gmail + Drive access</Text></Pressable></>{status ? <Text style={styles.saveStatus}>{status}</Text> : null}</View>;
}
function SettingsScreen({ prefs, secrets, status, backendStatus, onTestBackend, onSave, onSaveProvider, initialSection }: { prefs: Preferences; secrets: SecretState; status?: { kind: "success" | "error"; message: string }; backendStatus?: { kind: "success" | "error"; message: string }; onTestBackend: (url: string, backendSecret: string) => Promise<void>; onSave: (prefs: Preferences, secrets: SecretState) => Promise<void>; onSaveProvider: (provider: Provider, apiKey: string, prefs: Preferences) => Promise<void>; initialSection: string }) {
  const [draftPrefs, setDraftPrefs] = useState(prefs);
  const [draftSecrets, setDraftSecrets] = useState(secrets);
  const [customInstructions, setCustomInstructions] = useState("");
  const [customInstructionsStatus, setCustomInstructionsStatus] = useState("");
  const [section, setSection] = useState(initialSection);
  const [search, setSearch] = useState("");
  const [providerStatus, setProviderStatus] = useState<Partial<Record<Provider, string>>>({});
  const [secureStatus, setSecureStatus] = useState("");
  const [accessStatus, setAccessStatus] = useState("Checking Android Accessibility service…");
  const [showKeys, setShowKeys] = useState(false);
  const sections = [
    { id: "Overview", icon: "⌂", subtitle: "Account and system status" },
    { id: "AI Providers", icon: "✧", subtitle: "Groq, OpenAI and Gemini" },
    { id: "Agent & Backend", icon: "⚡", subtitle: "Agent runtime and server" },
    { id: "Device Access", icon: "▣", subtitle: "Phone permissions and controls" },
    { id: "Connections", icon: "⛓", subtitle: "Google, GitHub and connectors" },
    { id: "Privacy & Memory", icon: "◈", subtitle: "Instructions and local data" },
    { id: "Diagnostics", icon: "⌁", subtitle: "Secure storage and app health" }
  ];
  useEffect(() => { void loadCustomInstructions().then(setCustomInstructions); }, []);
  useEffect(() => { setDraftPrefs(prefs); }, [prefs]);
  useEffect(() => { setSection(initialSection); }, [initialSection]);
  useEffect(() => { setDraftSecrets(secrets); }, [secrets]);
  useEffect(() => { void refreshAccess(); }, []);
  const setSecret = (key: keyof SecretState, value: string) => setDraftSecrets(current => ({ ...current, [key]: value }));
  const openLink = (url: string) => { void Linking.openURL(url).catch(() => Alert.alert("Could not open link", "Check your internet connection and try again.")); };
  const refreshAccess = async () => {
    try { setAccessStatus(await isDeviceControlEnabled() ? "Accessibility service is enabled" : "Accessibility service is not enabled"); }
    catch (error) { setAccessStatus(error instanceof Error ? error.message : "Could not read Accessibility status"); }
  };
  const save = async (label: string) => {
    await onSave(draftPrefs, draftSecrets);
    setProviderStatus(current => ({ ...current, [label as Provider]: "Saved. Check the secure-storage status below." }));
  };
  const testProvider = async (provider: Provider) => {
    setProviderStatus(current => ({ ...current, [provider]: "Testing API key…" }));
    try {
      const result = await validateProviderKey(provider, draftSecrets[provider]);
      setProviderStatus(current => ({ ...current, [provider]: "Verified with provider API" + (result.models === undefined ? "." : " · " + result.models + " models visible.") }));
    } catch (error) {
      setProviderStatus(current => ({ ...current, [provider]: error instanceof Error ? error.message : "Provider validation failed." }));
    }
  };
  const matches = (value: string) => !search.trim() || value.toLowerCase().includes(search.trim().toLowerCase());
  const visibleSections = sections.filter(item => matches(item.id + " " + item.subtitle));
  const heading = (title: string, subtitle: string) => <View style={styles.settingsHeading}><Text style={styles.settingsHeadingTitle}>{title}</Text><Text style={styles.muted}>{subtitle}</Text></View>;
  const card = (children: React.ReactNode) => <View style={styles.settingsCard}>{children}</View>;
  const saveButton = (label = "Save changes") => <Pressable style={styles.primaryButtonWide} onPress={() => void onSave(draftPrefs, draftSecrets)}><Text style={styles.buttonText}>{label}</Text></Pressable>;
  const providerCard = (provider: Provider, title: string, url: string, modelPlaceholder: string) => <View key={provider} style={styles.settingsSubCard}>
    <View style={styles.settingsCardHeader}><View style={styles.providerIcon}><Text style={styles.providerIconText}>{provider === "groq" ? "G" : provider === "openai" ? "◎" : "✦"}</Text></View><View style={styles.flex}><Text style={styles.messageText}>{title}</Text><Text style={styles.muted}>{draftSecrets[provider] ? (draftSecrets[provider] === secrets[provider] ? "Saved on this device · key hidden" : "Unsaved key changes") : "Not configured"}</Text></View><Pressable style={styles.linkButton} onPress={() => openLink(url)}><Text style={styles.linkText}>Get key ↗</Text></Pressable></View>
    <Text style={styles.label}>API KEY</Text>
    <TextInput style={styles.textField} value={draftSecrets[provider]} onChangeText={value => setSecret(provider, value)} secureTextEntry={!showKeys} autoCapitalize="none" autoCorrect={false} placeholder={"Paste " + provider.toUpperCase() + " key"} placeholderTextColor={colors.muted} />
    <Text style={styles.label}>MODEL</Text>
    <TextInput style={styles.textField} value={draftPrefs.models[provider]} onChangeText={value => setDraftPrefs(current => ({ ...current, models: { ...current.models, [provider]: value } }))} autoCapitalize="none" autoCorrect={false} placeholder={modelPlaceholder} placeholderTextColor={colors.muted} />
    <View style={styles.settingsActions}><Pressable style={styles.secondaryButton} onPress={() => void onSaveProvider(provider, draftSecrets[provider], draftPrefs).catch(error => setProviderStatus(current => ({ ...current, [provider]: error instanceof Error ? error.message : "Secure save failed." })))}><Text style={styles.buttonText}>Save securely</Text></Pressable><Pressable style={styles.secondaryButton} onPress={() => void testProvider(provider)}><Text style={styles.buttonText}>Test key</Text></Pressable></View>
    {providerStatus[provider] ? <Text style={[styles.saveStatus, { color: providerStatus[provider]?.startsWith("Verified") ? colors.green : colors.muted }]}>{providerStatus[provider]}</Text> : null}
  </View>;
  return <ScrollView style={styles.flex} contentContainerStyle={styles.settingsDashboard} keyboardShouldPersistTaps="handled">
    <View style={styles.settingsHero}>
      <View style={styles.settingsHeroTop}><View style={styles.settingsHeroMark}><Text style={styles.settingsHeroMarkText}>SK</Text></View><View style={styles.flex}><Text style={styles.title}>Control Center</Text><Text style={styles.muted}>Salman Ka Bot · System configuration</Text></View><View style={styles.onlineDot}/></View>
      <TextInput style={styles.settingsSearch} value={search} onChangeText={setSearch} placeholder="Search settings and permissions" placeholderTextColor={colors.muted}/>
      <View style={styles.settingsStats}><View style={styles.settingsStat}><Text style={styles.settingsStatValue}>{draftSecrets.groq || draftSecrets.openai || draftSecrets.gemini ? "READY" : "SETUP"}</Text><Text style={styles.settingsStatLabel}>AI provider</Text></View><View style={styles.settingsStat}><Text style={styles.settingsStatValue}>{draftPrefs.backendUrl ? "SET" : "OFF"}</Text><Text style={styles.settingsStatLabel}>Agent backend</Text></View><View style={styles.settingsStat}><Text style={styles.settingsStatValue}>{accessStatus.includes("enabled") && !accessStatus.includes("not enabled") ? "ON" : "OFF"}</Text><Text style={styles.settingsStatLabel}>Phone access</Text></View></View>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.settingsTabs}>{visibleSections.map(item => <Pressable key={item.id} style={[styles.settingsTab, section === item.id && styles.settingsTabActive]} onPress={() => setSection(item.id)}><Text style={[styles.settingsTabIcon, section === item.id && styles.settingsTabTextActive]}>{item.icon}</Text><Text style={[styles.settingsTabText, section === item.id && styles.settingsTabTextActive]}>{item.id}</Text></Pressable>)}</ScrollView>
    {section === "Overview" && <>
      {heading("System overview", "Your account configuration at a glance")}
      <View style={styles.settingsGrid}>
        {[
          { icon: "✧", title: "AI Providers", detail: draftSecrets.groq || draftSecrets.openai || draftSecrets.gemini ? "At least one key saved in memory" : "Add a provider key", target: "AI Providers" },
          { icon: "⚡", title: "Agent runtime", detail: draftPrefs.backendUrl ? "Backend URL configured" : "Backend setup required", target: "Agent & Backend" },
          { icon: "▣", title: "Device access", detail: accessStatus, target: "Device Access" },
          { icon: "⛓", title: "Connected apps", detail: "Manage Google and GitHub access", target: "Connections" }
        ].map(item => <Pressable key={item.target} style={styles.settingsTile} onPress={() => setSection(item.target)}><Text style={styles.settingsTileIcon}>{item.icon}</Text><Text style={styles.settingsTileTitle}>{item.title}</Text><Text style={styles.muted}>{item.detail}</Text><Text style={styles.settingsTileAction}>Configure →</Text></Pressable>)}
      </View>
      {card(<><Text style={styles.section}>Quick actions</Text><View style={styles.settingsActions}><Pressable style={styles.secondaryButton} onPress={() => setSection("AI Providers")}><Text style={styles.buttonText}>Provider keys</Text></Pressable><Pressable style={styles.secondaryButton} onPress={() => setSection("Device Access")}><Text style={styles.buttonText}>Phone access</Text></Pressable></View><Pressable style={styles.secondaryButton} onPress={() => setSection("Diagnostics")}><Text style={styles.buttonText}>Run diagnostics</Text></Pressable>{saveButton("Save all settings securely")}</>)}
    </>}
    {section === "AI Providers" && <>
      {heading("AI provider accounts", "Save each key independently, then test it against the provider API")}
      {status ? <Text style={[styles.saveStatus,{color:status.kind==="success"?colors.green:colors.danger}]}>{status.message}</Text> : null}
      <View style={styles.settingsActions}><Pressable style={styles.secondaryButton} onPress={() => setShowKeys(value => !value)}><Text style={styles.buttonText}>{showKeys ? "Hide keys" : "Show keys"}</Text></Pressable><Text style={styles.muted}>Keys stay on this Android device in SecureStore.</Text></View>
      {providerCard("groq", "Groq", "https://console.groq.com/keys", "llama-3.3-70b-versatile")}
      {providerCard("openai", "OpenAI", "https://platform.openai.com/api-keys", "gpt-4o-mini")}
      {providerCard("gemini", "Google Gemini", "https://aistudio.google.com/app/apikey", "gemini-2.0-flash")}
      {card(<><Text style={styles.section}>Active provider</Text><View style={styles.selectorRow}>{(["groq", "openai", "gemini"] as const).map(provider => <Pressable key={provider} style={[styles.chip, draftPrefs.provider === provider && styles.chipActive]} onPress={() => setDraftPrefs(current => ({ ...current, provider }))}><Text style={styles.chipText}>{provider.toUpperCase()}</Text></Pressable>)}</View>{saveButton("Save active provider")}</>)}
    </>}
    {section === "Agent & Backend" && <>
      {heading("Agent runtime", "The online agent needs a reachable, authenticated HTTPS backend")}
      {card(<><Text style={styles.section}>Backend endpoint</Text><Text style={styles.label}>HTTPS BASE URL</Text><TextInput style={styles.textField} value={draftPrefs.backendUrl} onChangeText={backendUrl => setDraftPrefs(current => ({ ...current, backendUrl }))} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://your-agent-backend.example" placeholderTextColor={colors.muted}/><Text style={styles.label}>BACKEND SHARED SECRET</Text><TextInput style={styles.textField} value={draftSecrets.backendSecret} onChangeText={value => setSecret("backendSecret", value)} secureTextEntry={!showKeys} autoCapitalize="none" placeholder="Server BACKEND_SHARED_SECRET" placeholderTextColor={colors.muted}/><View style={styles.settingsActions}><Pressable style={styles.secondaryButton} onPress={() => void onSave(draftPrefs,draftSecrets)}><Text style={styles.buttonText}>Save backend</Text></Pressable><Pressable style={styles.secondaryButton} onPress={() => void onTestBackend(draftPrefs.backendUrl,draftSecrets.backendSecret)}><Text style={styles.buttonText}>Test backend</Text></Pressable></View>{backendStatus ? <Text style={[styles.saveStatus,{color:backendStatus.kind==="success"?colors.green:colors.danger}]}>{backendStatus.message}</Text> : null}<Pressable style={styles.linkButton} onPress={() => openLink("https://github.com/mrhkw/hktubepush/settings/secrets/actions")}><Text style={styles.linkText}>Open GitHub Actions secrets ↗</Text></Pressable></>)}
      {card(<><Text style={styles.section}>Agent execution policy</Text><Text style={styles.muted}>Plan → permission check → approval → execute → observe → verify. Actions that publish, send, delete, purchase or change accounts must ask first. Android phone operations require the foreground Accessibility service.</Text><View style={styles.settingsInfoRow}><Text style={styles.settingsInfoLabel}>Execution mode</Text><Text style={styles.accentText}>Online · foreground</Text></View><View style={styles.settingsInfoRow}><Text style={styles.settingsInfoLabel}>Background agent</Text><Text style={styles.muted}>Disabled by design</Text></View><View style={styles.settingsInfoRow}><Text style={styles.settingsInfoLabel}>Offline model</Text><Text style={styles.muted}>Removed</Text></View></>)}
    </>}
    {section === "Device Access" && <>
      {heading("Device Access Center", "Manage real Android permissions. Each permission remains under Android system control.")}
      {card(<><View style={styles.settingsCardHeader}><View style={styles.providerIcon}><Text style={styles.providerIconText}>▣</Text></View><View style={styles.flex}><Text style={styles.messageText}>Accessibility service</Text><Text style={styles.muted}>{accessStatus}</Text></View><View style={styles.onlineDot}/></View><Text style={styles.muted}>Allows reading visible accessibility nodes and performing approved click, focus, text-entry and scroll actions. It does not grant unrestricted access to every app or protected screen.</Text><View style={styles.settingsActions}><Pressable style={styles.secondaryButton} onPress={() => void openDeviceControlSettings()}><Text style={styles.buttonText}>Open Accessibility settings</Text></Pressable><Pressable style={styles.secondaryButton} onPress={() => void refreshAccess()}><Text style={styles.buttonText}>Refresh status</Text></Pressable></View></>)}
      {card(<><Text style={styles.section}>Android app permissions</Text><Text style={styles.muted}>Android controls camera, microphone, notifications and file access separately. Open the system permission page to grant only what you intend to use.</Text><Pressable style={styles.secondaryButton} onPress={() => void Linking.openSettings().catch(() => Alert.alert("Settings unavailable","Open Android Settings → Apps → Salman Ka Bot → Permissions."))}><Text style={styles.buttonText}>Manage app permissions</Text></Pressable><Pressable style={styles.secondaryButton} onPress={() => void ExpoSpeechRecognitionModule.requestPermissionsAsync().then(result => Alert.alert("Microphone permission",result.granted?"Microphone permission granted.":"Microphone permission was not granted.")).catch(error => Alert.alert("Permission error",error instanceof Error?error.message:"Could not request microphone permission."))}><Text style={styles.buttonText}>Request microphone permission</Text></Pressable></>)}
      {card(<><Text style={styles.section}>Live phone operator</Text><Text style={styles.muted}>Scan the current screen, inspect semantic controls and confirm each action. Android 10 does not support the newer accessibility screenshot API.</Text><SemanticControlPanel/></>)}
    </>}
    {section === "Connections" && <>
      {heading("Connected services", "Credentials and OAuth permissions for services the app can actually use")}
      {card(<><Text style={styles.section}>GitHub workspace</Text><Text style={styles.muted}>Use a fine-grained token. Repository read/write operations require the trusted backend and confirmation before commits.</Text><Pressable style={styles.linkButton} onPress={() => openLink("https://github.com/settings/personal-access-tokens/new")}><Text style={styles.linkText}>Create GitHub token ↗</Text></Pressable><TextInput style={styles.textField} value={draftSecrets.github} onChangeText={value => setSecret("github",value)} secureTextEntry={!showKeys} autoCapitalize="none" placeholder="GitHub fine-grained token" placeholderTextColor={colors.muted}/><Pressable style={styles.secondaryButton} onPress={() => void onSave(draftPrefs,draftSecrets)}><Text style={styles.buttonText}>Save GitHub token securely</Text></Pressable></>)}
      {card(<><Text style={styles.section}>Google Workspace</Text><Text style={styles.muted}>OAuth client ID for Gmail and Drive read-only access. Enable Gmail API and Drive API in Google Cloud first.</Text><Pressable style={styles.linkButton} onPress={() => openLink("https://console.cloud.google.com/apis/credentials")}><Text style={styles.linkText}>Google Cloud credentials ↗</Text></Pressable><TextInput style={styles.textField} value={draftPrefs.googleClientId} onChangeText={googleClientId => setDraftPrefs(current => ({...current,googleClientId}))} autoCapitalize="none" placeholder="Google OAuth Client ID" placeholderTextColor={colors.muted}/>{draftPrefs.googleClientId.trim() ? <GoogleWorkspaceSection clientId={draftPrefs.googleClientId}/> : null}<Pressable style={styles.secondaryButton} onPress={() => void onSave(draftPrefs,draftSecrets)}><Text style={styles.buttonText}>Save Google configuration</Text></Pressable></>)}
      {card(<><Text style={styles.section}>Manual API connectors</Text><Text style={styles.muted}>Create and test custom HTTPS REST connectors in the Apps tab. A catalog tile is not a live OAuth integration.</Text><Pressable style={styles.secondaryButton} onPress={() => Alert.alert("Connector manager","Open the Apps tab to add, test, enable or remove a custom REST connector.")}><Text style={styles.buttonText}>How connector setup works</Text></Pressable></>)}
    </>}
    {section === "Privacy & Memory" && <>
      {heading("Privacy and assistant memory", "Instructions are persistent preferences, not a place for secrets")}
      {card(<><Text style={styles.section}>Personal instructions</Text><TextInput style={[styles.textField,{minHeight:150,textAlignVertical:"top"}]} value={customInstructions} onChangeText={setCustomInstructions} multiline maxLength={4000} placeholder="Language, communication style, project priorities and working rules" placeholderTextColor={colors.muted}/><Pressable style={styles.secondaryButton} onPress={() => void saveCustomInstructions(customInstructions).then(() => setCustomInstructionsStatus("Instructions saved on this device.")).catch(error => setCustomInstructionsStatus(error instanceof Error?error.message:"Could not save instructions."))}><Text style={styles.buttonText}>Save instructions</Text></Pressable>{customInstructionsStatus ? <Text style={styles.saveStatus}>{customInstructionsStatus}</Text> : null}</>)}
      {card(<><Text style={styles.section}>Data handling</Text><Text style={styles.muted}>Provider keys, GitHub token and backend secret use Android SecureStore. Conversation history and non-secret preferences use app-private storage. Never paste passwords, OTPs or recovery codes into memory.</Text></>)}
    </>}
    {section === "Diagnostics" && <>
      {heading("Diagnostics", "Run local checks before troubleshooting provider or agent setup")}
      {card(<><Text style={styles.section}>Secure credential storage</Text><Text style={styles.muted}>Run a temporary write → read → compare → delete test against Android SecureStore. No real key is used in this test.</Text><Pressable style={styles.secondaryButton} onPress={() => { setSecureStatus("Testing secure storage…"); void testSecureStorage().then(() => setSecureStatus("SecureStore passed write/read/delete verification.")).catch(error => setSecureStatus(error instanceof Error?error.message:"SecureStore test failed.")); }}><Text style={styles.buttonText}>Test secure storage</Text></Pressable>{secureStatus ? <Text style={styles.saveStatus}>{secureStatus}</Text> : null}{status ? <Text style={[styles.saveStatus,{color:status.kind==="success"?colors.green:colors.danger}]}>{status.message}</Text> : null}</>)}
      {card(<><Text style={styles.section}>App runtime</Text><View style={styles.settingsInfoRow}><Text style={styles.settingsInfoLabel}>Platform</Text><Text style={styles.muted}>Android · online-only</Text></View><View style={styles.settingsInfoRow}><Text style={styles.settingsInfoLabel}>Local AI model</Text><Text style={styles.muted}>Not installed</Text></View><View style={styles.settingsInfoRow}><Text style={styles.settingsInfoLabel}>Native phone service</Text><Text style={styles.muted}>{accessStatus}</Text></View><Pressable style={styles.secondaryButton} onPress={() => void refreshAccess()}><Text style={styles.buttonText}>Refresh device status</Text></Pressable></>)}
    </>}
    {search.trim() && visibleSections.length === 0 ? <Text style={styles.muted}>No matching settings category.</Text> : null}
    <Text style={styles.settingsFooter}>SALMAN KA BOT · SECURE ONLINE WORKSPACE</Text>
  </ScrollView>;
}
const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.bg }, container: { flex: 1, paddingHorizontal: 16 }, flex: { flex: 1 }, header: { paddingTop: 12, paddingBottom: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, title: { color: colors.text, fontSize: 23, fontWeight: "800" }, muted: { color: colors.muted, fontSize: 13, lineHeight: 20 }, messages: { paddingVertical: 12, gap: 12 }, empty: { alignItems: "center", marginTop: 28, gap: 8, paddingBottom: 22 }, mascotWrap: { width: 142, height: 164, alignItems: "center", justifyContent: "center", marginBottom: 8 }, mascotHalo: { position: "absolute", width: 136, height: 136, borderRadius: 68, backgroundColor: "#172a50", borderWidth: 1, borderColor: "#425b91" }, mascotFace: { width: 92, height: 82, borderRadius: 30, backgroundColor: "#b9e8ff", borderWidth: 4, borderColor: "#718fc9", alignItems: "center", justifyContent: "center", marginTop: 4 }, mascotAntenna: { position: "absolute", width: 6, height: 18, borderRadius: 4, backgroundColor: colors.accent, top: -18 }, mascotEyes: { flexDirection: "row", gap: 22, marginTop: 5 }, mascotEye: { width: 9, height: 12, borderRadius: 6, backgroundColor: "#162344" }, mascotSmile: { width: 22, height: 10, borderBottomWidth: 3, borderColor: "#162344", borderRadius: 12, marginTop: 4 }, mascotCheekLeft: { position: "absolute", width: 10, height: 6, borderRadius: 6, backgroundColor: "#f39db4", left: 9, top: 47 }, mascotCheekRight: { position: "absolute", width: 10, height: 6, borderRadius: 6, backgroundColor: "#f39db4", right: 9, top: 47 }, mascotBody: { width: 80, height: 39, marginTop: -3, borderRadius: 17, backgroundColor: "#8c75e9", borderWidth: 3, borderColor: "#b9a9ff", alignItems: "center", justifyContent: "center" }, mascotSpark: { position: "absolute", color: "#fff", fontSize: 13, top: -14, right: -9 }, mascotName: { color: "white", fontSize: 9, fontWeight: "900", letterSpacing: 2 }, emptyTitle: { color: colors.text, fontWeight: "800", fontSize: 22 }, bubble: { borderRadius: 16, padding: 13, maxWidth: "94%" }, userBubble: { backgroundColor: "#25446a", alignSelf: "flex-end" }, assistantBubble: { backgroundColor: colors.panel, alignSelf: "flex-start" }, bubbleRole: { color: colors.accent, fontSize: 11, fontWeight: "800", marginBottom: 5, textTransform: "uppercase" }, messageText: { color: colors.text, fontSize: 15, lineHeight: 22 }, bookmark: { color: colors.accent, marginTop: 9, fontSize: 12 }, composer: { paddingVertical: 8, gap: 8 }, selectorRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" }, chip: { borderRadius: 14, borderWidth: 1, borderColor: "#2a3b5d", paddingHorizontal: 9, paddingVertical: 6 }, chipActive: { borderColor: colors.accent, backgroundColor: "#164151" }, chipText: { color: colors.text, fontSize: 11 }, inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 }, input: { flex: 1, minHeight: 44, maxHeight: 110, color: colors.text, backgroundColor: colors.panel, borderRadius: 15, paddingHorizontal: 13, paddingVertical: 11 }, primaryButton: { backgroundColor: "#2563eb", borderRadius: 13, paddingHorizontal: 14, paddingVertical: 12, alignItems: "center" }, primaryButtonWide: { backgroundColor: "#2563eb", borderRadius: 13, padding: 14, alignItems: "center", marginVertical: 10 }, secondaryButton: { backgroundColor: colors.panel2, borderRadius: 12, padding: 13, flex: 1, alignItems: "center" }, dangerButton: { backgroundColor: "#7f1d1d", borderRadius: 12, padding: 13, flex: 1, alignItems: "center" }, smallButton: { backgroundColor: colors.panel2, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 }, buttonText: { color: "white", fontWeight: "800" }, attachButton: { backgroundColor: colors.panel2, width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" }, attachment: { backgroundColor: "#143f56", padding: 8, borderRadius: 10, marginRight: 6 }, attachmentText: { color: colors.accent, fontSize: 12 }, nav: { flexDirection: "row", minHeight: 76, borderTopWidth: 1, borderTopColor: "#1a2945", backgroundColor: colors.panel, paddingBottom: Platform.OS === "android" ? 8 : 6, paddingTop: 7 }, navItem: { flex: 1, minHeight: 60, minWidth: 0, alignItems: "center", justifyContent: "center", paddingVertical: 7, gap: 3, borderRadius: 12, marginHorizontal: 2 }, navActive: { backgroundColor: "#13243e", borderBottomWidth: 3, borderBottomColor: colors.accent }, navGlyph: { color: colors.muted, fontSize: 22, fontWeight: "800", lineHeight: 27 }, navGlyphActive: { color: colors.accent }, navText: { color: colors.muted, fontSize: 10, fontWeight: "700" }, navTextActive: { color: colors.text, fontWeight: "800" }, agentInput: { minHeight: 100, backgroundColor: colors.panel, borderRadius: 15, color: colors.text, padding: 13, textAlignVertical: "top" }, events: { paddingVertical: 12, gap: 10 }, event: { backgroundColor: colors.panel, borderRadius: 14, padding: 12 }, eventType: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", marginBottom: 5 }, listItem: { backgroundColor: colors.panel, padding: 15, borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 10 }, workspace: { paddingVertical: 15, paddingBottom: 40 }, workspaceStatus: { backgroundColor: colors.panel, color: colors.accent, borderRadius: 12, padding: 12, marginBottom: 10 }, repoCard: { backgroundColor: colors.panel, padding: 15, borderRadius: 14, flexDirection: "row", alignItems: "center", marginBottom: 8 }, repoHeader: { flexDirection: "row", alignItems: "center", gap: 10 }, accentText: { color: colors.accent, fontWeight: "800" }, emptyWorkspace: { alignItems: "center", paddingVertical: 80 }, workspaceColumns: { gap: 12 }, fileList: { backgroundColor: colors.panel, borderRadius: 14, maxHeight: 220, padding: 6 }, fileRow: { padding: 10, borderRadius: 8 }, fileRowActive: { backgroundColor: colors.panel2 }, fileText: { color: colors.text, fontSize: 12 }, editor: { backgroundColor: colors.panel, borderRadius: 14, padding: 12 }, editorInput: { minHeight: 260, color: colors.text, backgroundColor: colors.bg, borderRadius: 10, padding: 12, fontFamily: Platform.OS === "android" ? "monospace" : undefined }, modePanel: { backgroundColor: colors.panel, borderRadius: 15, padding: 10, marginBottom: 6, gap: 7 }, modeHeading: { color: colors.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.2 }, modeScroller: { gap: 8, paddingVertical: 2 }, modeCard: { width: 174, minHeight: 66, borderRadius: 12, borderWidth: 1, borderColor: "#2a3b5d", backgroundColor: colors.bg, padding: 9, justifyContent: "center", gap: 4 }, modeCardActive: { borderColor: colors.accent, backgroundColor: "#164151" }, modeCardTitle: { color: colors.text, fontSize: 11, fontWeight: "800" }, modeCardSubtitle: { color: colors.muted, fontSize: 10, lineHeight: 14 }, modeStatus: { color: colors.muted, fontSize: 10, lineHeight: 14 }, settings: { paddingVertical: 15, gap: 8 }, connectorCard: { backgroundColor: colors.panel, borderRadius: 16, padding: 15, marginBottom: 12, gap: 8 }, connectorRow: { backgroundColor: colors.panel, borderRadius: 14, padding: 13, marginBottom: 9, gap: 10 }, connectorActions: { flexDirection: "row", gap: 7 }, marketplace: { marginBottom: 12 }, marketplaceCard: { backgroundColor: colors.panel, borderRadius: 14, padding: 13, marginTop: 9, gap: 7 }, marketplaceCardHeader: { flexDirection: "row", alignItems: "center" }, connectorState: { fontSize: 11, fontWeight: "800" }, capabilityText: { color: colors.accent, fontSize: 11 }, disabledButton: { backgroundColor: colors.panel2, borderRadius: 12, padding: 13, alignItems: "center", opacity: 0.8 }, label: { color: colors.muted, fontSize: 12, fontWeight: "700", marginTop: 7 }, textField: { backgroundColor: colors.panel, borderRadius: 12, color: colors.text, padding: 13 }, section: { color: colors.accent, fontSize: 15, fontWeight: "800", marginTop: 14 }, saveStatus: { fontSize: 13, fontWeight: "800", textAlign: "center", paddingBottom: 24 }, modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,.72)", justifyContent: "center", padding: 20 }, modal: { backgroundColor: colors.panel, borderRadius: 20, padding: 20, gap: 10 }, historySheet: { backgroundColor: colors.panel, borderRadius: 22, padding: 18, maxHeight: "82%", minHeight: "45%" }, historyHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }, historyItem: { backgroundColor: colors.panel2, borderRadius: 13, padding: 13, marginTop: 8 }, headerActions: { flexDirection: "row", alignItems: "center", gap: 8 }, iconButton: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.panel2, alignItems: "center", justifyContent: "center" }, iconButtonText: { color: colors.text, fontWeight: "900", letterSpacing: 2 }, suggestionGrid: { width: "100%", flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 18, justifyContent: "center" }, suggestionsPage: { paddingTop: 8, paddingBottom: 32, gap: 12 }, ideasBadge: { backgroundColor: "#243d63", borderRadius: 13, paddingHorizontal: 12, paddingVertical: 8 }, ideasBadgeText: { color: colors.accent, fontWeight: "900" }, suggestionHero: { backgroundColor: "#182b4a", borderWidth: 1, borderColor: "#38557f", borderRadius: 20, padding: 18, marginBottom: 4 }, heroEyebrow: { color: colors.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.5 }, heroTitle: { color: colors.text, fontSize: 22, fontWeight: "900", marginTop: 8, lineHeight: 28 }, heroCopy: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 6 }, suggestionFilters: { flexDirection: "row", gap: 7, paddingVertical: 4 }, suggestionCards: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }, suggestionCard: { width: "48%", minHeight: 190, backgroundColor: colors.panel, borderWidth: 1, borderColor: "#263b5c", borderRadius: 17, padding: 12, gap: 7 }, suggestionIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" }, suggestionIconText: { color: "white", fontSize: 19, fontWeight: "900" }, suggestionCategory: { color: colors.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1 }, suggestionCardTitle: { color: colors.text, fontSize: 15, fontWeight: "800" }, suggestionCardCopy: { color: colors.muted, fontSize: 11, lineHeight: 16, flex: 1 }, suggestionUse: { borderTopWidth: 1, borderTopColor: "#2a3b5d", paddingTop: 8, marginTop: 3 }, suggestionUseText: { color: colors.accent, fontSize: 11, fontWeight: "800" }, suggestion: { borderWidth: 1, borderColor: "#314466", backgroundColor: colors.panel, borderRadius: 14, padding: 11, maxWidth: "48%" }, suggestionText: { color: colors.text, fontSize: 12 }, modalTitle: { color: colors.text, fontSize: 20, fontWeight: "800" }, modalAction: { color: colors.purple, fontSize: 16, fontWeight: "800" }, warning: { color: "#fbbf24", fontSize: 12 }, row: { flexDirection: "row", gap: 10, marginTop: 10 }, linkRow: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, linkButton: { backgroundColor: "#164151", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }, linkText: { color: colors.accent, fontSize: 11, fontWeight: "800" }, crashFallback: { flex: 1, justifyContent: "center", padding: 24, gap: 10 }, workspaceQuickRow: { flexDirection: "row", gap: 9, marginBottom: 10 }, quickCard: { flex: 1, minHeight: 78, backgroundColor: colors.panel, borderRadius: 15, padding: 10, flexDirection: "row", alignItems: "center", gap: 8 }, quickIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: "#2563eb", color: "white", textAlign: "center", textAlignVertical: "center", fontSize: 10, fontWeight: "900" }, agentPage: { paddingBottom: 36 }, agentBadge: { backgroundColor: "#164151", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6 }, agentBadgeText: { color: colors.accent, fontSize: 9, fontWeight: "900" }, agentSteps: { flexDirection: "row", justifyContent: "space-between", backgroundColor: colors.panel, borderRadius: 12, padding: 11 }, step: { color: colors.muted, fontSize: 10, fontWeight: "800" }, stepActive: { color: colors.accent, fontSize: 10, fontWeight: "900" }, quickPrompts: { gap: 7, marginBottom: 10 }, quickPrompt: { backgroundColor: colors.panel, borderRadius: 11, padding: 10 }, quickPromptText: { color: colors.text, fontSize: 12 }, charHint: { color: colors.muted, fontSize: 10, marginTop: 5 }, taskLine: { marginTop: 9, gap: 5 }, emptyRun: { backgroundColor: colors.panel, borderRadius: 14, padding: 15, marginTop: 5 },

  settingsDashboard: { paddingTop: 10, paddingBottom: 48, gap: 12 },
  settingsHero: { backgroundColor: "#101d35", borderWidth: 1, borderColor: "#2b4268", borderRadius: 22, padding: 16, gap: 13 },
  settingsHeroTop: { flexDirection: "row", alignItems: "center", gap: 11 },
  settingsHeroMark: { width: 46, height: 46, borderRadius: 15, backgroundColor: "#203b66", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#4c6c9e" },
  settingsHeroMarkText: { color: "#b9e8ff", fontWeight: "900", fontSize: 17 },
  onlineDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#6ee7b7" },
  settingsSearch: { backgroundColor: "#080d1c", borderWidth: 1, borderColor: "#30496e", borderRadius: 13, paddingHorizontal: 13, paddingVertical: 11, color: colors.text },
  settingsStats: { flexDirection: "row", gap: 8 },
  settingsStat: { flex: 1, backgroundColor: "#0b1428", borderRadius: 12, padding: 10, gap: 3 },
  settingsStatValue: { color: colors.accent, fontSize: 12, fontWeight: "900" },
  settingsStatLabel: { color: colors.muted, fontSize: 10 },
  settingsTabs: { gap: 7, paddingVertical: 2, paddingRight: 12 },
  settingsTab: { minHeight: 56, minWidth: 88, backgroundColor: colors.panel, borderRadius: 13, borderWidth: 1, borderColor: "#263b5c", alignItems: "center", justifyContent: "center", paddingHorizontal: 11, paddingVertical: 7, gap: 3 },
  settingsTabActive: { borderColor: colors.accent, backgroundColor: "#143247" },
  settingsTabIcon: { color: colors.muted, fontSize: 16, fontWeight: "900" },
  settingsTabText: { color: colors.muted, fontSize: 9, fontWeight: "800" },
  settingsTabTextActive: { color: colors.accent },
  settingsHeading: { gap: 3, paddingHorizontal: 2, paddingTop: 5 },
  settingsHeadingTitle: { color: colors.text, fontSize: 19, fontWeight: "900" },
  settingsCard: { backgroundColor: colors.panel, borderWidth: 1, borderColor: "#223657", borderRadius: 17, padding: 14, gap: 10 },
  settingsSubCard: { backgroundColor: colors.panel, borderWidth: 1, borderColor: "#223657", borderRadius: 16, padding: 13, gap: 8 },
  settingsCardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  providerIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: "#203b66", alignItems: "center", justifyContent: "center" },
  providerIconText: { color: colors.accent, fontSize: 17, fontWeight: "900" },
  settingsActions: { flexDirection: "row", gap: 8, alignItems: "center" },
  settingsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 9, justifyContent: "space-between" },
  settingsTile: { width: "48%", minHeight: 136, backgroundColor: colors.panel, borderWidth: 1, borderColor: "#263b5c", borderRadius: 16, padding: 12, gap: 6 },
  settingsTileIcon: { color: colors.accent, fontSize: 22, fontWeight: "900" },
  settingsTileTitle: { color: colors.text, fontWeight: "900", fontSize: 13 },
  settingsTileAction: { color: colors.accent, fontWeight: "800", fontSize: 11, marginTop: "auto" },
  settingsInfoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: "#243653" },
  settingsInfoLabel: { color: colors.text, fontSize: 12, fontWeight: "800" },
  settingsFooter: { color: "#526989", fontSize: 9, fontWeight: "900", letterSpacing: 1.5, textAlign: "center", paddingVertical: 14 },
  connectorIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#203b66', alignItems: 'center', justifyContent: 'center', marginRight: 10 }, connectorIconText: { color: colors.accent, fontSize: 16, fontWeight: '900' },
  agentHero: { backgroundColor: "#101d35", borderWidth: 1, borderColor: "#2b4268", borderRadius: 22, padding: 15, gap: 14 },
  agentHeroTop: { flexDirection: "row", alignItems: "center", gap: 13 },
  agentCore: { width: 66, height: 66, borderRadius: 33, backgroundColor: "#1b3c63", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#4d7ca4" },
  agentCoreInner: { width: 48, height: 48, borderRadius: 24, backgroundColor: "#284c79", alignItems: "center", justifyContent: "center" },
  agentCoreGlyph: { color: "#b9e8ff", fontSize: 26, fontWeight: "900" },
  agentStatusLine: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  agentStatusDot: { width: 7, height: 7, borderRadius: 4 },
  agentStatusText: { color: colors.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.2 },
  agentHealthRow: { flexDirection: "row", gap: 8 },
  agentHealthItem: { flex: 1, backgroundColor: "#0b1428", borderRadius: 11, padding: 9, gap: 3 },
  agentHealthValue: { color: colors.accent, fontSize: 11, fontWeight: "900" },
  agentHealthLabel: { color: colors.muted, fontSize: 9 },
  agentSectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  agentPresetGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  agentPreset: { width: "48%", minHeight: 122, backgroundColor: colors.panel, borderWidth: 1, borderColor: "#263b5c", borderRadius: 15, padding: 11, gap: 5 },
  agentPresetIcon: { color: colors.accent, fontSize: 20, fontWeight: "900" },
  agentPresetTitle: { color: colors.text, fontSize: 13, fontWeight: "900" },
  agentEmpty: { backgroundColor: colors.panel, borderRadius: 16, borderWidth: 1, borderColor: "#263b5c", padding: 20, alignItems: "center", gap: 8 },
  agentEmptyGlyph: { color: colors.accent, fontSize: 32 },
  agentTimelineRow: { flexDirection: "row", gap: 10, minHeight: 64 },
  agentTimelineRail: { width: 12, alignItems: "center" },
  agentTimelineDot: { width: 9, height: 9, borderRadius: 5, marginTop: 7 },
  agentTimelineLine: { width: 1, flex: 1, backgroundColor: "#314968", marginTop: 3 },
  agentTimelineCard: { flex: 1, backgroundColor: colors.panel, borderRadius: 13, padding: 12, gap: 5, marginBottom: 8 },
});


class SalmanErrorBoundary extends React.Component<React.PropsWithChildren, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch() {}
  render() {
    if (this.state.hasError) return <SafeAreaView style={styles.safe}><View style={styles.crashFallback}><Text style={styles.title}>Salman restarted safely</Text><Text style={styles.muted}>A screen failed to render. Your saved settings and credentials were not deleted.</Text><Pressable style={styles.primaryButtonWide} onPress={() => this.setState({ hasError: false })}><Text style={styles.buttonText}>Reload screen</Text></Pressable></View></SafeAreaView>;
    return this.props.children;
  }
}

export default function App() { return <SalmanErrorBoundary><AppContent /></SalmanErrorBoundary>; }
