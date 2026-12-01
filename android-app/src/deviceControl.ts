import { NativeModules, Platform } from "react-native";

type NativeController = {
  isEnabled(): Promise<boolean>;
  openSettings(): Promise<boolean>;
  getScreenText(): Promise<string>;
  tap(x: number, y: number): Promise<boolean>;
  setFocusedText(value: string): Promise<boolean>;
  captureScreen(): Promise<string>;
};

const native = NativeModules.SalmanAccessibilityController as NativeController | undefined;
const controller = (): NativeController => {
  if (Platform.OS !== "android" || !native) throw new Error("Android Accessibility Controller is unavailable. Rebuild the Android app with the native config plugin.");
  return native;
};

export const isDeviceControlEnabled = () => controller().isEnabled();
export const openDeviceControlSettings = () => controller().openSettings();
export const readCurrentScreen = () => controller().getScreenText();
export const tapScreenPoint = (x: number, y: number) => {
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > 10000 || y > 10000) throw new Error("Screen coordinates are outside the permitted range.");
  return controller().tap(x, y);
};
export const typeIntoFocusedField = (value: string) => {
  if (!value.trim() || value.length > 4000) throw new Error("Text must contain 1 to 4000 characters.");
  return controller().setFocusedText(value);
};
export const captureCurrentScreen = () => controller().captureScreen();
