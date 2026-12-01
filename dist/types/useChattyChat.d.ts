import { ChattyClientOptions, ChattyIdentity, ChattyPushRegistrationParams, ChattyPushRegistrationResponse, ChattyTheme } from "./api";
import { ChattyStorage } from "./session";
export type ChattyRole = "user" | "assistant" | "agent";
export interface ChattyMessage {
    id: string;
    role: ChattyRole;
    text: string;
    createdAt: string;
    fileUrl?: string;
    fileType?: string;
}
export interface UseChattyChatOptions extends ChattyClientOptions {
    /** Distinguishes sessions across multiple native apps embedding the same bot. Defaults to "app". */
    hostKey?: string;
    /** Poll interval (ms) for human-agent messages while the chat is open. Defaults to 4000, matching the web widget. */
    pollIntervalMs?: number;
    visitorTimezone?: string;
    /** Optional custom storage backend (defaults to AsyncStorage / configured ChattyStorage). */
    storage?: ChattyStorage;
}
export interface UseChattyChatResult {
    theme: ChattyTheme | null;
    ready: boolean;
    sessionId: string | null;
    visitorToken: string | null;
    messages: ChattyMessage[];
    sending: boolean;
    aiPaused: boolean;
    error: string | null;
    sendText: (text: string) => Promise<void>;
    sendImage: (file: {
        uri: string;
        name: string;
        type: string;
    }, caption?: string) => Promise<void>;
    /** Clears the local conversation and starts a fresh session — the native equivalent
     * of web's header "clear chat" button. */
    clearChat: () => Promise<void>;
    /** Exchanges a host-signed identity JWT for a credentialed visitor session (`X-Chatty-Visitor`). */
    identify: (identityToken: string) => Promise<ChattyIdentity>;
    /** Revokes the active credentialed visitor session and resets to a fresh anonymous session. */
    logout: () => Promise<void>;
    /** Registers a native or OneSignal push subscription bound to the active bot & session. */
    registerPushToken: (params: Omit<ChattyPushRegistrationParams, "sessionId">) => Promise<ChattyPushRegistrationResponse>;
    /** Submits per-message thumbs feedback (`"up"` or `"down"`). */
    submitFeedback: (rating: "up" | "down") => Promise<void>;
    /** Submits post-chat CSAT feedback (1..5 stars + optional comment). */
    submitCsat: (rating: number, comment?: string) => Promise<void>;
}
/**
 * Drives a full Chatty conversation: loads bot theme/config, manages the
 * persistent session id & visitor credential, sends messages (with Hermes-safe
 * SSE streaming), and polls for human-agent replies while foregrounded.
 */
export declare function useChattyChat(options: UseChattyChatOptions): UseChattyChatResult;
