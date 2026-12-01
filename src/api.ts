export const DEFAULT_BASE_URL = "https://api.chatty.personaliai.com";

const DEFAULT_TIMEOUT_MS = 120_000;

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
export function buildUrl(
  baseUrl: string,
  path: string,
  params: Record<string, string | undefined> = {}
): string {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const basePath = `${normalizedBase}${normalizedPath}`;

  const queryParts: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) {
      queryParts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
    }
  }
  if (queryParts.length === 0) return basePath;
  const separator = basePath.includes("?") ? "&" : "?";
  return `${basePath}${separator}${queryParts.join("&")}`;
}

function safeTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function decodeUtf8(bytes: Uint8Array): string {
  const TextDecoderCtor = (globalThis as { TextDecoder?: new () => { decode(input?: Uint8Array, opts?: { stream?: boolean }): string } }).TextDecoder;
  if (typeof TextDecoderCtor === "function") {
    return new TextDecoderCtor().decode(bytes);
  }
  // Pure JS UTF-8 fallback when TextDecoder is unavailable on minimal Hermes builds.
  let out = "";
  let i = 0;
  while (i < bytes.length) {
    const c = bytes[i++];
    if (c < 0x80) {
      out += String.fromCharCode(c);
    } else if (c < 0xe0 && i < bytes.length) {
      out += String.fromCharCode(((c & 0x1f) << 6) | (bytes[i++] & 0x3f));
    } else if (c < 0xf0 && i + 1 < bytes.length) {
      out += String.fromCharCode(
        ((c & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f)
      );
    } else if (i + 2 < bytes.length) {
      const codePoint =
        (((c & 0x07) << 18) |
          ((bytes[i++] & 0x3f) << 12) |
          ((bytes[i++] & 0x3f) << 6) |
          (bytes[i++] & 0x3f)) -
        0x10000;
      out += String.fromCharCode(0xd800 + (codePoint >> 10), 0xdc00 + (codePoint & 0x3ff));
    }
  }
  return out;
}

interface SseParseState {
  buffer: string;
  accumulated: string;
  finalReply: string | null;
  emittedAny: boolean;
  sawDone: boolean;
  aiPaused: boolean;
}

function createSseState(): SseParseState {
  return {
    buffer: "",
    accumulated: "",
    finalReply: null,
    emittedAny: false,
    sawDone: false,
    aiPaused: false,
  };
}

function processSseChunk(
  chunk: string,
  state: SseParseState,
  onToken: (token: string) => void,
  callbacks?: ChattyStreamCallbacks,
  flushRemainder = false
): void {
  state.buffer += chunk;
  const lines = state.buffer.split(/\r?\n/);
  state.buffer = flushRemainder ? "" : lines.pop() ?? "";

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith("data:")) continue;
    const dataStr = line.slice(5).trim();
    if (!dataStr || dataStr === "[DONE]") continue;

    let data: Record<string, unknown>;
    try {
      const parsed = JSON.parse(dataStr);
      if (!parsed || typeof parsed !== "object") continue;
      data = parsed as Record<string, unknown>;
    } catch {
      // Ignore malformed SSE lines rather than crashing the stream.
      continue;
    }

    const eventType = typeof data.type === "string" ? data.type : null;
    if (eventType !== null) {
      switch (eventType) {
        case "token":
        case "delta": {
          if (state.sawDone) break;
          const delta =
            typeof data.text === "string"
              ? data.text
              : typeof data.token === "string"
                ? data.token
                : "";
          if (delta.length > 0) {
            state.emittedAny = true;
            state.accumulated += delta;
            onToken(delta);
          }
          break;
        }
        case "done": {
          state.sawDone = true;
          const reply = typeof data.reply === "string" ? data.reply : null;
          if (reply !== null) {
            state.finalReply = reply;
            if (!state.emittedAny && reply.length > 0) {
              state.emittedAny = true;
              state.accumulated += reply;
              onToken(reply);
            }
          }
          callbacks?.onDone?.(state.finalReply ?? state.accumulated);
          break;
        }
        case "paused": {
          state.aiPaused = true;
          callbacks?.onPaused?.();
          break;
        }
        case "error": {
          const detail =
            typeof data.detail === "string"
              ? data.detail
              : typeof data.error === "string"
                ? data.error
                : "Stream interrupted";
          throw new ChattyStreamError(detail);
        }
      }
    } else {
      // Backward-compatible fallback for legacy {"token": "..."} / {"done": true} frames.
      if (data.done === true) {
        state.sawDone = true;
        if (typeof data.reply === "string") {
          state.finalReply = data.reply;
        }
        callbacks?.onDone?.(state.finalReply ?? state.accumulated);
        continue;
      }
      if (!state.sawDone) {
        const delta =
          typeof data.token === "string"
            ? data.token
            : typeof data.text === "string"
              ? data.text
              : "";
        if (delta.length > 0) {
          state.emittedAny = true;
          state.accumulated += delta;
          onToken(delta);
        }
      }
    }
  }
}

