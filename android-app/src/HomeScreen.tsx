import React from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { Attachment, Provider } from "./api";
import type { AiMode, Chat } from "./storage";

type ModeOption = { id: AiMode; title: string; subtitle: string; requirement: string };
type Props = {
  activeChat?: Chat;
  history: Chat[];
  openHistory: () => void;
  input: string;
  setInput: (value: string) => void;
  send: () => void;
  onVoice: () => void;
  onSpeak: (text: string) => void;
  busy: boolean;
  pickAttachment: () => void;
  attachments: Attachment[];
  removeAttachment: (name: string) => void;
  toggleBookmark: (messageId: string) => void;
  newChat: () => void;
  backendConfigured: boolean;
  providerConfigured: boolean;
  mode: AiMode;
  modes: ModeOption[];
  setMode: (mode: AiMode) => void;
  provider: Provider;
  setProvider: (provider: Provider) => void;
  persona: string;
  setPersona: (persona: string) => void;
};

const palette = {
  background: "#080d1c",
  surface: "#111a2e",
  elevated: "#172440",
  border: "#273b5d",
  text: "#f4f7ff",
  muted: "#91a5c5",
  cyan: "#67e8f9",
  blue: "#2563eb",
  green: "#6ee7b7",
  purple: "#a78bfa"
};

const quickActions = [
  { icon: "⌕", title: "Research", detail: "Find and compare information", prompt: "Research this topic using reliable sources and give me a concise, cited summary: " },
  { icon: "▣", title: "Phone tasks", detail: "Open apps and inspect screens", prompt: "Help me complete this task on my Android phone. First inspect available permissions and explain the steps: " },
  { icon: "</>", title: "Coding", detail: "Review code and fix issues", prompt: "Review this code or project, identify the root cause, and propose a tested fix: " },
  { icon: "✧", title: "Create", detail: "Write, plan and organize", prompt: "Help me create and organize this: " }
];

