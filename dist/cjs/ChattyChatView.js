"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.SimpleMarkdown = exports.ChattyChatView = void 0;
exports.avatarGlyph = avatarGlyph;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const useChattyChat_1 = require("./useChattyChat");
const designTokens_1 = require("./designTokens");
const ChattyEmojiPicker_1 = require("./ChattyEmojiPicker");
const ChattyMarkdown_1 = require("./ChattyMarkdown");
if (react_native_1.Platform.OS === "android" && react_native_1.UIManager.setLayoutAnimationEnabledExperimental) {
    react_native_1.UIManager.setLayoutAnimationEnabledExperimental(true);
}
/** Mirrors standalone.tsx's LAUNCHER_ICONS map + its MessageCircle fallback:
 * logo(no logoUrl)/custom(no avatarUrl)/anything unmatched falls back to a
 * chat-bubble glyph, NOT a robot — web only shows the robot for avatar_icon
 * === "bot" specifically. */
function avatarGlyph(avatarIcon) {
    switch (avatarIcon) {
        case "bot": return "🤖";
        case "headset":
        case "headphones": return "🎧";
        case "sparkles": return "✨";
        case "message":
        case "chat": return "💬";
        case "user": return "👤";
        default: return "💬";
    }
}
function sendGlyph(style) {
    switch (style) {
        case "arrowUp": return "↑";
        case "arrowRight": return "→";
        case "square": return "➤";
        default: return "➤"; // "plane"/"label"
    }
}
const EASE_LAYOUT = react_native_1.LayoutAnimation.create
    ? react_native_1.LayoutAnimation.create(220, react_native_1.LayoutAnimation.Types?.easeInEaseOut, react_native_1.LayoutAnimation.Properties?.opacity)
    : undefined;
