import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { MODE_CATALOG, type OperatingMode } from "./modes";

const colors = { bg: "#080d1c", panel: "#111a2e", text: "#f4f7ff", muted: "#94a8c7", accent: "#67e8f9", purple: "#a78bfa", danger: "#fb7185", green: "#6ee7b7" };
const statusLabel = { implemented: "IMPLEMENTED", partial: "PARTIAL", needs_permission: "NEEDS USER PERMISSION", needs_credential: "NEEDS CREDENTIAL" } as const;

type Props = { selectMode: (mode: OperatingMode) => void };
export function ModeDashboard({ selectMode }: Props) {
  return <ScrollView style={styles.flex} contentContainerStyle={styles.page}>
    <Text style={styles.title}>Salman Ka Bot</Text>
    <Text style={styles.subtitle}>Choose a capability mode. Each card opens a real workflow; permissions and credentials are never silently bypassed.</Text>
    {MODE_CATALOG.map(mode => <View key={mode.id} style={styles.card}>
      <View style={styles.cardHeader}><Text style={styles.cardTitle}>{mode.title}</Text><Text style={[styles.status, { color: mode.status === "implemented" ? colors.green : mode.status === "partial" ? colors.accent : mode.status === "needs_permission" ? colors.purple : colors.danger }]}>{statusLabel[mode.status]}</Text></View>
      <Text style={styles.body}>{mode.summary}</Text>
      <Text style={styles.requirements}>Requirement: {mode.requirements}</Text>
      <Pressable style={styles.button} onPress={() => selectMode(mode.id)}><Text style={styles.buttonText}>{mode.actionLabel}</Text></Pressable>
    </View>)}
  </ScrollView>;
}
const styles = StyleSheet.create({ flex: { flex: 1, backgroundColor: colors.bg }, page: { padding: 16, paddingBottom: 40, gap: 12 }, title: { color: colors.text, fontSize: 27, fontWeight: "800", marginTop: 10 }, subtitle: { color: colors.muted, lineHeight: 20, fontSize: 13 }, card: { backgroundColor: colors.panel, borderRadius: 16, padding: 15, gap: 8 }, cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }, cardTitle: { color: colors.text, fontSize: 16, fontWeight: "800", flex: 1 }, status: { fontSize: 10, fontWeight: "800" }, body: { color: colors.text, lineHeight: 20, fontSize: 14 }, requirements: { color: colors.muted, fontSize: 12, lineHeight: 18 }, button: { backgroundColor: "#2563eb", borderRadius: 12, padding: 13, alignItems: "center", marginTop: 3 }, buttonText: { color: "white", fontWeight: "800" } });
