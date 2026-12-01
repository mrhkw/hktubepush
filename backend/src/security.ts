import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { URL } from "node:url";

export const redactSecrets = (value: unknown): unknown => {
  if (typeof value === "string") return value.replace(/(sk-[A-Za-z0-9_-]{8,}|gsk_[A-Za-z0-9_-]{8,}|AIza[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9_-]{8,})/g, "[REDACTED]");
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [/key|token|secret|password|authorization|apiKey/i.test(key) ? key : key, /key|token|secret|password|authorization|apiKey/i.test(key) ? "[REDACTED]" : redactSecrets(item)]));
  return value;
};

const privateIp = (hostname: string): boolean => {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (isIP(lower) === 4) {
    const octets = lower.split(".").map(Number);
    const a = octets[0] ?? -1;
    const b = octets[1] ?? -1;
    const c = octets[2] ?? -1;
    return a === 0 || a === 10 || a === 127 || a >= 224 || a === 169 && b === 254
      || a === 172 && b >= 16 && b <= 31
      || a === 192 && (b === 168 || b === 0 && [0, 2].includes(c))
      || a === 100 && b >= 64 && b <= 127
      || a === 198 && (b === 18 || b === 19 || b === 51 && c === 100)
      || a === 203 && b === 0 && c === 113
      || a >= 240;
  }
  if (isIP(lower) === 6) {
    return lower === "::" || lower === "::1" || lower.startsWith("::ffff:")
      || lower.startsWith("fc") || lower.startsWith("fd")
      || /^fe[89ab]/.test(lower) || lower.startsWith("ff")
      || lower.startsWith("2001:0") || lower.startsWith("2002:")
      || lower.startsWith("64:ff9b:");
  }
  return lower === "localhost" || lower.endsWith(".localhost") || lower.endsWith(".local")
    || lower.endsWith(".internal") || lower.endsWith(".test");
};

export const assertSafeHttpUrl = (raw: string, allowlist: string[] = []): URL => {
  const url = new URL(raw);
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error("Only HTTP(S) URLs are allowed");
  if (privateIp(url.hostname)) throw new Error("Private/local network URLs are not allowed");
  if (allowlist.length && !allowlist.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`))) throw new Error("URL is outside the configured allowlist");
  url.username = "";
  url.password = "";
  return url;
};

export const hashSha256 = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");

export const makeApprovalToken = () => randomBytes(24).toString("base64url");
export const safeEqual = (left: string, right: string) => {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
};

export const assertSafeHttpsUrl = (raw: string, allowlist: string[] = []): URL => {
  const url = assertSafeHttpUrl(raw, allowlist);
  if (url.protocol !== "https:") throw new Error("External connectors require HTTPS.");
  return url;
};