export default function HomeScreen(props: Props) {
  const activeMode = props.modes.find(item => item.id === props.mode) ?? props.modes[0];
  const messages = props.activeChat?.messages ?? [];
  const lastReply = [...messages].reverse().find(message => message.role === "assistant" && message.content.trim());
  const status = props.providerConfigured ? "AI provider ready" : "Connect an AI provider in Settings";
  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={s.header}>
        <View style={s.brandRow}>
          <View style={s.brandMark}><Text style={s.brandMarkText}>S</Text></View>
          <View style={s.brandCopy}>
            <Text style={s.brandName}>SALMAN</Text>
            <Text style={s.brandSub}>PERSONAL AI ASSISTANT</Text>
          </View>
        </View>
        <View style={s.headerActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Chat history" onPress={props.openHistory} style={s.headerButton}><Text style={s.headerButtonText}>☷</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="New chat" onPress={props.newChat} style={s.newButton}><Text style={s.newButtonText}>＋</Text></Pressable>
        </View>
      </View>

      <View style={s.modePanel}>
        <View style={s.modeTop}>
          <View style={s.liveDot} />
          <Text style={s.modeEyebrow}>ONLINE MODE</Text>
          <Text style={s.modeStatus}>{status}</Text>
        </View>
        <View style={s.modeChoices}>
          {props.modes.map(mode => (
            <Pressable key={mode.id} accessibilityRole="button" accessibilityState={{ selected: props.mode === mode.id }} style={[s.modeChoice, props.mode === mode.id && s.modeChoiceActive]} onPress={() => props.setMode(mode.id)}>
              <Text style={[s.modeChoiceTitle, props.mode === mode.id && s.activeText]}>{mode.id === "level_1_assistant" ? "Assistant" : "Agent"}</Text>
              <Text style={s.modeChoiceSub}>{mode.subtitle}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.providerLine}>
          <Text style={s.providerLabel}>AI PROVIDER</Text>
          {(["groq", "openai", "gemini"] as Provider[]).map(provider => (
            <Pressable key={provider} onPress={() => props.setProvider(provider)} style={[s.providerChip, props.provider === provider && s.providerChipActive]}>
              <Text style={[s.providerChipText, props.provider === provider && s.activeText]}>{provider === "openai" ? "OpenAI" : provider === "gemini" ? "Gemini" : "Groq"}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.providerNote}>{props.providerConfigured ? `Selected: ${props.provider.toUpperCase()}` : "Save a provider API key in Settings to start chatting."}</Text>
        {!props.backendConfigured && props.mode === "level_2_agent" ? <Text style={s.modeHint}>Agent tools need a configured HTTPS backend.</Text> : null}
      </View>

      <ScrollView style={s.scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {messages.length === 0 ? (
          <>
            <View style={s.hero}>
              <View style={s.heroGlow} />
              <View style={s.heroTop}>
                <View style={s.robotCircle}><Text style={s.robot}>🤖</Text></View>
                <View style={s.heroTag}><Text style={s.heroTagText}>READY TO HELP</Text></View>
              </View>
              <Text style={s.greeting}>What are we working on?</Text>
              <Text style={s.heroCopy}>Ask a question, start a task, or let Salman help organize the next steps.</Text>
            </View>
            <View style={s.sectionHeading}>
              <Text style={s.sectionTitle}>QUICK START</Text>
              <Text style={s.sectionMeta}>Choose a starting point</Text>
            </View>
            <View style={s.quickGrid}>
              {quickActions.map(action => (
                <Pressable key={action.title} style={s.quickCard} onPress={() => props.setInput(action.prompt)}>
                  <View style={s.quickIcon}><Text style={s.quickIconText}>{action.icon}</Text></View>
                  <Text style={s.quickTitle}>{action.title}</Text>
                  <Text style={s.quickDetail}>{action.detail}</Text>
                  <Text style={s.quickArrow}>↗</Text>
                </Pressable>
              ))}
            </View>
            <View style={s.tipCard}>
              <Text style={s.tipIcon}>✦</Text>
              <View style={s.tipCopy}>
                <Text style={s.tipTitle}>Your assistant, your rules</Text>
                <Text style={s.tipText}>Saved preferences and custom instructions are applied when relevant.</Text>
              </View>
            </View>
          </>
        ) : (
          <View style={s.messages}>
            {messages.map(message => (
              <View key={message.id} style={[s.messageCard, message.role === "user" ? s.userMessage : s.assistantMessage]}>
                <Text style={s.messageRole}>{message.role === "user" ? "YOU" : "SALMAN"}</Text>
                <Text style={s.messageText}>{message.content || (props.busy ? "Thinking…" : "")}</Text>
                {message.role === "assistant" ? <Pressable onPress={() => props.toggleBookmark(message.id)}><Text style={s.bookmark}>{message.bookmarked ? "★ Saved" : "☆ Save reply"}</Text></Pressable> : null}
              </View>
            ))}
            {props.busy ? <View style={s.thinking}><ActivityIndicator size="small" color={palette.cyan} /><Text style={s.thinkingText}>Salman is thinking</Text></View> : null}
          </View>
        )}
      </ScrollView>

      <View style={s.composer}>
        <View style={s.composerTools}>
          <Pressable style={s.toolButton} onPress={props.onVoice}><Text style={s.toolText}>🎙 Voice</Text></Pressable>
          {lastReply ? <Pressable style={s.toolButton} onPress={() => props.onSpeak(lastReply.content)}><Text style={s.toolText}>🔊 Listen</Text></Pressable> : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.personaRow}>
            {["General Assistant", "Autonomous Agent", "Senior Coder", "Researcher"].map(persona => (
              <Pressable key={persona} onPress={() => props.setPersona(persona)} style={[s.personaChip, props.persona === persona && s.personaChipActive]}><Text style={s.personaText}>{persona}</Text></Pressable>
            ))}
          </ScrollView>
        </View>
        {props.attachments.length > 0 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.attachments}>{props.attachments.map(file => <Pressable key={file.name} onPress={() => props.removeAttachment(file.name)} style={s.attachment}><Text style={s.attachmentText}>{file.name} ×</Text></Pressable>)}</ScrollView> : null}
        <View style={s.inputRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Attach a file" onPress={() => void props.pickAttachment()} style={s.attachButton}><Text style={s.attachButtonText}>＋</Text></Pressable>
          <TextInput style={s.input} value={props.input} onChangeText={props.setInput} placeholder="Message Salman…" placeholderTextColor={palette.muted} multiline maxLength={12000} />
          <Pressable accessibilityRole="button" accessibilityLabel="Send message" disabled={props.busy || (!props.input.trim() && props.attachments.length === 0)} onPress={props.send} style={[s.sendButton, (props.busy || (!props.input.trim() && props.attachments.length === 0)) && s.sendDisabled]}><Text style={s.sendText}>{props.busy ? "…" : "↑"}</Text></Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  header: { minHeight: 58, paddingTop: 5, paddingBottom: 9, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 40, height: 40, borderRadius: 14, backgroundColor: "#293e79", borderWidth: 1, borderColor: "#6685da", alignItems: "center", justifyContent: "center" },
  brandMarkText: { color: "#fff", fontSize: 23, fontWeight: "900" },
  brandCopy: { gap: 2 },
  brandName: { color: palette.text, fontSize: 18, fontWeight: "900", letterSpacing: 1.2 },
  brandSub: { color: palette.muted, fontSize: 8, fontWeight: "800", letterSpacing: 1.4 },
  headerActions: { flexDirection: "row", gap: 8 },
  headerButton: { width: 40, height: 40, borderRadius: 13, backgroundColor: palette.elevated, alignItems: "center", justifyContent: "center" },
  headerButtonText: { color: palette.text, fontSize: 22, fontWeight: "700" },
  newButton: { width: 40, height: 40, borderRadius: 13, backgroundColor: palette.blue, alignItems: "center", justifyContent: "center" },
  newButtonText: { color: "#fff", fontSize: 25, lineHeight: 28, fontWeight: "500" },
  modePanel: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 17, padding: 10, gap: 8, marginBottom: 7 },
  modeTop: { flexDirection: "row", alignItems: "center", gap: 7 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.green },
  modeEyebrow: { color: palette.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 1.1 },
  modeStatus: { color: palette.muted, fontSize: 9, flex: 1, textAlign: "right" },
  modeChoices: { flexDirection: "row", gap: 8 },
  modeChoice: { flex: 1, minHeight: 47, backgroundColor: palette.background, borderWidth: 1, borderColor: palette.border, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 7, justifyContent: "center", gap: 2 },
  modeChoiceActive: { borderColor: palette.cyan, backgroundColor: "#123447" },
  modeChoiceTitle: { color: palette.text, fontSize: 12, fontWeight: "900" },
  modeChoiceSub: { color: palette.muted, fontSize: 9 },
  modeHint: { color: "#fbbf24", fontSize: 10 },
  scroll: { flex: 1, minHeight: 0 },
  content: { paddingTop: 8, paddingBottom: 12, gap: 13 },
  hero: { backgroundColor: "#121f3d", borderRadius: 23, borderWidth: 1, borderColor: "#314b79", padding: 17, overflow: "hidden", gap: 8 },
  heroGlow: { position: "absolute", width: 210, height: 210, borderRadius: 110, backgroundColor: "#203b70", top: -120, right: -50, opacity: 0.75 },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  robotCircle: { width: 66, height: 66, borderRadius: 22, backgroundColor: "#233f70", borderWidth: 1, borderColor: "#5876b8", alignItems: "center", justifyContent: "center" },
  robot: { fontSize: 36 },
  heroTag: { borderRadius: 20, backgroundColor: "#163e3b", paddingHorizontal: 10, paddingVertical: 7 },
  heroTagText: { color: palette.green, fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  greeting: { color: palette.text, fontSize: 24, fontWeight: "900", marginTop: 5 },
  heroCopy: { color: "#b3c3df", fontSize: 12, lineHeight: 18 },
  providerLine: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 5 },
  providerLabel: { color: palette.muted, fontSize: 9, fontWeight: "900", marginRight: 3 },
  providerChip: { borderRadius: 20, borderWidth: 1, borderColor: palette.border, paddingHorizontal: 9, paddingVertical: 6, backgroundColor: palette.background },
  providerChipActive: { borderColor: palette.cyan, backgroundColor: "#164151" },
  providerChipText: { color: palette.muted, fontSize: 10, fontWeight: "800" },
  activeText: { color: palette.text },
  providerNote: { color: palette.muted, fontSize: 10, lineHeight: 15 },
  sectionHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 2 },
  sectionTitle: { color: palette.cyan, fontSize: 10, fontWeight: "900", letterSpacing: 1.4 },
  sectionMeta: { color: palette.muted, fontSize: 10 },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  quickCard: { width: "48%", minHeight: 115, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 16, padding: 11, gap: 5 },
  quickIcon: { width: 31, height: 31, borderRadius: 10, backgroundColor: "#243c69", alignItems: "center", justifyContent: "center" },
  quickIconText: { color: palette.cyan, fontSize: 16, fontWeight: "900" },
  quickTitle: { color: palette.text, fontSize: 13, fontWeight: "900" },
  quickDetail: { color: palette.muted, fontSize: 10, lineHeight: 14 },
  quickArrow: { color: palette.cyan, position: "absolute", right: 11, top: 12, fontSize: 15 },
  tipCard: { flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: palette.surface, borderRadius: 15, padding: 12 },
  tipIcon: { color: palette.purple, fontSize: 22 },
  tipCopy: { flex: 1, gap: 2 },
  tipTitle: { color: palette.text, fontSize: 12, fontWeight: "800" },
  tipText: { color: palette.muted, fontSize: 10, lineHeight: 14 },
  messages: { gap: 10, paddingVertical: 8 },
  messageCard: { borderRadius: 17, padding: 13, maxWidth: "94%", gap: 5 },
  userMessage: { alignSelf: "flex-end", backgroundColor: "#1c3e68" },
  assistantMessage: { alignSelf: "flex-start", backgroundColor: palette.surface },
  messageRole: { color: palette.cyan, fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  messageText: { color: palette.text, fontSize: 14, lineHeight: 21 },
  bookmark: { color: palette.cyan, fontSize: 11, fontWeight: "800", paddingTop: 4 },
  thinking: { flexDirection: "row", gap: 8, alignItems: "center", padding: 10 },
  thinkingText: { color: palette.muted, fontSize: 11 },
  composer: { borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 8, paddingBottom: 4, gap: 7 },
  composerTools: { flexDirection: "row", alignItems: "center", gap: 6 },
  toolButton: { backgroundColor: palette.elevated, borderRadius: 18, paddingHorizontal: 9, paddingVertical: 7 },
  toolText: { color: palette.text, fontSize: 10, fontWeight: "800" },
  personaRow: { flexDirection: "row", gap: 5, alignItems: "center" },
  personaChip: { borderWidth: 1, borderColor: palette.border, borderRadius: 15, paddingHorizontal: 8, paddingVertical: 6 },
  personaChipActive: { borderColor: palette.purple, backgroundColor: "#302c59" },
  personaText: { color: palette.muted, fontSize: 9, fontWeight: "700" },
  attachments: { gap: 6 },
  attachment: { backgroundColor: "#143f56", borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7 },
  attachmentText: { color: palette.cyan, fontSize: 10 },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 7 },
  attachButton: { width: 42, height: 44, borderRadius: 13, backgroundColor: palette.elevated, alignItems: "center", justifyContent: "center" },
  attachButtonText: { color: palette.text, fontSize: 25, lineHeight: 28 },
  input: { flex: 1, minHeight: 44, maxHeight: 116, backgroundColor: palette.surface, borderRadius: 15, color: palette.text, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  sendButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: palette.blue, alignItems: "center", justifyContent: "center" },
  sendDisabled: { opacity: 0.45 },
  sendText: { color: "#fff", fontSize: 23, fontWeight: "900" }
});