interface XhrLike {
  readyState: number;
  status: number;
  responseText: string;
  timeout: number;
  open(method: string, url: string, async?: boolean): void;
  setRequestHeader(name: string, value: string): void;
  send(body?: string | null): void;
  abort(): void;
  onprogress: (() => void) | null;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  ontimeout: (() => void) | null;
}

type XhrConstructor = new () => XhrLike;

/**
 * HTTP client for the Chatty widget & voice API (`/api/widget/*`).
 *
 * Supports optional credentialed visitor identity via `ensureIdentity()` /
 * `identify()` / `logout()`, automatically attaching the `X-Chatty-Visitor`
 * header to all widget and voice requests once set.
 */
export class ChattyClient {
  private baseUrl: string;
  private botId: string;
  private host?: string;
  private visitorToken?: string;
  private timeoutMs: number;

  constructor(options: ChattyClientOptions) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.botId = options.botId;
    this.host = options.host;
    this.visitorToken =
      options.visitorToken && options.visitorToken.trim().length > 0
        ? options.visitorToken.trim()
        : undefined;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  /** Returns the current `X-Chatty-Visitor` credential token, if set. */
  getVisitorToken(): string | undefined {
    return this.visitorToken;
  }

  /** Sets or clears the `X-Chatty-Visitor` credential token attached to widget & voice requests. */
  setVisitorToken(token: string | null | undefined): void {
    this.visitorToken = token && token.trim().length > 0 ? token.trim() : undefined;
  }

  private buildHeaders(includeJson = false): Record<string, string> {
    const headers: Record<string, string> = {};
    if (includeJson) headers["Content-Type"] = "application/json";
    if (this.visitorToken) headers["X-Chatty-Visitor"] = this.visitorToken;
    return headers;
  }

