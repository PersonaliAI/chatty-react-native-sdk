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
/** Override the default storage backend used by session helpers and `useChattyChat`. */
export declare function setChattyStorage(storage: ChattyStorage): void;
/** Return the currently configured default storage backend. */
export declare function getChattyStorage(): ChattyStorage;
/** Restore the default `@react-native-async-storage/async-storage` backend. */
export declare function resetChattyStorage(): void;
/**
 * Generates a high-entropy hex identifier using CSPRNG (`crypto.getRandomValues`
 * or `crypto.randomUUID`) whenever available in the JS runtime, with a multi-source
 * mixed fallback for stripped Hermes environments without a WebCrypto polyfill.
 */
export declare function generateSecureId(byteLength?: number): string;
/** Retrieves the persisted session id without creating one, if present. */
export declare function getSessionId(botId: string, hostKey?: string, storage?: ChattyStorage): Promise<string | null>;
/**
 * Mirrors the web widget's session id scheme (`chatty_sid_{botId}_{hostKey}` in
 * localStorage) so the same visitor is recognized whether they arrive via web
 * or the native app, when `hostKey` is shared deliberately.
 */
export declare function getOrCreateSessionId(botId: string, hostKey?: string, storage?: ChattyStorage): Promise<string>;
/** Persists an explicit session id (e.g., returned by `POST /api/widget/identity`). */
export declare function setSessionId(botId: string, sessionId: string, hostKey?: string, storage?: ChattyStorage): Promise<void>;
/** Overwrites the stored session id with a fresh one — used by the "clear chat" action. */
export declare function newSession(botId: string, hostKey?: string, storage?: ChattyStorage): Promise<string>;
/** Retrieves the persisted credentialed visitor token (`X-Chatty-Visitor`), if any. */
export declare function getVisitorToken(botId: string, hostKey?: string, storage?: ChattyStorage): Promise<string | null>;
/** Persists a credentialed visitor token returned by `POST /api/widget/identity`. */
export declare function setVisitorToken(botId: string, token: string, hostKey?: string, storage?: ChattyStorage): Promise<void>;
/** Clears any persisted visitor token (e.g. during logout). */
export declare function clearVisitorToken(botId: string, hostKey?: string, storage?: ChattyStorage): Promise<void>;
/** Clears both persisted session id and visitor token. */
export declare function clearSession(botId: string, hostKey?: string, storage?: ChattyStorage): Promise<void>;
