export declare const DEFAULT_BASE_URL = "https://api.chatty.personaliai.com";
/** Optional per-section hex color overrides matching backend `WidgetColorScheme`. */
export interface ChattySectionColors {
    bg?: string;
    text?: string;
    icon?: string;
}
/** Per-section color overrides from the dashboard's color_scheme editor —
 * mirrors EmbedClient.tsx's own shape (each section optional, hex strings). */
export interface ChattyColorScheme {
    header?: ChattySectionColors;
    botBubble?: ChattySectionColors;
    userBubble?: ChattySectionColors;
    inputBar?: ChattySectionColors;
    sendBtn?: ChattySectionColors;
    /** @deprecated Legacy alias kept for backward compatibility; prefer `sendBtn`. */
    sendButton?: ChattySectionColors;
    launcher?: ChattySectionColors;
}
export interface ChattyTheme {
    name?: string;
    primary_color?: string;
    /** "style:logoBgColor:launcherShape" */
    widget_style?: string;
    logo_url?: string;
    welcome_message?: string;
    send_button_style?: string;
    conversation_starters?: string[];
    teaser_message?: string;
    avatar_icon?: string;
    avatar_url?: string;
    /** Hides the "Powered by Chatty" footer when true. */
    hide_branding?: boolean;
    /** When true, assistant bubbles show a small "AI"/"HUMAN AGENT" label above
     * the text (poll-sourced messages are always human — see useChattyChat). */
    show_sender_tag?: boolean;
    color_scheme?: ChattyColorScheme;
    voice_enabled?: boolean;
}
/** Credentialed visitor identity returned by `POST /api/widget/identity`. */
export interface ChattyIdentity {
    visitor_token: string;
    session_id: string;
    expires_at: string;
}
export interface ChattyVoiceToken {
    serverUrl: string;
    participantToken: string;
    roomName: string;
    participantName: string;
}
export interface ChattyVoiceTokenOptions {
    sessionId: string;
    participantName?: string;
    visitorTimezone?: string;
    roomNonce?: string;
    voiceLanguage?: string;
}
export interface ChattyVoiceConfig {
    enabled: boolean;
    mode: string;
    welcome_message: string;
    expression_enabled: boolean;
    visualizer: string;
    agent_name: string;
    stt_language: string;
    max_duration_minutes: number;
    [key: string]: unknown;
}
export interface ChattyVoiceResetResponse {
    success: boolean;
    session_id: string;
    reset: boolean;
}
export interface ChattyPushRegistrationParams {
    sessionId?: string;
    externalId?: string;
    subscriptionId?: string;
    platform?: "react_native" | "ios" | "android" | "web" | "webview";
    channel?: string;
    metadata?: Record<string, string>;
}
export interface ChattyPushRegistrationResponse {
    registered: boolean;
    id?: string | null;
}
export interface ChattyStreamCallbacks {
    onDone?: (reply: string) => void;
    onPaused?: () => void;
}
export interface ChattyStreamResult {
    reply: string;
    aiPaused: boolean;
}
export interface ChattyChatResponse {
    reply: string;
    session_id: string;
    ai_paused?: boolean;
}
export interface ChattyMediaResponse extends ChattyChatResponse {
    file_url?: string;
    file_type?: string;
}
export interface ChattyPollMessage {
    content: string;
    created_at: string;
    sender: string;
    sender_name?: string;
    sender_avatar?: string;
}
export interface ChattyPollResponse {
    messages: ChattyPollMessage[];
    ai_paused?: boolean;
    assigned_agent_name?: string;
    assigned_agent_avatar?: string;
}
export interface ChattyClientOptions {
    botId: string;
    /** Override the backend base URL (defaults to the production Cloud Run service). */
    baseUrl?: string;
    /** Sent as the `host` field, but advisory only — the backend doesn't use it for access
     * control. See ChattyRateLimitError for how allowed_domains is actually enforced. */
    host?: string;
    /** Optional `X-Chatty-Visitor` credential token attached to widget & voice requests. */
    visitorToken?: string;
    /** Request timeout in milliseconds (defaults to 120000ms). */
    timeoutMs?: number;
}
/**
 * Hermes-safe URL + query builder that preserves custom path prefixes on `baseUrl`
 * (e.g. `https://corp.example.com/chatty-proxy` + `/api/widget/theme`).
 * Avoids `new URL(...).searchParams.set(...)` which throws or strips prefixes on Hermes.
 */
export declare function buildUrl(baseUrl: string, path: string, params?: Record<string, string | undefined>): string;
/**
 * HTTP client for the Chatty widget & voice API (`/api/widget/*`).
 *
 * Supports optional credentialed visitor identity via `ensureIdentity()` /
 * `identify()` / `logout()`, automatically attaching the `X-Chatty-Visitor`
 * header to all widget and voice requests once set.
 */