exports.ChattyChatView = (0, react_1.forwardRef)(function ChattyChatView(props, ref) {
    const { theme, ready, messages, sending, aiPaused, error, sendText, sendImage, clearChat, identify, logout, registerPushToken, } = (0, useChattyChat_1.useChattyChat)(props);
    const [input, setInput] = (0, react_1.useState)("");
    const [showEmojiPicker, setShowEmojiPicker] = (0, react_1.useState)(false);
    const [showAttachMenu, setShowAttachMenu] = (0, react_1.useState)(false);
    const listRef = (0, react_1.useRef)(null);
    const designId = (0, designTokens_1.chattyNormalizeWidgetStyle)(theme?.widget_style);
    (0, react_1.useImperativeHandle)(ref, () => ({
        sendImage,
        sendText,
        clearChat,
        identify,
        logout,
        registerPushToken,
    }), [sendImage, sendText, clearChat, identify, logout, registerPushToken]);
    const helpers = (0, react_1.useMemo)(() => ({
        sendImage,
        sendText,
        setInputText: setInput,
    }), [sendImage, sendText]);
    // Per-section dashboard overrides layered on top of the design's own
    // palette — mirrors chatty-android-sdk/chatty_flutter's color_scheme merge.
    const t = (0, react_1.useMemo)(() => {
        const base = designTokens_1.CHATTY_DESIGN_TOKENS[designId];
        const cs = theme?.color_scheme;
        if (!cs)
            return base;
        return {
            ...base,
            headerBg: cs.header?.bg ?? base.headerBg,
            headerText: cs.header?.text ?? base.headerText,
            botBubbleBg: cs.botBubble?.bg ?? base.botBubbleBg,
            botBubbleText: cs.botBubble?.text ?? base.botBubbleText,
            userBubbleBg: cs.userBubble?.bg ?? base.userBubbleBg,
            userBubbleText: cs.userBubble?.text ?? base.userBubbleText,
            launcherBg: cs.launcher?.bg ?? base.launcherBg,
        };
    }, [designId, theme?.color_scheme]);
    const cs = theme?.color_scheme;
    const sendBtnColors = cs?.sendBtn ?? cs?.sendButton;
    const accent = t.userBubbleBg;
    const sendBtnBg = sendBtnColors?.bg ?? accent;
    const sendBtnText = sendBtnColors?.text ?? t.userBubbleText;
    const inputBarBg = cs?.inputBar?.bg ?? t.containerBg;
    const inputBarText = cs?.inputBar?.text ?? t.botBubbleText;
    const inputBarIconTint = cs?.inputBar?.icon;
    const notifiedIdsRef = (0, react_1.useRef)(new Set());
    const prevBotIdRef = (0, react_1.useRef)(props.botId);
    if (prevBotIdRef.current !== props.botId) {
        prevBotIdRef.current = props.botId;
        notifiedIdsRef.current.clear();
    }
    (0, react_1.useEffect)(() => {
        if (ready)
            props.onReady?.();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready]);
    // Fire `onMessage` exactly ONCE per completed assistant/agent message —
    // never on an empty streaming placeholder or intermediate SSE tokens.
    (0, react_1.useEffect)(() => {
        if (messages.length === 0)
            return;
        for (let i = 0; i < messages.length; i++) {
            const msg = messages[i];
            if (msg.role === "user")
                continue;
            if (notifiedIdsRef.current.has(msg.id))
                continue;
            const isLastStreamingAssistant = sending && i === messages.length - 1 && msg.role === "assistant";
            if (isLastStreamingAssistant)
                continue;
            if (!msg.text.trim() && !msg.fileUrl)
                continue;
            notifiedIdsRef.current.add(msg.id);
            props.onMessage?.(msg);
        }
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [messages, sending]);
    const handleSend = () => {
        const text = input.trim();
        if (!text || sending)
            return;
        setInput("");
        setShowEmojiPicker(false);
        setShowAttachMenu(false);
        void sendText(text);
    };
    const handleStarter = (starter) => {
        if (sending)
            return;
        void sendText(starter);
    };
    const toggleEmojiPicker = () => {
        if (EASE_LAYOUT)
            react_native_1.LayoutAnimation.configureNext(EASE_LAYOUT);
        setShowAttachMenu(false);
        setShowEmojiPicker((v) => !v);
    };
    const toggleAttachMenu = () => {
        if (EASE_LAYOUT)
            react_native_1.LayoutAnimation.configureNext(EASE_LAYOUT);
        setShowEmojiPicker(false);
        setShowAttachMenu((v) => !v);
    };
    // Reflect-only POST_NOTIFICATIONS check on Android 13+.
    const [notifGranted, setNotifGranted] = (0, react_1.useState)(!(react_native_1.Platform.OS === "android" && react_native_1.Platform.Version >= 33));
    (0, react_1.useEffect)(() => {
        if (!(react_native_1.Platform.OS === "android" && react_native_1.Platform.Version >= 33))
            return;
        const check = () => {
            react_native_1.PermissionsAndroid.check(react_native_1.PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)
                .then(setNotifGranted)
                .catch(() => { });
        };
        check();
        const sub = react_native_1.AppState.addEventListener("change", (state) => {
            if (state === "active")
                check();
        });
        return () => sub.remove();
    }, []);
    const handleBellPress = () => {
        props.onNotificationBellPress?.();
    };
    if (!ready) {
        return (react_1.default.createElement(react_native_1.View, { style: [styles.container, styles.center, { backgroundColor: t.containerBg }] },
            react_1.default.createElement(react_native_1.ActivityIndicator, { color: accent })));
    }
    const hasEmptyStreamingPlaceholder = sending &&
        messages.length > 0 &&
        messages[messages.length - 1].role === "assistant" &&
        messages[messages.length - 1].text.length === 0;
    const visibleMessages = hasEmptyStreamingPlaceholder
        ? messages.slice(0, messages.length - 1)
        : messages;
    const showTypingIndicator = sending &&
        (visibleMessages.length === 0 || visibleMessages[visibleMessages.length - 1].role === "user");
    return (react_1.default.createElement(react_native_1.KeyboardAvoidingView, { style: [styles.container, { backgroundColor: t.containerBg }], behavior: react_native_1.Platform.OS === "ios" ? "padding" : undefined, keyboardVerticalOffset: react_native_1.Platform.OS === "ios" ? 80 : 0 },
        react_1.default.createElement(react_native_1.View, { style: [styles.header, { backgroundColor: t.headerBg }] },
            react_1.default.createElement(react_native_1.View, { style: [styles.headerAvatar, { backgroundColor: withAlpha(t.headerText, 0.08) }] }, theme?.logo_url ? (react_1.default.createElement(react_native_1.Image, { source: { uri: theme.logo_url }, style: styles.headerAvatarImage })) : (react_1.default.createElement(react_native_1.Text, { style: { fontSize: 20 } }, avatarGlyph(theme?.avatar_icon)))),
            react_1.default.createElement(react_native_1.View, { style: { flexShrink: 1, flex: 1 } },
                react_1.default.createElement(react_native_1.Text, { style: [styles.headerTitle, { color: t.headerText }], numberOfLines: 1 }, theme?.name || "Chatty Assistant"),
                react_1.default.createElement(react_native_1.View, { style: styles.headerStatusRow },
                    react_1.default.createElement(PulsingDot, { color: "#22c55e" }),
                    react_1.default.createElement(react_native_1.Text, { style: [styles.headerStatus, { color: withAlpha(t.headerText, 0.7) }] }, "Online \u00B7 replies instantly"))),
            react_1.default.createElement(react_native_1.View, { style: styles.headerActions },
                props.enableNotificationBell !== false && notifGranted ? (react_1.default.createElement(react_native_1.TouchableOpacity, { style: styles.headerActionButton, onPress: handleBellPress },
                    react_1.default.createElement(react_native_1.Text, { style: { fontSize: 16 } }, "\uD83D\uDD14"))) : null,
                react_1.default.createElement(react_native_1.TouchableOpacity, { style: styles.headerActionButton, onPress: () => {
                        notifiedIdsRef.current.clear();
                        void clearChat();
                    } },
                    react_1.default.createElement(react_native_1.Text, { style: { fontSize: 16 } }, "\u21BA")),
                props.onClose ? (react_1.default.createElement(react_native_1.TouchableOpacity, { style: styles.headerActionButton, onPress: props.onClose },
                    react_1.default.createElement(react_native_1.Text, { style: { fontSize: 16 } }, "\u2715"))) : null)),
        react_1.default.createElement(react_native_1.FlatList, { ref: listRef, data: visibleMessages, keyExtractor: (m) => m.id, contentContainerStyle: styles.messageList, renderItem: ({ item }) => (react_1.default.createElement(Bubble, { message: item, t: t, avatarIcon: theme?.avatar_icon, avatarUrl: theme?.avatar_url, showSenderTag: theme?.show_sender_tag, onCopyCode: props.onCopyCode })), ListFooterComponent: showTypingIndicator ? (react_1.default.createElement(TypingIndicator, { t: t, avatarIcon: theme?.avatar_icon, avatarUrl: theme?.avatar_url })) : null }),
        theme?.conversation_starters && theme.conversation_starters.length > 0 && messages.length <= 1 && (react_1.default.createElement(react_native_1.View, { style: styles.starters }, theme.conversation_starters.map((s, i) => (react_1.default.createElement(react_native_1.TouchableOpacity, { key: i, style: [styles.starterChip, { borderColor: withAlpha(accent, 0.35) }], onPress: () => handleStarter(s) },
            react_1.default.createElement(react_native_1.Text, { style: [styles.starterText, { color: accent }], numberOfLines: 2 }, s)))))),
        aiPaused && (react_1.default.createElement(react_native_1.View, { style: styles.banner },
            react_1.default.createElement(react_native_1.Text, { style: styles.bannerText }, "A human agent has taken over this conversation."))),
        error && (react_1.default.createElement(react_native_1.View, { style: [styles.banner, styles.errorBanner] },
            react_1.default.createElement(react_native_1.Text, { style: styles.bannerText }, error))),
        react_1.default.createElement(react_native_1.View, { style: [
                styles.composer,
                { backgroundColor: inputBarBg, borderColor: withAlpha(t.headerText, 0.12) },
            ] },
            showEmojiPicker && react_1.default.createElement(ChattyEmojiPicker_1.ChattyEmojiPicker, { onPick: (emoji) => setInput((v) => v + emoji) }),
            showAttachMenu && (react_1.default.createElement(react_native_1.View, { style: styles.attachMenu },
                react_1.default.createElement(AttachMenuOption, { glyph: "\uD83D\uDCF7", label: "Camera", onPress: () => {
                        setShowAttachMenu(false);
                        (props.onCameraPress || props.onAttachPress)?.(helpers);
                    } }),
                react_1.default.createElement(AttachMenuOption, { glyph: "\uD83D\uDDBC\uFE0F", label: "Photo Library", onPress: () => {
                        setShowAttachMenu(false);
                        (props.onPhotoLibraryPress || props.onAttachPress)?.(helpers);
                    } }),
                react_1.default.createElement(AttachMenuOption, { glyph: "\uD83D\uDCC4", label: "Documents", onPress: () => {
                        setShowAttachMenu(false);
                        (props.onDocumentPress || props.onAttachPress)?.(helpers);
                    } }),
                react_1.default.createElement(AttachMenuOption, { glyph: "\uD83D\uDCCD", label: "Location", onPress: () => {
                        setShowAttachMenu(false);
                        (props.onShareLocationPress || props.onAttachPress)?.(helpers);
                    } }))),
            react_1.default.createElement(react_native_1.TextInput, { style: [styles.input, { color: inputBarText }], value: input, onChangeText: setInput, placeholder: "Type a message\u2026", placeholderTextColor: "#9ca3af", multiline: true, onSubmitEditing: handleSend }),
            react_1.default.createElement(react_native_1.View, { style: styles.composerIconRow },
                react_1.default.createElement(react_native_1.View, { style: styles.composerIconGroup },
                    react_1.default.createElement(react_native_1.TouchableOpacity, { style: styles.iconButton, onPress: toggleEmojiPicker },
                        react_1.default.createElement(react_native_1.Text, { style: [styles.iconButtonText, inputBarIconTint ? { color: inputBarIconTint } : null] }, "\uD83D\uDE42")),
                    react_1.default.createElement(react_native_1.TouchableOpacity, { style: styles.iconButton, onPress: toggleAttachMenu },
                        react_1.default.createElement(react_native_1.Text, { style: [styles.iconButtonText, inputBarIconTint ? { color: inputBarIconTint } : null] }, "\uD83D\uDCCE")),
                    props.onMicPress ? (react_1.default.createElement(react_native_1.TouchableOpacity, { style: styles.iconButton, onPress: () => props.onMicPress?.(helpers) },
                        react_1.default.createElement(react_native_1.Text, { style: [styles.iconButtonText, inputBarIconTint ? { color: inputBarIconTint } : null] }, "\uD83C\uDFA4"))) : null),
                react_1.default.createElement(SendButton, { style: theme?.send_button_style, accent: sendBtnBg, textColor: sendBtnText, enabled: !!input.trim() && !sending, onPress: handleSend })),
            !theme?.hide_branding ? (react_1.default.createElement(react_native_1.TouchableOpacity, { onPress: () => react_native_1.Linking.openURL("https://chatty.personaliai.com") },
                react_1.default.createElement(react_native_1.Text, { style: [
                        styles.brandingFooter,
                        { color: withAlpha(t.containerBg === "#ffffff" ? "#111827" : t.botBubbleText, 0.4) },
                    ] },
                    "Powered by ",
                    react_1.default.createElement(react_native_1.Text, { style: { fontWeight: "700" } }, "Chatty")))) : null)));
});
/** Applies an alpha to a "#rrggbb" hex color; passes rgba()/other formats through unchanged. */
function withAlpha(hex, alpha) {
    if (!hex.startsWith("#") || hex.length !== 7)
        return hex;
    const a = Math.round(alpha * 255).toString(16).padStart(2, "0");
    return `${hex}${a}`;
}
function PulsingDot({ color }) {
    const opacity = (0, react_1.useRef)(new react_native_1.Animated.Value(1)).current;
    (0, react_1.useEffect)(() => {
        if (!react_native_1.Animated.loop || !react_native_1.Animated.sequence)
            return;
        const loop = react_native_1.Animated.loop(react_native_1.Animated.sequence([
            react_native_1.Animated.timing(opacity, { toValue: 0.5, duration: 1000, useNativeDriver: true }),
            react_native_1.Animated.timing(opacity, { toValue: 1, duration: 1000, useNativeDriver: true }),
        ]));
        loop.start();
        return () => loop.stop();
    }, [opacity]);
    return react_1.default.createElement(react_native_1.Animated.View, { style: [styles.pulsingDot, { backgroundColor: color, opacity }] });
}
function AttachMenuOption({ glyph, label, onPress }) {
    return (react_1.default.createElement(react_native_1.TouchableOpacity, { style: styles.attachMenuOption, onPress: onPress },
        react_1.default.createElement(react_native_1.Text, { style: { fontSize: 22 } }, glyph),
        react_1.default.createElement(react_native_1.Text, { style: styles.attachMenuOptionLabel }, label)));
}
function BotAvatar({ t, avatarIcon, avatarUrl }) {
    return (react_1.default.createElement(react_native_1.View, { style: [styles.bubbleAvatar, { backgroundColor: t.botBubbleBg }] }, avatarIcon === "custom" && avatarUrl ? (react_1.default.createElement(react_native_1.Image, { source: { uri: avatarUrl }, style: styles.bubbleAvatarImage })) : (react_1.default.createElement(react_native_1.Text, { style: { fontSize: 12 } }, avatarGlyph(avatarIcon)))));
}
function SendButton({ style, accent, textColor, enabled, onPress, }) {
    const shapeStyle = style === "square"
        ? styles.sendButtonSquare
        : style === "label"
            ? styles.sendButtonLabel
            : styles.sendButtonRound;
    return (react_1.default.createElement(react_native_1.TouchableOpacity, { style: [shapeStyle, { backgroundColor: accent, opacity: enabled ? 1 : 0.5 }], onPress: onPress, disabled: !enabled }, style === "label" ? (react_1.default.createElement(react_native_1.View, { style: { flexDirection: "row", alignItems: "center", gap: 6 } },
        react_1.default.createElement(react_native_1.Text, { style: { color: textColor, fontSize: 14 } }, sendGlyph(style)),
        react_1.default.createElement(react_native_1.Text, { style: { color: textColor, fontSize: 12, fontWeight: "600" } }, "Send"))) : (react_1.default.createElement(react_native_1.Text, { style: [styles.sendButtonText, { color: textColor }] }, sendGlyph(style)))));
}
function Bubble({ message, t, avatarIcon, avatarUrl, showSenderTag, onCopyCode, }) {
    const isUser = message.role === "user";
    const radius = isUser ? t.userBubbleRadius : t.botBubbleRadius;
    return (react_1.default.createElement(react_native_1.View, { style: [styles.bubbleRow, isUser ? styles.bubbleRowUser : styles.bubbleRowAssistant] },
        react_1.default.createElement(react_native_1.View, { style: styles.bubbleGroup },
            !isUser && react_1.default.createElement(BotAvatar, { t: t, avatarIcon: avatarIcon, avatarUrl: avatarUrl }),
            react_1.default.createElement(react_native_1.View, { style: { flexShrink: 1 } },
                !isUser && showSenderTag && (react_1.default.createElement(react_native_1.Text, { style: [styles.senderTag, { color: withAlpha(t.botBubbleText, 0.5) }] }, message.role === "agent" ? "HUMAN AGENT" : "AI")),
                react_1.default.createElement(react_native_1.View, { style: [
                        styles.bubble,
                        (0, designTokens_1.chattyBubbleRadii)(radius, isUser),
                        { backgroundColor: isUser ? t.userBubbleBg : t.botBubbleBg },
                    ] },
                    message.fileUrl ? react_1.default.createElement(react_native_1.Image, { source: { uri: message.fileUrl }, style: styles.attachedImage }) : null,
                    message.text ? (isUser ? (react_1.default.createElement(react_native_1.Text, { style: [styles.bubbleTextUser, { color: t.userBubbleText }] }, message.text)) : (react_1.default.createElement(ChattyMarkdown_1.ChattyMarkdown, { text: message.text, color: t.botBubbleText, fontSize: 13, style: styles.bubbleTextAssistant, onCopyCode: onCopyCode }))) : null)))));
}
function TypingIndicator({ t, avatarIcon, avatarUrl, }) {
    return (react_1.default.createElement(react_native_1.View, { style: [styles.bubbleRow, styles.bubbleRowAssistant] },
        react_1.default.createElement(react_native_1.View, { style: styles.bubbleGroup },
            react_1.default.createElement(BotAvatar, { t: t, avatarIcon: avatarIcon, avatarUrl: avatarUrl }),
            react_1.default.createElement(react_native_1.View, { style: [styles.bubble, (0, designTokens_1.chattyBubbleRadii)(t.botBubbleRadius, false), { backgroundColor: t.botBubbleBg }] },
                react_1.default.createElement(react_native_1.ActivityIndicator, { size: "small", color: t.botBubbleText })))));
}
/** Backward compatibility alias for ChattyMarkdown. */
exports.SimpleMarkdown = ChattyMarkdown_1.ChattyMarkdown;
const styles = react_native_1.StyleSheet.create({
    container: { flex: 1, backgroundColor: "#fff" },
    center: { alignItems: "center", justifyContent: "center" },
    // px-4 pt-3 pb-2 on web -> 16 horizontal, 12 top, 8 bottom.
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 8,
        gap: 6,
    },
    headerAvatar: {
        width: 44, height: 44, borderRadius: 22,
        alignItems: "center", justifyContent: "center",
        marginRight: 4,
    },
    headerAvatarImage: { width: 34, height: 34, borderRadius: 17 },
    headerTitle: { fontSize: 15, fontWeight: "600" },
    headerStatusRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
    headerStatus: { fontSize: 10 },
    brandingFooter: { fontSize: 10, textAlign: "center", paddingTop: 6, paddingBottom: 2, fontVariant: ["small-caps"] },
    senderTag: { fontSize: 9, fontWeight: "600", letterSpacing: 0.6, textTransform: "uppercase", paddingLeft: 2, paddingBottom: 2 },
    headerActions: { flexDirection: "row", gap: 2 },
    headerActionButton: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
    pulsingDot: { width: 6, height: 6, borderRadius: 3 },
    // p-4 space-y-4 on web -> 16 padding, 16 gap between rows.
    messageList: { padding: 16, gap: 16 },
    bubbleRow: { flexDirection: "row" },
    bubbleRowUser: { justifyContent: "flex-end" },
    bubbleRowAssistant: { justifyContent: "flex-start" },
    // max-w-[88%] on web.
    bubbleGroup: { flexDirection: "row", alignItems: "flex-end", gap: 8, maxWidth: "88%" },
    bubbleAvatar: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    bubbleAvatarImage: { width: 24, height: 24, borderRadius: 12 },
    bubble: { paddingHorizontal: 10, paddingVertical: 10 }, // p-2.5 on web
    bubbleTextUser: { color: "#fff", fontSize: 13, lineHeight: 18 },
    bubbleTextAssistant: { color: "#111827", fontSize: 13, lineHeight: 18 },
    attachedImage: { width: 160, height: 120, borderRadius: 10, marginBottom: 6 },
    starters: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
    starterChip: {
        borderWidth: 1,
        borderColor: "#e5e7eb",
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingVertical: 8,
        maxWidth: "100%",
    },
    starterText: { fontSize: 13, fontWeight: "500", color: "#374151" },
    banner: { backgroundColor: "#fef3c7", paddingHorizontal: 16, paddingVertical: 8 },
    errorBanner: { backgroundColor: "#fee2e2" },
    bannerText: { fontSize: 12, color: "#374151" },
    composer: {
        margin: 10,
        borderWidth: 1,
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingTop: 10,
        paddingBottom: 6,
    },
    attachMenu: {
        flexDirection: "row",
        gap: 12,
        marginBottom: 8,
        padding: 10,
        backgroundColor: "#fff",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#e5e7eb",
        shadowColor: "#000",
        shadowOpacity: 0.18,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
    },
    attachMenuOption: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 14,
        backgroundColor: "#f3f4f6",
        borderRadius: 12,
        gap: 4,
    },
    attachMenuOptionLabel: { fontSize: 12, color: "#4b5563" },
    input: {
        maxHeight: 100,
        fontSize: 13,
        padding: 0,
    },
    composerIconRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: 4,
    },
    composerIconGroup: { flexDirection: "row", gap: 6 },
    iconButton: {
        width: 32, height: 32,
        alignItems: "center", justifyContent: "center",
    },
    iconButtonText: { fontSize: 18 },
    sendButtonRound: {
        width: 32, height: 32, borderRadius: 16,
        alignItems: "center", justifyContent: "center",
    },
    sendButtonSquare: {
        width: 32, height: 32, borderRadius: 10,
        alignItems: "center", justifyContent: "center",
    },
    sendButtonLabel: {
        height: 32, borderRadius: 16, paddingHorizontal: 14,
        alignItems: "center", justifyContent: "center",
    },
    sendButtonText: { fontSize: 16, fontWeight: "700" },
});
