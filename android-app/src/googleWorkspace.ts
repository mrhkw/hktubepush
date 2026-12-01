import * as AuthSession from "expo-auth-session";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

const TOKEN_KEY = "salman-agent:google-oauth-access-token";
const DISCOVERY: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
  revocationEndpoint: "https://oauth2.googleapis.com/revoke",
};
export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/drive.readonly",
];

export const createGoogleAuthRequest = (clientId: string) => AuthSession.AuthRequest
  ? new AuthSession.AuthRequest({
      clientId,
      scopes: GOOGLE_SCOPES,
      responseType: AuthSession.ResponseType.Token,
      redirectUri: AuthSession.makeRedirectUri({ scheme: "salmanagent" }),
      usePKCE: false,
      extraParams: { access_type: "online", include_granted_scopes: "true", prompt: "consent" },
    })
  : null;

export const saveGoogleAccessToken = async (token: string): Promise<void> => {
  if (!token || token.length < 20) throw new Error("Google did not return a valid access token.");
  await SecureStore.setItemAsync(TOKEN_KEY, token);
};
export const disconnectGoogle = async (): Promise<void> => {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (token) {
    try { await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" }); } catch { /* Local credential is still deleted. */ }
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
};
const googleFetch = async <T>(url: string): Promise<T> => {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (!token) throw new Error("Connect your Google account first.");
  const response = await fetch(url, { headers: { authorization: `Bearer ${token}`, accept: "application/json" } });
  if (!response.ok) throw new Error(`Google API request failed (HTTP ${response.status}). Check account consent and API enablement.`);
  return response.json() as Promise<T>;
};
export const getGoogleProfile = () => googleFetch<{ email: string; name: string; picture?: string }>("https://www.googleapis.com/oauth2/v2/userinfo");
export const listGmailMessages = (query = "newer_than:7d", maxResults = 10) => googleFetch<{ messages?: Array<{ id: string; threadId: string }>; resultSizeEstimate: number }>(`https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(query)}&maxResults=${Math.max(1, Math.min(25, maxResults))}`);
export const listDriveFiles = (pageSize = 20) => googleFetch<{ files: Array<{ id: string; name: string; mimeType: string; modifiedTime?: string; webViewLink?: string }> }>(`https://www.googleapis.com/drive/v3/files?pageSize=${Math.max(1, Math.min(50, pageSize))}&orderBy=modifiedTime%20desc&fields=files(id,name,mimeType,modifiedTime,webViewLink)`);
