"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useChattyChat = useChattyChat;
const react_1 = require("react");
const react_native_1 = require("react-native");
const api_1 = require("./api");
const session_1 = require("./session");
const MSGS_KEY = (botId, hostKey) => `chatty_msgs_${botId}_${hostKey}`;
let localIdSeq = 0;
function nextLocalId(prefix) {
    localIdSeq = (localIdSeq + 1) >>> 0;
    return `${prefix}-${localIdSeq}-${(0, session_1.generateSecureId)(6)}`;
}
// Real IANA zone (e.g. "Asia/Colombo"), not a literal "UTC" default — the assistant uses
// this to skip asking the visitor for their timezone (see widget_brain.py's scheduling
// prompt), same as the web widget already does via the same Intl call. Guarded because
// some release-mode Hermes builds ship without full Intl.DateTimeFormat support.
function _detectTimezone() {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    }
    catch {
        return "UTC";
    }
}
/**
 * Drives a full Chatty conversation: loads bot theme/config, manages the
 * persistent session id & visitor credential, sends messages (with Hermes-safe
 * SSE streaming), and polls for human-agent replies while foregrounded.
 */
function useChattyChat(options) {
    const { botId, baseUrl, host, visitorToken: initialVisitorToken, timeoutMs, hostKey = "app", pollIntervalMs = 4000, visitorTimezone = _detectTimezone(), storage, } = options;
    const activeStorage = storage ?? (0, session_1.getChattyStorage)();
    const currentClient = (0, react_1.useMemo)(() => new api_1.ChattyClient({
        botId,
        baseUrl,
        host,
        visitorToken: initialVisitorToken,
        timeoutMs,
    }), [botId, baseUrl, host, initialVisitorToken, timeoutMs]);
    const clientRef = (0, react_1.useRef)(currentClient);
    clientRef.current = currentClient;
    const [theme, setTheme] = (0, react_1.useState)(null);
    const [ready, setReady] = (0, react_1.useState)(false);
    const [sessionId, setSessionId] = (0, react_1.useState)(null);
    const [visitorToken, setVisitorTokenState] = (0, react_1.useState)(initialVisitorToken?.trim() || null);
    const [messages, setMessages] = (0, react_1.useState)([]);
    const [sending, setSending] = (0, react_1.useState)(false);
    const [aiPaused, setAiPaused] = (0, react_1.useState)(false);
    const [error, setError] = (0, react_1.useState)(null);
    const messagesRef = (0, react_1.useRef)([]);
    messagesRef.current = messages;
    const lastPollAt = (0, react_1.useRef)(new Date().toISOString());
    const pollingRef = (0, react_1.useRef)(false);
    const appActiveRef = (0, react_1.useRef)(react_native_1.AppState.currentState !== "background" &&
        react_native_1.AppState.currentState !== "inactive");
    const persistMessages = (0, react_1.useCallback)(async (newMsgs) => {
        try {
            const toSave = newMsgs.slice(-100);
            await activeStorage.setItem(MSGS_KEY(botId, hostKey), JSON.stringify(toSave));
        }
        catch {
            // silent
        }
    }, [botId, hostKey, activeStorage]);
    const bootstrapIdentity = (0, react_1.useCallback)(async (opts = {}) => {
        try {
            const identity = await clientRef.current.ensureIdentity(undefined, {
                newConversation: opts.newConversation,
            });
            if (identity?.session_id && identity?.visitor_token) {
                await (0, session_1.setVisitorToken)(botId, identity.visitor_token, hostKey, activeStorage);
                await (0, session_1.setSessionId)(botId, identity.session_id, hostKey, activeStorage);
                return { sessionId: identity.session_id, visitorToken: identity.visitor_token };
            }
        }
        catch {
            // Fall back to a local session ID when offline or targeting legacy backends
            // without POST /api/widget/identity.
        }
        const sid = opts.forceNewFallback
            ? await (0, session_1.newSession)(botId, hostKey, activeStorage)
            : await (0, session_1.getOrCreateSessionId)(botId, hostKey, activeStorage);
        return { sessionId: sid, visitorToken: clientRef.current.getVisitorToken() ?? null };
    }, [botId, hostKey, activeStorage]);
    (0, react_1.useEffect)(() => {
        let cancelled = false;
        setReady(false);
        setTheme(null);
        setSessionId(null);
        setMessages([]);
        setAiPaused(false);
        setError(null);
        lastPollAt.current = new Date().toISOString();
        (async () => {
            let hasCached = false;
            try {
                const cachedStr = await activeStorage.getItem(MSGS_KEY(botId, hostKey));
                if (cachedStr) {
                    const parsed = JSON.parse(cachedStr);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        if (!cancelled)
                            setMessages(parsed);
                        hasCached = true;
                    }
                }
            }
            catch {
                // ignore corrupt cache
            }
            try {
                const savedToken = await (0, session_1.getVisitorToken)(botId, hostKey, activeStorage);
                if (cancelled)
                    return;
                if (savedToken && !clientRef.current.getVisitorToken()) {
                    clientRef.current.setVisitorToken(savedToken);
                    setVisitorTokenState(savedToken);
                }
                const savedSessionId = await (0, session_1.getSessionId)(botId, hostKey, activeStorage);
                if (cancelled)
                    return;
                const t = await clientRef.current.getTheme();
                if (cancelled)
                    return;
                // Bootstrap a credentialed anonymous `ci-` session (`X-Chatty-Visitor`) whenever
                // either sessionId or visitorToken is absent so live-agent polling never hits 401.
                let sid;
                if (!savedSessionId || !clientRef.current.getVisitorToken()) {
                    const ensured = await bootstrapIdentity();
                    if (cancelled)
                        return;
                    sid = ensured.sessionId;
                    setVisitorTokenState(ensured.visitorToken);
                }
                else {
                    sid = savedSessionId;
                }
                setTheme(t);
                setSessionId(sid);
                if (t.welcome_message && !hasCached) {
                    const welcomeMsg = {
                        id: "welcome",
                        role: "assistant",
                        text: t.welcome_message,
                        createdAt: new Date().toISOString(),
                    };
                    setMessages([welcomeMsg]);
                    await persistMessages([welcomeMsg]);
                }
                if (!cancelled)
                    setReady(true);
            }
            catch (e) {
                if (!cancelled)
                    setError(e instanceof Error ? e.message : String(e));
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [botId, baseUrl, host, hostKey, activeStorage, persistMessages, bootstrapIdentity]);
    // Track AppState so backgrounded apps pause polling cleanly.
    (0, react_1.useEffect)(() => {
        const sub = react_native_1.AppState.addEventListener("change", (nextState) => {
            appActiveRef.current = nextState === "active";
        });
        return () => sub.remove();
    }, []);
    // Poll for human-agent messages once a session exists, guarding against overlap
    // and pausing while backgrounded.
    (0, react_1.useEffect)(() => {
        if (!sessionId || !ready)
            return;
        let cancelled = false;
        const tick = async () => {
            if (cancelled || pollingRef.current || !appActiveRef.current)
                return;
            pollingRef.current = true;
            try {
                const res = await clientRef.current.poll(sessionId, lastPollAt.current);
                if (cancelled)
                    return;
                if (res.messages.length > 0) {
                    lastPollAt.current = res.messages[res.messages.length - 1].created_at;
                    const incoming = res.messages.map((m) => {
                        const sender = (m.sender ?? "").trim().toLowerCase();
                        const role = sender === "human" || sender === "agent" ? "agent" : "assistant";
                        return {
                            id: nextLocalId("poll"),
                            role,
                            text: m.content,
                            createdAt: m.created_at,
                        };
                    });
                    setMessages((prev) => {
                        const updated = [...prev, ...incoming];
                        void persistMessages(updated);
                        return updated;
                    });
                }
                setAiPaused(!!res.ai_paused);
            }
            catch {
                // silent — polling failures shouldn't surface as user-facing errors
            }
            finally {
                pollingRef.current = false;
            }
        };
        const interval = setInterval(() => {
            void tick();
        }, pollIntervalMs);
        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [sessionId, ready, pollIntervalMs, persistMessages]);
    const sendText = (0, react_1.useCallback)(async (text) => {
        const trimmed = text.trim();
        if (!sessionId || !trimmed)
            return;
        const userMsg = {
            id: nextLocalId("local"),
            role: "user",
            text: trimmed,
            createdAt: new Date().toISOString(),
        };
        const replyId = nextLocalId("reply");
        const placeholder = {
            id: replyId,
            role: "assistant",
            text: "",
            createdAt: new Date().toISOString(),
        };
        // Persist the user message once before streaming; do NOT persist on every token.
        const beforeStream = [...messagesRef.current, userMsg];
        setMessages([...beforeStream, placeholder]);
        void persistMessages(beforeStream);
        setSending(true);
        setError(null);
        let receivedTokens = false;
        let streamedText = "";
        try {
            const result = await clientRef.current.sendMessageStream(sessionId, trimmed, (token) => {
                receivedTokens = true;
                streamedText += token;
                setMessages((prev) => {
                    const idx = prev.findIndex((m) => m.id === replyId);
                    if (idx === -1)
                        return prev;
                    const next = [...prev];
                    next[idx] = { ...next[idx], text: next[idx].text + token };
                    return next;
                });
            }, visitorTimezone, {
                onPaused: () => setAiPaused(true),
            });
            if (result.aiPaused) {
                setAiPaused(true);
            }
            const canonicalReply = result.reply || streamedText;
            let finalMessages = [];
            setMessages((prev) => {
                if (canonicalReply.length > 0) {
                    finalMessages = prev.map((m) => m.id === replyId ? { ...m, text: canonicalReply } : m);
                }
                else if (!receivedTokens) {
                    finalMessages = prev.filter((m) => m.id !== replyId);
                }
                else {
                    finalMessages = prev;
                }
                return finalMessages;
            });
            // Persist ONCE after stream finishes.
            if (finalMessages.length > 0) {
                await persistMessages(finalMessages);
            }
            else {
                await persistMessages(canonicalReply.length > 0
                    ? [...beforeStream, { ...placeholder, text: canonicalReply }]
                    : beforeStream);
            }
        }
        catch (e) {
            if (e instanceof api_1.ChattyRateLimitError ||
                e instanceof api_1.ChattyDomainNotAllowedError ||
                e instanceof api_1.ChattyStreamError) {
                setMessages((prev) => {
                    const cleaned = prev.filter((m) => m.id !== replyId);
                    void persistMessages(cleaned);
                    return cleaned;
                });
                setError(e.message);
            }
            else {
                // Remove this attempt's placeholder/partial bubble and fall back to non-streaming /chat.
                try {
                    setMessages((prev) => prev.filter((m) => m.id !== replyId));
                    const res = await clientRef.current.sendMessage(sessionId, trimmed, visitorTimezone);
                    setAiPaused(!!res.ai_paused);
                    if (!res.ai_paused && res.reply) {
                        const assistantMsg = {
                            id: nextLocalId("reply"),
                            role: "assistant",
                            text: res.reply,
                            createdAt: new Date().toISOString(),
                        };
                        setMessages((prev) => {
                            const updated = [...prev, assistantMsg];
                            void persistMessages(updated);
                            return updated;
                        });
                    }
                    else {
                        await persistMessages(beforeStream);
                    }
                }
                catch (err) {
                    setError(err instanceof Error ? err.message : String(err));
                    await persistMessages(beforeStream);
                }
            }
        }
        finally {
            setSending(false);
        }
    }, [sessionId, visitorTimezone, persistMessages]);
    const sendImage = (0, react_1.useCallback)(async (file, caption = "") => {
        if (!sessionId)
            return;
        setSending(true);
        setError(null);
        const userMsg = {
            id: nextLocalId("local-img"),
            role: "user",
            text: caption,
            createdAt: new Date().toISOString(),
            fileUrl: file.uri,
            fileType: file.type,
        };
        setMessages((prev) => {
            const updated = [...prev, userMsg];
            void persistMessages(updated);
            return updated;
        });
        try {
            const res = await clientRef.current.sendMedia(sessionId, file, caption, visitorTimezone);
            setAiPaused(!!res.ai_paused);
            if (!res.ai_paused && res.reply) {
                const replyMsg = {
                    id: nextLocalId("reply"),
                    role: "assistant",
                    text: res.reply,
                    createdAt: new Date().toISOString(),
                };
                setMessages((prev) => {
                    const updated = [...prev, replyMsg];
                    void persistMessages(updated);
                    return updated;
                });
            }
        }
        catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        }
        finally {
            setSending(false);
        }
    }, [sessionId, visitorTimezone, persistMessages]);
    const clearChat = (0, react_1.useCallback)(async () => {
        const hasActiveToken = Boolean(clientRef.current.getVisitorToken());
        const ensured = await bootstrapIdentity({
            newConversation: hasActiveToken,
            forceNewFallback: true,
        });
        setSessionId(ensured.sessionId);
        setVisitorTokenState(ensured.visitorToken);
        lastPollAt.current = new Date().toISOString();
        setAiPaused(false);
        setError(null);
        if (theme?.welcome_message) {
            const welcomeMsg = {
                id: "welcome",
                role: "assistant",
                text: theme.welcome_message,
                createdAt: new Date().toISOString(),
            };
            setMessages([welcomeMsg]);
            await persistMessages([welcomeMsg]);
        }
        else {
            setMessages([]);
            await persistMessages([]);
        }
    }, [bootstrapIdentity, theme, persistMessages]);
    const identify = (0, react_1.useCallback)(async (identityToken) => {
        const identity = await clientRef.current.identify(identityToken);
        if (identity.visitor_token) {
            await (0, session_1.setVisitorToken)(botId, identity.visitor_token, hostKey, activeStorage);
            setVisitorTokenState(identity.visitor_token);
        }
        if (identity.session_id) {
            await (0, session_1.setSessionId)(botId, identity.session_id, hostKey, activeStorage);
            setSessionId(identity.session_id);
        }
        lastPollAt.current = new Date().toISOString();
        setAiPaused(false);
        setError(null);
        if (theme?.welcome_message) {
            const welcomeMsg = {
                id: "welcome",
                role: "assistant",
                text: theme.welcome_message,
                createdAt: new Date().toISOString(),
            };
            setMessages([welcomeMsg]);
            await persistMessages([welcomeMsg]);
        }
        else {
            setMessages([]);
            await persistMessages([]);
        }
        return identity;
    }, [botId, hostKey, activeStorage, theme, persistMessages]);
    const logout = (0, react_1.useCallback)(async () => {
        try {
            await clientRef.current.logout();
        }
        catch {
            // Always clear local credentials even if network revocation fails.
        }
        finally {
            clientRef.current.setVisitorToken(null);
            await (0, session_1.clearSession)(botId, hostKey, activeStorage);
            setVisitorTokenState(null);
        }
        await clearChat();
    }, [botId, hostKey, activeStorage, clearChat]);
    const registerPushToken = (0, react_1.useCallback)((params) => clientRef.current.registerPushToken({
        ...params,
        sessionId: sessionId ?? undefined,
    }), [sessionId]);
    const submitFeedback = (0, react_1.useCallback)(async (rating) => {
        if (!sessionId)
            return;
        await clientRef.current.submitFeedback(sessionId, rating);
    }, [sessionId]);
    const submitCsat = (0, react_1.useCallback)(async (rating, comment) => {
        if (!sessionId)
            return;
        await clientRef.current.submitCsat(sessionId, rating, comment);
    }, [sessionId]);
    return {
        theme,
        ready,
        sessionId,
        visitorToken,
        messages,
        sending,
        aiPaused,
        error,
        sendText,
        sendImage,
        clearChat,
        identify,
        logout,
        registerPushToken,
        submitFeedback,
        submitCsat,
    };
}
