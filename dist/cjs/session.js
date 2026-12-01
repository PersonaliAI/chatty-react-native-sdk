"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setChattyStorage = setChattyStorage;
exports.getChattyStorage = getChattyStorage;
exports.resetChattyStorage = resetChattyStorage;
exports.generateSecureId = generateSecureId;
exports.getSessionId = getSessionId;
exports.getOrCreateSessionId = getOrCreateSessionId;
exports.setSessionId = setSessionId;
exports.newSession = newSession;
exports.getVisitorToken = getVisitorToken;
exports.setVisitorToken = setVisitorToken;
exports.clearVisitorToken = clearVisitorToken;
exports.clearSession = clearSession;
const async_storage_1 = __importDefault(require("@react-native-async-storage/async-storage"));
const defaultAsyncStorage = {
    getItem: (key) => async_storage_1.default.getItem(key),
    setItem: (key, value) => async_storage_1.default.setItem(key, value),
    removeItem: (key) => async_storage_1.default.removeItem(key),
};
let activeStorage = defaultAsyncStorage;
/** Override the default storage backend used by session helpers and `useChattyChat`. */
function setChattyStorage(storage) {
    activeStorage = storage;
}
/** Return the currently configured default storage backend. */
function getChattyStorage() {
    return activeStorage;
}
/** Restore the default `@react-native-async-storage/async-storage` backend. */
function resetChattyStorage() {
    activeStorage = defaultAsyncStorage;
}
let fallbackCounter = 0;
/**
 * Generates a high-entropy hex identifier using CSPRNG (`crypto.getRandomValues`
 * or `crypto.randomUUID`) whenever available in the JS runtime, with a multi-source
 * mixed fallback for stripped Hermes environments without a WebCrypto polyfill.
 */
function generateSecureId(byteLength = 16) {
    const bytes = Math.max(4, byteLength);
    const cryptoObj = globalThis.crypto;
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
    const perfNow = typeof globalThis.performance?.now === "function"
        ? globalThis.performance.now()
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
function sessionKey(botId, hostKey) {
    return `chatty_sid_${botId}_${hostKey}`;
}
function visitorTokenKey(botId, hostKey) {
    return `chatty_vtok_${botId}_${hostKey}`;
}
/** Retrieves the persisted session id without creating one, if present. */
async function getSessionId(botId, hostKey = "app", storage = activeStorage) {
    const existing = await storage.getItem(sessionKey(botId, hostKey));
    return existing && existing.trim().length > 0 ? existing.trim() : null;
}
/**
 * Mirrors the web widget's session id scheme (`chatty_sid_{botId}_{hostKey}` in
 * localStorage) so the same visitor is recognized whether they arrive via web
 * or the native app, when `hostKey` is shared deliberately.
 */
async function getOrCreateSessionId(botId, hostKey = "app", storage = activeStorage) {
    const existing = await getSessionId(botId, hostKey, storage);
    if (existing)
        return existing;
    return newSession(botId, hostKey, storage);
}
/** Persists an explicit session id (e.g., returned by `POST /api/widget/identity`). */
async function setSessionId(botId, sessionId, hostKey = "app", storage = activeStorage) {
    await storage.setItem(sessionKey(botId, hostKey), sessionId);
}
/** Overwrites the stored session id with a fresh one — used by the "clear chat" action. */
async function newSession(botId, hostKey = "app", storage = activeStorage) {
    const key = sessionKey(botId, hostKey);
    const sid = `v-${generateSecureId(16)}`;
    await storage.setItem(key, sid);
    return sid;
}
/** Retrieves the persisted credentialed visitor token (`X-Chatty-Visitor`), if any. */
async function getVisitorToken(botId, hostKey = "app", storage = activeStorage) {
    const token = await storage.getItem(visitorTokenKey(botId, hostKey));
    return token && token.trim().length > 0 ? token.trim() : null;
}
/** Persists a credentialed visitor token returned by `POST /api/widget/identity`. */
async function setVisitorToken(botId, token, hostKey = "app", storage = activeStorage) {
    await storage.setItem(visitorTokenKey(botId, hostKey), token);
}
/** Clears any persisted visitor token (e.g. during logout). */
async function clearVisitorToken(botId, hostKey = "app", storage = activeStorage) {
    await storage.removeItem(visitorTokenKey(botId, hostKey));
}
/** Clears both persisted session id and visitor token. */
async function clearSession(botId, hostKey = "app", storage = activeStorage) {
    await storage.removeItem(sessionKey(botId, hostKey));
    await storage.removeItem(visitorTokenKey(botId, hostKey));
}