  private async fetchWithTimeout(url: string, init: RequestInit = {}): Promise<Response> {
    const AbortControllerCtor = (globalThis as { AbortController?: new () => AbortController }).AbortController;
    if (typeof AbortControllerCtor !== "function" || this.timeoutMs <= 0) {
      return fetch(url, init);
    }
    const controller = new AbortControllerCtor();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  private checkResponseStatus(res: Response, operation: string): void {
    if (res.status === 429) throw new ChattyRateLimitError();
    if (res.status === 403) throw new ChattyDomainNotAllowedError();
    if (!res.ok) throw new Error(`${operation} failed: ${res.status}`);
  }

  /**
   * Exchanges an anonymous or host-signed identity JWT for a credentialed
   * visitor session (`POST /api/widget/identity`) and stores the returned
   * `visitor_token` for subsequent `X-Chatty-Visitor` requests.
   */
  async ensureIdentity(
    identityToken?: string,
    options?: { newConversation?: boolean }
  ): Promise<ChattyIdentity> {
    const body: Record<string, unknown> = { bot_id: this.botId };
    if (identityToken && identityToken.length > 0) {
      body.identity_token = identityToken;
    }
    if (options?.newConversation) {
      body.new_conversation = true;
    }
    const res = await this.fetchWithTimeout(buildUrl(this.baseUrl, "/api/widget/identity"), {
      method: "POST",
      headers: this.buildHeaders(true),
      body: JSON.stringify(body),
    });
    this.checkResponseStatus(res, "ensureIdentity");
    const identity: ChattyIdentity = await res.json();
    if (identity.visitor_token) {
      this.visitorToken = identity.visitor_token;
    }
    return identity;
  }

  /** Convenience wrapper around `ensureIdentity` for host-signed contact identity JWTs. */
  async identify(identityToken: string): Promise<ChattyIdentity> {
    return this.ensureIdentity(identityToken);
  }

  /**
   * Revokes the active credentialed visitor session (`POST /api/widget/identity/logout`)
   * and always clears the locally stored `X-Chatty-Visitor` token.
   */
  async logout(): Promise<void> {
    try {
      if (this.visitorToken) {
        const res = await this.fetchWithTimeout(
          buildUrl(this.baseUrl, "/api/widget/identity/logout"),
          {
            method: "POST",
            headers: this.buildHeaders(true),
            body: JSON.stringify({ bot_id: this.botId }),
          }
        );
        this.checkResponseStatus(res, "logout");
      }
    } finally {
      this.visitorToken = undefined;
    }
  }

  async getTheme(): Promise<ChattyTheme> {
    const url = buildUrl(this.baseUrl, "/api/widget/theme", {
      bot_id: this.botId,
      t: String(Date.now()),
    });
    const headers = this.buildHeaders(false);
    const res = await this.fetchWithTimeout(
      url,
      Object.keys(headers).length > 0 ? { headers } : undefined
    );
    this.checkResponseStatus(res, "getTheme");
    return res.json();
  }

  private streamViaXhr(
    url: string,
    payload: string,
    onToken: (token: string) => void,
    callbacks?: ChattyStreamCallbacks
  ): Promise<ChattyStreamResult> {
    const XhrCtor = (globalThis as { XMLHttpRequest?: XhrConstructor }).XMLHttpRequest;
    if (typeof XhrCtor !== "function") {
      return Promise.reject(new Error("XMLHttpRequest is not available"));
    }

    return new Promise<ChattyStreamResult>((resolve, reject) => {
      const xhr = new XhrCtor();
      const state = createSseState();
      let seenLength = 0;
      let settled = false;

      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        try {
          xhr.abort();
        } catch {
          // ignore
        }
        reject(err);
      };

      const drain = (flush: boolean) => {
        if (settled) return;
        const text = typeof xhr.responseText === "string" ? xhr.responseText : "";
        if (text.length > seenLength) {
          const delta = text.slice(seenLength);
          seenLength = text.length;
          try {
            processSseChunk(delta, state, onToken, callbacks, flush);
          } catch (err) {
            fail(err instanceof Error ? err : new Error(String(err)));
            return;
          }
        } else if (flush && state.buffer.length > 0) {
          try {
            processSseChunk("", state, onToken, callbacks, true);
          } catch (err) {
            fail(err instanceof Error ? err : new Error(String(err)));
            return;
          }
        }
      };

      xhr.open("POST", url, true);
      xhr.timeout = this.timeoutMs;
      const headers = this.buildHeaders(true);
      for (const [k, v] of Object.entries(headers)) {
        xhr.setRequestHeader(k, v);
      }

      xhr.onprogress = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          drain(false);
        }
      };

      xhr.onload = () => {
        if (settled) return;
        if (xhr.status === 429) return fail(new ChattyRateLimitError());
        if (xhr.status === 403) return fail(new ChattyDomainNotAllowedError());
        if (xhr.status < 200 || xhr.status >= 300) {
          return fail(new Error(`sendMessageStream failed: ${xhr.status}`));
        }
        drain(true);
        if (!settled) {
          settled = true;
          resolve({
            reply: state.finalReply ?? state.accumulated,
            aiPaused: state.aiPaused,
          });
        }
      };

      xhr.onerror = () => fail(new Error("sendMessageStream network error"));
      xhr.ontimeout = () => fail(new Error("sendMessageStream timed out"));

      xhr.send(payload);
    });
  }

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
  async sendMessageStream(
    sessionId: string,
    text: string,
    onToken: (token: string) => void,
    visitorTimezone = "UTC",
    callbacks?: ChattyStreamCallbacks
  ): Promise<ChattyStreamResult> {
    const url = buildUrl(this.baseUrl, "/api/widget/chat/stream");
    const payload = JSON.stringify({
      bot_id: this.botId,
      session_id: sessionId,
      text,
      visitor_timezone: visitorTimezone,
      host: this.host,
    });

    const isReactNative =
      typeof navigator !== "undefined" &&
      (navigator as { product?: string }).product === "ReactNative";
    const hasXhr = typeof (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest === "function";

    // On React Native (Hermes), native fetch buffers the full response and omits
    // res.body.getReader(), whereas XMLHttpRequest emits progressive onprogress events.
    if ((isReactNative || typeof fetch !== "function") && hasXhr) {
      return this.streamViaXhr(url, payload, onToken, callbacks);
    }

    const res = await this.fetchWithTimeout(url, {
      method: "POST",
      headers: this.buildHeaders(true),
      body: payload,
    });
    this.checkResponseStatus(res, "sendMessageStream");

    const state = createSseState();
    const reader = res.body && typeof res.body.getReader === "function" ? res.body.getReader() : null;

    if (reader) {
      const TextDecoderCtor = (globalThis as {
        TextDecoder?: new () => { decode(input?: Uint8Array, opts?: { stream?: boolean }): string };
      }).TextDecoder;
      const decoder = typeof TextDecoderCtor === "function" ? new TextDecoderCtor() : null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const decoded = value
          ? decoder
            ? decoder.decode(value, { stream: true })
            : decodeUtf8(value)
          : "";
        processSseChunk(decoded, state, onToken, callbacks, false);
      }
      // Flush decoder and any buffered trailing SSE lines (e.g. {"type":"paused"} after {"type":"done"})
      const trailingDecoded = decoder ? decoder.decode() : "";
      if (trailingDecoded.length > 0 || state.buffer.length > 0) {
        processSseChunk(trailingDecoded, state, onToken, callbacks, true);
      }
      return {
        reply: state.finalReply ?? state.accumulated,
        aiPaused: state.aiPaused,
      };
    }

    // Graceful Hermes/polyfill fallback when fetch resolved 200 OK without ReadableStream:
    // parse the buffered SSE response body if res.text() exists.
    if (typeof res.text === "function") {
      const fullText = await res.text();
      processSseChunk(fullText, state, onToken, callbacks, true);
      return {
        reply: state.finalReply ?? state.accumulated,
        aiPaused: state.aiPaused,
      };
    }

    // Final fallback: try progressive XHR if available, else surface error for sendMessage fallback.
    if (hasXhr) {
      return this.streamViaXhr(url, payload, onToken, callbacks);
    }
    throw new Error("Response body is not readable");
  }

  async sendMessage(
    sessionId: string,
    text: string,
    visitorTimezone = "UTC"
  ): Promise<ChattyChatResponse> {
    const res = await this.fetchWithTimeout(buildUrl(this.baseUrl, "/api/widget/chat"), {
      method: "POST",
      headers: this.buildHeaders(true),
      body: JSON.stringify({
        bot_id: this.botId,
        session_id: sessionId,
        text,
        visitor_timezone: visitorTimezone,
        host: this.host,
      }),
    });
    this.checkResponseStatus(res, "sendMessage");
    return res.json();
  }

  /**
   * Send an image/file attachment. `file` must be a React Native file-uri descriptor
   * ({ uri, name, type }) as accepted by RN's FormData/Blob polyfill.
   */
  async sendMedia(
    sessionId: string,
    file: { uri: string; name: string; type: string },
    text = "",
    visitorTimezone = "UTC"
  ): Promise<ChattyMediaResponse> {
    const form = new FormData();
    form.append("bot_id", this.botId);
    form.append("session_id", sessionId);
    form.append("text", text);
    form.append("visitor_timezone", visitorTimezone);
    if (this.host) form.append("host", this.host);
    form.append("file", file as unknown as Blob);

    const headers = this.buildHeaders(false);
    const res = await this.fetchWithTimeout(buildUrl(this.baseUrl, "/api/widget/chat/media"), {
      method: "POST",
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      body: form,
    });
    this.checkResponseStatus(res, "sendMedia");
    return res.json();
  }

  /**
   * Server-side speech-to-text for a recorded voice note (mic button). Accepts
   * wav/mp3/ogg/aac/aiff/flac (not webm) up to 10MB. Returns the transcribed text, or ""
   * if speech wasn't detected. This SDK doesn't record audio itself — bring your own
   * recorder (e.g. expo-av) and pass the resulting file here.
   */
  async transcribe(file: { uri: string; name: string; type: string }): Promise<string> {
    const form = new FormData();
    form.append("bot_id", this.botId);
    form.append("file", file as unknown as Blob);

    const headers = this.buildHeaders(false);
    const res = await this.fetchWithTimeout(buildUrl(this.baseUrl, "/api/widget/transcribe"), {
      method: "POST",
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      body: form,
    });
    this.checkResponseStatus(res, "transcribe");
    const data = await res.json();
    return data.text ?? "";
  }

  /**
   * Create a short-lived LiveKit participant token. API keys and provider
   * credentials never leave Chatty's backend. Connect the returned values with
   * the official `@livekit/react-native` client in the host application.
   */
  createVoiceToken(
    sessionId: string,
    participantName?: string,
    visitorTimezone?: string,
    options?: { roomNonce?: string; voiceLanguage?: string }
  ): Promise<ChattyVoiceToken>;
  createVoiceToken(options: ChattyVoiceTokenOptions): Promise<ChattyVoiceToken>;
  async createVoiceToken(
    sessionIdOrOptions: string | ChattyVoiceTokenOptions,
    participantName = "Visitor",
    visitorTimezone?: string,
    options?: { roomNonce?: string; voiceLanguage?: string }
  ): Promise<ChattyVoiceToken> {
    const opts: ChattyVoiceTokenOptions =
      typeof sessionIdOrOptions === "string"
        ? {
            sessionId: sessionIdOrOptions,
            participantName,
            visitorTimezone: visitorTimezone ?? safeTimezone(),
            roomNonce: options?.roomNonce,
            voiceLanguage: options?.voiceLanguage,
          }
        : {
            sessionId: sessionIdOrOptions.sessionId,
            participantName: sessionIdOrOptions.participantName ?? "Visitor",
            visitorTimezone: sessionIdOrOptions.visitorTimezone ?? safeTimezone(),
            roomNonce: sessionIdOrOptions.roomNonce,
            voiceLanguage: sessionIdOrOptions.voiceLanguage,
          };

    const body: Record<string, unknown> = {
      bot_id: this.botId,
      session_id: opts.sessionId,
      participant_name: opts.participantName,
      visitor_timezone: opts.visitorTimezone,
    };
    if (opts.roomNonce && opts.roomNonce.trim().length > 0) {
      body.room_nonce = opts.roomNonce.trim();
    }
    if (opts.voiceLanguage && opts.voiceLanguage.trim().length > 0) {
      body.voice_language = opts.voiceLanguage.trim();
    }

    const res = await this.fetchWithTimeout(buildUrl(this.baseUrl, "/api/widget/voice/token"), {
      method: "POST",
      headers: this.buildHeaders(true),
      body: JSON.stringify(body),
    });
    this.checkResponseStatus(res, "createVoiceToken");
    return res.json();
  }

  /** Resets the conversation history for a credentialed voice session (`POST /api/widget/voice/reset`). */
  async resetVoiceSession(sessionId: string): Promise<ChattyVoiceResetResponse> {
    const res = await this.fetchWithTimeout(buildUrl(this.baseUrl, "/api/widget/voice/reset"), {
      method: "POST",
      headers: this.buildHeaders(true),
      body: JSON.stringify({
        bot_id: this.botId,
        session_id: sessionId,
      }),
    });
    this.checkResponseStatus(res, "resetVoiceSession");
    return res.json();
  }

  /** Fetches the bot's public voice-agent configuration (`GET /api/widget/voice/config`). */
  async getVoiceConfig(): Promise<ChattyVoiceConfig> {
    const url = buildUrl(this.baseUrl, "/api/widget/voice/config", { bot_id: this.botId });
    const headers = this.buildHeaders(false);
    const res = await this.fetchWithTimeout(
      url,
      Object.keys(headers).length > 0 ? { headers } : undefined
    );
    this.checkResponseStatus(res, "getVoiceConfig");
    return res.json();
  }

  /** Registers a native or OneSignal push subscription (`POST /api/widget/notifications/register`). */
  async registerPushToken(
    params: ChattyPushRegistrationParams
  ): Promise<ChattyPushRegistrationResponse> {
    const body: Record<string, unknown> = {
      bot_id: this.botId,
      platform: params.platform ?? "react_native",
      channel: params.channel ?? "push",
      metadata: params.metadata ?? {},
    };
    if (params.sessionId) body.session_id = params.sessionId;
    if (params.externalId) body.external_id = params.externalId;
    if (params.subscriptionId) body.subscription_id = params.subscriptionId;

    const res = await this.fetchWithTimeout(
      buildUrl(this.baseUrl, "/api/widget/notifications/register"),
      {
        method: "POST",
        headers: this.buildHeaders(true),
        body: JSON.stringify(body),
      }
    );
    this.checkResponseStatus(res, "registerPushToken");
    return res.json();
  }

  /** Submits per-message thumbs feedback (`"up"` or `"down"`) via `POST /api/widget/feedback`. */
  async submitFeedback(sessionId: string, rating: "up" | "down"): Promise<{ ok: boolean }> {
    if (rating !== "up" && rating !== "down") {
      throw new Error("rating must be 'up' or 'down'");
    }
    const res = await this.fetchWithTimeout(buildUrl(this.baseUrl, "/api/widget/feedback"), {
      method: "POST",
      headers: this.buildHeaders(true),
      body: JSON.stringify({
        bot_id: this.botId,
        session_id: sessionId,
        rating,
      }),
    });
    this.checkResponseStatus(res, "submitFeedback");
    return res.json();
  }

  /** Submits a post-chat CSAT rating (1..5 stars + optional comment) via `POST /api/widget/csat`. */
  async submitCsat(
    sessionId: string,
    rating: number,
    comment?: string
  ): Promise<{ ok: boolean; updated?: boolean }> {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error("rating must be an integer between 1 and 5");
    }
    const body: Record<string, unknown> = {
      bot_id: this.botId,
      session_id: sessionId,
      rating,
    };
    if (comment && comment.trim().length > 0) {
      body.comment = comment.trim();
    }
    const res = await this.fetchWithTimeout(buildUrl(this.baseUrl, "/api/widget/csat"), {
      method: "POST",
      headers: this.buildHeaders(true),
      body: JSON.stringify(body),
    });
    this.checkResponseStatus(res, "submitCsat");
    return res.json();
  }

  /** Poll for new messages (e.g. from a human agent) since the given ISO timestamp. */
  async poll(sessionId: string, after: string): Promise<ChattyPollResponse> {
    const url = buildUrl(this.baseUrl, "/api/widget/poll", {
      bot_id: this.botId,
      session_id: sessionId,
      after,
    });
    const headers = this.buildHeaders(false);
    const res = await this.fetchWithTimeout(
      url,
      Object.keys(headers).length > 0 ? { headers } : undefined
    );
    this.checkResponseStatus(res, "poll");
    return res.json();
  }
}

