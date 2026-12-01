import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Pluggable persistence backend for session IDs, visitor tokens, and cached messages.
 * Defaults to `@react-native-async-storage/async-storage`, and can be overridden with
 * MMKV, SecureStore, Keychain, or an in-memory map in tests.
 */
export interface ChattyStorage {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
  removeItem(key: string): Promise<void> | void;
}

const defaultAsyncStorage: ChattyStorage = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
};

let activeStorage: ChattyStorage = defaultAsyncStorage;

/** Override the default storage backend used by session helpers and `useChattyChat`. */
export function setChattyStorage(storage: ChattyStorage): void {
  activeStorage = storage;
}

/** Return the currently configured default storage backend. */
export function getChattyStorage(): ChattyStorage {
  return activeStorage;
}

/** Restore the default `@react-native-async-storage/async-storage` backend. */
export function resetChattyStorage(): void {
  activeStorage = defaultAsyncStorage;
}

interface CryptoLike {
  getRandomValues?: <T extends ArrayBufferView>(array: T) => T;
  randomUUID?: () => string;
}

let fallbackCounter = 0;

/**
 * Generates a high-entropy hex identifier using CSPRNG (`crypto.getRandomValues`
 * or `crypto.randomUUID`) whenever available in the JS runtime, with a multi-source
 * mixed fallback for stripped Hermes environments without a WebCrypto polyfill.
 */
export function generateSecureId(byteLength = 16): string {
  const bytes = Math.max(4, byteLength);
  const cryptoObj = (globalThis as { crypto?: CryptoLike }).crypto;

  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    const buf = new Uint8Array(bytes);
    cryptoObj.getRandomValues(buf);
    let hex = "";
    for (let i = 0; i < buf.length; i++) {
      hex += buf[i].toString(16).padStart(2, "0");
    }
    return hex;
  }

  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    let hex = "";
    while (hex.length < bytes * 2) {
      hex += cryptoObj.randomUUID().replace(/-/g, "");
    }
    return hex.slice(0, bytes * 2);
  }

  // Fallback for environments lacking WebCrypto: mix high-resolution time,
  // monotonic counter, and xorshift-whitened entropy across independent rounds.
  fallbackCounter = (fallbackCounter + 1) >>> 0;
  const perfNow =
    typeof (globalThis as { performance?: { now?: () => number } }).performance?.now === "function"
      ? (globalThis as { performance: { now: () => number } }).performance.now()
      : 0;
  let state = (Date.now() ^ Math.floor(perfNow * 1e6) ^ (fallbackCounter * 0x9e3779b1)) >>> 0;
  let hex = "";
  for (let i = 0; i < bytes; i++) {
    state ^= (Math.floor(Math.random() * 0x100000000) >>> 0);
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    hex += ((state >>> 0) & 0xff).toString(16).padStart(2, "0");
  }
  return hex;
}

function sessionKey(botId: string, hostKey: string): string {
  return `chatty_sid_${botId}_${hostKey}`;
}

function visitorTokenKey(botId: string, hostKey: string): string {
  return `chatty_vtok_${botId}_${hostKey}`;
}

/** Retrieves the persisted session id without creating one, if present. */
export async function getSessionId(
  botId: string,
  hostKey = "app",
  storage: ChattyStorage = activeStorage
): Promise<string | null> {
  const existing = await storage.getItem(sessionKey(botId, hostKey));
  return existing && existing.trim().length > 0 ? existing.trim() : null;
}

/**
 * Mirrors the web widget's session id scheme (`chatty_sid_{botId}_{hostKey}` in
 * localStorage) so the same visitor is recognized whether they arrive via web
 * or the native app, when `hostKey` is shared deliberately.
 */
export async function getOrCreateSessionId(
  botId: string,
  hostKey = "app",
  storage: ChattyStorage = activeStorage
): Promise<string> {
  const existing = await getSessionId(botId, hostKey, storage);
  if (existing) return existing;
  return newSession(botId, hostKey, storage);
}

/** Persists an explicit session id (e.g., returned by `POST /api/widget/identity`). */
export async function setSessionId(
  botId: string,
  sessionId: string,
  hostKey = "app",
  storage: ChattyStorage = activeStorage
): Promise<void> {
  await storage.setItem(sessionKey(botId, hostKey), sessionId);
}

/** Overwrites the stored session id with a fresh one — used by the "clear chat" action. */
export async function newSession(
  botId: string,
  hostKey = "app",
  storage: ChattyStorage = activeStorage
): Promise<string> {
  const key = sessionKey(botId, hostKey);
  const sid = `v-${generateSecureId(16)}`;
  await storage.setItem(key, sid);
  return sid;
}

/** Retrieves the persisted credentialed visitor token (`X-Chatty-Visitor`), if any. */
export async function getVisitorToken(
  botId: string,
  hostKey = "app",
  storage: ChattyStorage = activeStorage
): Promise<string | null> {
  const token = await storage.getItem(visitorTokenKey(botId, hostKey));
  return token && token.trim().length > 0 ? token.trim() : null;
}

/** Persists a credentialed visitor token returned by `POST /api/widget/identity`. */
export async function setVisitorToken(
  botId: string,
  token: string,
  hostKey = "app",
  storage: ChattyStorage = activeStorage
): Promise<void> {
  await storage.setItem(visitorTokenKey(botId, hostKey), token);
}

/** Clears any persisted visitor token (e.g. during logout). */
export async function clearVisitorToken(
  botId: string,
  hostKey = "app",
  storage: ChattyStorage = activeStorage
): Promise<void> {
  await storage.removeItem(visitorTokenKey(botId, hostKey));
}

/** Clears both persisted session id and visitor token. */
export async function clearSession(
  botId: string,
  hostKey = "app",
  storage: ChattyStorage = activeStorage
): Promise<void> {
  await storage.removeItem(sessionKey(botId, hostKey));
  await storage.removeItem(visitorTokenKey(botId, hostKey));
}
