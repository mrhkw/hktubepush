import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { AgentEvent } from "./api";
import type { LocalFile } from "./localFiles";

const palette = { bg: "#080d1c", panel: "#111a2e", panel2: "#172440", text: "#f4f7ff", muted: "#94a8c7", accent: "#67e8f9", purple: "#a78bfa", danger: "#fb7185", green: "#6ee7b7" };
type Props = {
  goal: string; setGoal: (value: string) => void; start: () => void; events: AgentEvent[]; busy: boolean;
  modelReady: boolean; downloading: boolean; paused: boolean; progress: number; download: () => void; pause: () => void; resume: () => void; cancel: () => void; deleteModel: () => void;
  accessibilityEnabled: boolean; openAccessibilitySettings: () => void;
  localFiles: LocalFile[]; importFiles: () => void; removeFile: (id: string) => void;
};

export function PhoneAgentScreen(props: Props) {
  const [showDetails, setShowDetails] = useState(false);
  const percent = Math.round(props.progress * 100);
  return <ScrollView style={styles.flex} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    <View style={styles.header}><View><Text style={styles.title}>On-device agent</Text><Text style={styles.muted}>Local model · local chat history · no AI API key</Text></View></View>
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Offline model</Text>
      <Text style={styles.muted}>{props.modelReady ? "Qwen3 0.6B is downloaded and ready." : "Download the model once while online. It is about 639 MB; after that, text inference works offline."}</Text>
      {props.downloading && <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${percent}%` }]} /></View>}
      {props.downloading && <Text style={styles.muted}>{percent}% · downloading to private app storage</Text>}
      <Pressable style={[styles.button, (props.downloading || props.modelReady) && styles.disabled]} onPress={props.download} disabled={props.downloading || props.modelReady}>
        <Text style={styles.buttonText}>{props.modelReady ? "Model ready" : props.downloading ? "Downloading…" : "Download offline model"}</Text>
      </Pressable>
      {props.downloading && <View style={styles.actionRow}><Pressable style={[styles.button, styles.secondary, styles.flexButton]} onPress={props.paused ? props.resume : props.pause}><Text style={styles.buttonText}>{props.paused ? "Resume" : "Pause"}</Text></Pressable><Pressable style={[styles.button, styles.danger, styles.flexButton]} onPress={props.cancel}><Text style={styles.buttonText}>Cancel</Text></Pressable></View>}
      {props.modelReady && <Pressable style={[styles.button, styles.danger]} onPress={props.deleteModel}><Text style={styles.buttonText}>Delete offline model</Text></Pressable>}
      <Pressable onPress={() => setShowDetails(value => !value)}><Text style={styles.link}>{showDetails ? "Hide model limits" : "Model size and limits"}</Text></Pressable>
      {showDetails && <Text style={styles.small}>This is inference, not training. A 0.6B model is lightweight and can be slow or inaccurate on a 4 GB phone; it is not a reliable coding model or guarantee of completing arbitrary app tasks. The initial model download needs internet; prompts and replies stay on-device in Local mode.</Text>}
    </View>
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Phone access</Text>
      <Text style={styles.muted}>{props.accessibilityEnabled ? "Accessibility service enabled." : "Android requires you to switch this service on yourself in system settings."}</Text>
      <Text style={styles.small}>It reads visible accessibility labels and can tap an exact matching label, type in a focused non-password field, scroll, go Back, or open an app by its exact displayed name. The screen must be on and unlocked. Some apps do not expose readable controls.</Text>
      <Pressable style={[styles.button, props.accessibilityEnabled && styles.secondary]} onPress={props.openAccessibilitySettings}>
        <Text style={styles.buttonText}>{props.accessibilityEnabled ? "Review Accessibility setting" : "Open Android Accessibility settings"}</Text>
      </Pressable>
    </View>
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Private files & media</Text>
      <Text style={styles.small}>Import up to 10 images, videos, PDFs, text files, or ZIPs at a time (250 MB per file; 1 GB total). Copies stay in this app’s private storage and are not uploaded. The local model cannot analyze these files yet; deleting an entry also deletes its stored copy.</Text>
      <Pressable style={styles.button} onPress={props.importFiles}><Text style={styles.buttonText}>Import files to this phone</Text></Pressable>
      {props.localFiles.length === 0 ? <Text style={styles.muted}>No files saved locally.</Text> : props.localFiles.slice(0, 30).map(file => <View key={file.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: palette.panel2, borderRadius: 10, padding: 9 }}><View style={{ flex: 1 }}><Text numberOfLines={1} style={{ color: palette.text, fontSize: 13, fontWeight: "700" }}>{file.name}</Text><Text style={styles.small}>{file.mimeType} · {(file.sizeBytes / (1024 * 1024)).toFixed(1)} MB</Text></View><Pressable onPress={() => props.removeFile(file.id)}><Text style={{ color: palette.danger, fontSize: 12, fontWeight: "800", padding: 7 }}>Delete</Text></Pressable></View>)}
      {props.localFiles.length > 30 && <Text style={styles.small}>Showing 30 of {props.localFiles.length} saved files.</Text>}
    </View>
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Give a phone task</Text>
      <Text style={styles.small}>Gmail read-only task: open the app, read the first visible email and summarize it without changing or sending anything.</Text>
      <Pressable style={[styles.button, styles.secondary]} onPress={() => props.setGoal("Open Gmail and read the first visible email. Summarize its sender, subject, and visible message content. Do not reply, send, delete, archive, move, or change anything.")}>
        <Text style={styles.buttonText}>Prepare Gmail first-email summary</Text>
      </Pressable>
      <TextInput style={styles.input} value={props.goal} onChangeText={props.setGoal} maxLength={500} multiline placeholder="Describe one task for the phone…" placeholderTextColor={palette.muted} />
      <Pressable style={[styles.button, (props.busy || !props.modelReady || !props.accessibilityEnabled) && styles.disabled]} onPress={props.start} disabled={props.busy || !props.modelReady || !props.accessibilityEnabled}>
        <Text style={styles.buttonText}>{props.busy ? "Working locally…" : "Run offline task"}</Text>
      </Pressable>
      <Text style={styles.small}>Every tap and text entry pauses for your approval, showing the exact label or text and current app. For read-only tasks, text entry and taps on controls likely to change data are blocked. Opening an unread Gmail message may automatically mark it as read. Android Accessibility only sees what the other app exposes, so Gmail may not reveal all message content.</Text>
    </View>
    <View style={styles.events}><Text style={styles.cardTitle}>Task history</Text>{props.events.length === 0 ? <Text style={styles.muted}>No steps yet. Task events are shown here and are not uploaded.</Text> : props.events.map((event, index) => <View key={`${index}-${event.type}`} style={styles.event}><Text style={[styles.eventType, event.type.includes("error") ? styles.error : event.type.includes("done") ? styles.success : event.type.includes("approval") ? styles.approval : styles.accent]}>{event.type.replaceAll("_", " ")}</Text><Text style={styles.eventText}>{typeof event.data === "string" ? event.data : JSON.stringify(event.data, null, 2)}</Text></View>)}</View>
  </ScrollView>;
}

const styles = StyleSheet.create({ flex: { flex: 1, backgroundColor: palette.bg }, page: { padding: 16, paddingBottom: 36, gap: 12 }, header: { paddingTop: 8, paddingBottom: 4 }, title: { color: palette.text, fontSize: 23, fontWeight: "800" }, muted: { color: palette.muted, fontSize: 13, lineHeight: 20 }, small: { color: palette.muted, fontSize: 12, lineHeight: 18, marginTop: 6 }, card: { backgroundColor: palette.panel, borderRadius: 16, padding: 15, gap: 9 }, cardTitle: { color: palette.accent, fontSize: 15, fontWeight: "800" }, progressTrack: { height: 9, borderRadius: 9, backgroundColor: palette.panel2, overflow: "hidden", marginTop: 4 }, progressFill: { height: "100%", backgroundColor: palette.accent }, button: { borderRadius: 12, padding: 13, backgroundColor: "#2563eb", alignItems: "center", marginTop: 3 }, actionRow: { flexDirection: "row", gap: 8 }, flexButton: { flex: 1 }, danger: { backgroundColor: palette.danger }, secondary: { backgroundColor: palette.panel2 }, disabled: { opacity: 0.55 }, buttonText: { color: "white", fontWeight: "800", textAlign: "center" }, link: { color: palette.accent, fontSize: 12, fontWeight: "700", paddingVertical: 5 }, input: { minHeight: 85, maxHeight: 180, backgroundColor: palette.bg, borderRadius: 12, color: palette.text, padding: 12, textAlignVertical: "top" }, events: { gap: 8 }, event: { backgroundColor: palette.panel, borderRadius: 12, padding: 12 }, eventType: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", marginBottom: 5 }, eventText: { color: palette.text, fontSize: 14, lineHeight: 20 }, error: { color: palette.danger }, success: { color: palette.green }, approval: { color: palette.purple }, accent: { color: palette.accent } });