// The backend can't cryptographically verify a native app's identity the way
// it verifies a browser's Referer for the web widget, so a bot with
// allowed_domains configured always rate-limits mobile SDK traffic at the
// stricter "unverified" tier (5 msgs/120s per bot+IP) rather than the normal
// tier (30 msgs/60s) — it does NOT reject on a mismatched `host`. The `host`
// field this client sends is advisory only; the backend doesn't trust it.
export class ChattyRateLimitError extends Error {
  constructor() {
    super(
      "Chatty: rate limit exceeded — 30 msgs/60s normally, or 5 msgs/120s per bot+IP if " +
        "allowed_domains is set (mobile traffic always gets this stricter tier)"
    );
    this.name = "ChattyRateLimitError";
  }
}

/** Thrown when a widget/voice request is rejected with HTTP 403. */
export class ChattyDomainNotAllowedError extends Error {
  constructor() {
    super("Chatty: request rejected (403)");
    this.name = "ChattyDomainNotAllowedError";
  }
}

/** Thrown when the SSE stream emits an explicit `{"type":"error","detail":"..."}` event. */
export class ChattyStreamError extends Error {
  readonly detail: string;
  constructor(detail: string) {
    super(`Chatty stream error: ${detail}`);
    this.name = "ChattyStreamError";
    this.detail = detail;
  }
}
