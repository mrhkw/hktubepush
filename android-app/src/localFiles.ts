import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";

const FILES_KEY = "hktube-agent:local-files:v1";
const FILES_DIR = `${FileSystem.documentDirectory ?? ""}local-files/`;
const MAX_FILE_BYTES = 250 * 1024 * 1024;
const MAX_LIBRARY_BYTES = 1024 * 1024 * 1024;
export type LocalFile = { id: string; name: string; mimeType: string; sizeBytes: number; uri: string; importedAt: string };

export const listLocalFiles = async (): Promise<LocalFile[]> => {
  try {
    const value = await AsyncStorage.getItem(FILES_KEY);
    return value ? JSON.parse(value) as LocalFile[] : [];
  } catch { return []; }
};

export const addFilesToLibrary = async (): Promise<LocalFile[]> => {
  if (!FileSystem.documentDirectory) throw new Error("Private app storage is unavailable");
  const picked = await DocumentPicker.getDocumentAsync({
    type: ["image/*", "video/*", "application/pdf", "text/*", "application/zip"],
    multiple: true,
    copyToCacheDirectory: false,
  });
  if (picked.canceled) return listLocalFiles();
  if (picked.assets.length > 10) throw new Error("Select no more than 10 files at a time");
  const files = await listLocalFiles();
  const assets = picked.assets;
  const sizes = assets.map(asset => asset.size);
  if (!sizes.every((size): size is number => typeof size === "number" && Number.isFinite(size) && size >= 0)) throw new Error("Could not verify the size of every selected file. Choose files with readable size metadata.");
  const oversizedIndex = sizes.findIndex(size => size > MAX_FILE_BYTES);
  if (oversizedIndex >= 0) throw new Error(`${assets[oversizedIndex]?.name ?? "Selected file"} exceeds the 250 MB per-file limit`);
  if (files.reduce((sum, file) => sum + file.sizeBytes, 0) + sizes.reduce((sum, size) => sum + size, 0) > MAX_LIBRARY_BYTES) throw new Error("The private file shelf is limited to 1 GB. Delete some saved files before importing more.");
  await FileSystem.makeDirectoryAsync(FILES_DIR, { intermediates: true });
  const imported: LocalFile[] = [];
  const destinations: string[] = [];
  try {
    for (const [index, asset] of assets.entries()) {
      const size = sizes[index] ?? 0;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const safeName = asset.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
      const uri = `${FILES_DIR}${id}-${safeName}`;
      destinations.push(uri);
      await FileSystem.copyAsync({ from: asset.uri, to: uri });
      const copiedInfo = await FileSystem.getInfoAsync(uri);
      const copiedSize = "size" in copiedInfo ? copiedInfo.size : undefined;
      if (!copiedInfo.exists || typeof copiedSize !== "number" || copiedSize !== size || copiedSize > MAX_FILE_BYTES) throw new Error(`Could not verify the copied size of ${asset.name}; the file was rejected.`);
      imported.push({ id, name: asset.name.slice(0, 180), mimeType: asset.mimeType ?? "application/octet-stream", sizeBytes: size, uri, importedAt: new Date().toISOString() });
    }
  } catch (error) {
    await Promise.all(destinations.map(uri => FileSystem.deleteAsync(uri, { idempotent: true })));
    throw error;
  }
  const combined = [...imported, ...files];
  const next = combined.slice(0, 200);
  await AsyncStorage.setItem(FILES_KEY, JSON.stringify(next));
  for (const dropped of combined.slice(200)) await FileSystem.deleteAsync(dropped.uri, { idempotent: true });
  return next;
};

export const deleteLocalFile = async (id: string): Promise<LocalFile[]> => {
  const files = await listLocalFiles();
  const target = files.find(file => file.id === id);
  if (target) await FileSystem.deleteAsync(target.uri, { idempotent: true });
  const next = files.filter(file => file.id !== id);
  await AsyncStorage.setItem(FILES_KEY, JSON.stringify(next));
  return next;
};