export declare class ChattyClient {
    private baseUrl;
    private botId;
    private host?;
    private visitorToken?;
    private timeoutMs;
    constructor(options: ChattyClientOptions);
    /** Returns the current `X-Chatty-Visitor` credential token, if set. */
    getVisitorToken(): string | undefined;
    /** Sets or clears the `X-Chatty-Visitor` credential token attached to widget & voice requests. */
    setVisitorToken(token: string | null | undefined): void;
    private buildHeaders;
    private fetchWithTimeout;
    private checkResponseStatus;
    /**
     * Exchanges an anonymous or host-signed identity JWT for a credentialed
     * visitor session (`POST /api/widget/identity`) and stores the returned
     * `visitor_token` for subsequent `X-Chatty-Visitor` requests.
     */
    ensureIdentity(identityToken?: string, options?: {
        newConversation?: boolean;
    }): Promise<ChattyIdentity>;
    /** Convenience wrapper around `ensureIdentity` for host-signed contact identity JWTs. */
    identify(identityToken: string): Promise<ChattyIdentity>;
    /**
     * Revokes the active credentialed visitor session (`POST /api/widget/identity/logout`)
     * and always clears the locally stored `X-Chatty-Visitor` token.
     */
    logout(): Promise<void>;
    getTheme(): Promise<ChattyTheme>;
    private streamViaXhr;
    /**
     * Streams the assistant reply token-by-token via SSE.
     *
     * Parses the backend wire format (`{"type":"token","text":"..."}`,
     * `{"type":"done","reply":"..."}`, `{"type":"paused"}`,
     * `{"type":"error","detail":"..."}`) with legacy fallback (`{"token":"..."}` /
     * `{"done":true}`). Automatically handles Hermes by using `res.body.getReader()`
     * when available, progressive `XMLHttpRequest.onprogress` in React Native runtimes,
     * or buffered SSE parsing via `res.text()`.
     */
    sendMessageStream(sessionId: string, text: string, onToken: (token: string) => void, visitorTimezone?: string, callbacks?: ChattyStreamCallbacks): Promise<ChattyStreamResult>;
    sendMessage(sessionId: string, text: string, visitorTimezone?: string): Promise<ChattyChatResponse>;
    /**
     * Send an image/file attachment. `file` must be a React Native file-uri descriptor
     * ({ uri, name, type }) as accepted by RN's FormData/Blob polyfill.
     */
    sendMedia(sessionId: string, file: {
        uri: string;
        name: string;
        type: string;
    }, text?: string, visitorTimezone?: string): Promise<ChattyMediaResponse>;
    /**
     * Server-side speech-to-text for a recorded voice note (mic button). Accepts
     * wav/mp3/ogg/aac/aiff/flac (not webm) up to 10MB. Returns the transcribed text, or ""
     * if speech wasn't detected. This SDK doesn't record audio itself — bring your own
     * recorder (e.g. expo-av) and pass the resulting file here.
     */
    transcribe(file: {
        uri: string;
        name: string;
        type: string;
    }): Promise<string>;
    /**
     * Create a short-lived LiveKit participant token. API keys and provider
     * credentials never leave Chatty's backend. Connect the returned values with
     * the official `@livekit/react-native` client in the host application.
     */
    createVoiceToken(sessionId: string, participantName?: string, visitorTimezone?: string, options?: {
        roomNonce?: string;
        voiceLanguage?: string;
    }): Promise<ChattyVoiceToken>;
    createVoiceToken(options: ChattyVoiceTokenOptions): Promise<ChattyVoiceToken>;
    /** Resets the conversation history for a credentialed voice session (`POST /api/widget/voice/reset`). */
    resetVoiceSession(sessionId: string): Promise<ChattyVoiceResetResponse>;
    /** Fetches the bot's public voice-agent configuration (`GET /api/widget/voice/config`). */
    getVoiceConfig(): Promise<ChattyVoiceConfig>;
    /** Registers a native or OneSignal push subscription (`POST /api/widget/notifications/register`). */
    registerPushToken(params: ChattyPushRegistrationParams): Promise<ChattyPushRegistrationResponse>;
    /** Submits per-message thumbs feedback (`"up"` or `"down"`) via `POST /api/widget/feedback`. */
    submitFeedback(sessionId: string, rating: "up" | "down"): Promise<{
        ok: boolean;
    }>;
    /** Submits a post-chat CSAT rating (1..5 stars + optional comment) via `POST /api/widget/csat`. */
    submitCsat(sessionId: string, rating: number, comment?: string): Promise<{
        ok: boolean;
        updated?: boolean;
    }>;
    /** Poll for new messages (e.g. from a human agent) since the given ISO timestamp. */
    poll(sessionId: string, after: string): Promise<ChattyPollResponse>;
}
export declare class ChattyRateLimitError extends Error {
    constructor();
}
/** Thrown when a widget/voice request is rejected with HTTP 403. */
export declare class ChattyDomainNotAllowedError extends Error {
    constructor();
}
/** Thrown when the SSE stream emits an explicit `{"type":"error","detail":"..."}` event. */
export declare class ChattyStreamError extends Error {
    readonly detail: string;
    constructor(detail: string);
}
