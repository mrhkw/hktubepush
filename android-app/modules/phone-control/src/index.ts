import { requireNativeModule } from "expo-modules-core";

type Result = { ok: boolean; message: string };
type Snapshot = { packageName: string; labels: string[] };
type PhoneControlNative = {
  isAccessibilityEnabled(): Promise<boolean>;
  openAccessibilitySettings(): Promise<boolean>;
  getScreenSnapshot(): Promise<Snapshot>;
  clickText(text: string): Promise<Result>;
  typeText(text: string): Promise<Result>;
  scroll(direction: "up" | "down"): Promise<Result>;
  goBack(): Promise<Result>;
  launchApp(appName: string): Promise<Result>;
};

let nativeModule: PhoneControlNative | undefined;
try { nativeModule = requireNativeModule<PhoneControlNative>("HkTubePhoneControl"); } catch { nativeModule = undefined; }
const unavailable = async (): Promise<Result> => ({ ok: false, message: "Phone-control native code is available only in the installed Android APK, not Expo Go or Web Preview." });

export const phoneControlAvailable = Boolean(nativeModule);
export const isAccessibilityEnabled = async () => nativeModule?.isAccessibilityEnabled() ?? false;
export const openAccessibilitySettings = async () => nativeModule?.openAccessibilitySettings() ?? false;
export const getScreenSnapshot = async (): Promise<Snapshot> => nativeModule?.getScreenSnapshot() ?? { packageName: "", labels: [] };
export const clickText = async (text: string): Promise<Result> => nativeModule?.clickText(text) ?? unavailable();
export const typeText = async (text: string): Promise<Result> => nativeModule?.typeText(text) ?? unavailable();
export const scroll = async (direction: "up" | "down"): Promise<Result> => nativeModule?.scroll(direction) ?? unavailable();
export const goBack = async (): Promise<Result> => nativeModule?.goBack() ?? unavailable();
export const launchApp = async (appName: string): Promise<Result> => nativeModule?.launchApp(appName) ?? unavailable();
