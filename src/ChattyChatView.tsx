import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Linking,
  Animated,
  LayoutAnimation,
  UIManager,
  PermissionsAndroid,
  AppState,
} from "react-native";
import {
  ChattyIdentity,
  ChattyPushRegistrationParams,
  ChattyPushRegistrationResponse,
} from "./api";
import { ChattyMessage, useChattyChat, UseChattyChatOptions } from "./useChattyChat";
import { CHATTY_DESIGN_TOKENS, chattyNormalizeWidgetStyle, chattyBubbleRadii, ChattyDesignTokens } from "./designTokens";
import { ChattyEmojiPicker } from "./ChattyEmojiPicker";
import { ChattyMarkdown } from "./ChattyMarkdown";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/** Helper actions passed to attach-menu and mic callbacks on `ChattyChatView`. */
export interface ChattyChatViewHelpers {
  sendImage: (file: { uri: string; name: string; type: string }, caption?: string) => Promise<void>;
  sendText: (text: string) => Promise<void>;
  setInputText: (text: string) => void;
}

/** Imperative ref handle exposed by `ChattyChatView`. */
export interface ChattyChatViewHandle {
  sendImage: (file: { uri: string; name: string; type: string }, caption?: string) => Promise<void>;
  sendText: (text: string) => Promise<void>;
  clearChat: () => Promise<void>;
  identify: (identityToken: string) => Promise<ChattyIdentity>;
  logout: () => Promise<void>;
  registerPushToken: (
    params: Omit<ChattyPushRegistrationParams, "sessionId">
  ) => Promise<ChattyPushRegistrationResponse>;
}

export interface ChattyChatViewProps extends UseChattyChatOptions {
  /** Called once theme/config has loaded and the chat is ready to use. */
  onReady?: () => void;
  /** Called once after each assistant/agent message finishes arriving (mirrors `chatty:message`). */
  onMessage?: (message: ChattyMessage) => void;
  /** Called when the attachment button is pressed and no onCameraPress/onPhotoLibraryPress
   * are given — kept for backward compatibility with earlier SDK versions. */
  onAttachPress?: (helpers: ChattyChatViewHelpers) => void;
  /** Called when "Camera" is tapped in the attach menu. Wire with expo-image-picker /
   * react-native-image-picker and call `helpers.sendImage(file)` (or via component ref). */
  onCameraPress?: (helpers: ChattyChatViewHelpers) => void;
  /** Called when "Photo Library" is tapped in the attach menu — same pattern as onCameraPress. */
  onPhotoLibraryPress?: (helpers: ChattyChatViewHelpers) => void;
  /** Called when "Documents" is tapped in the attach menu — same pattern as onCameraPress. */
  onDocumentPress?: (helpers: ChattyChatViewHelpers) => void;
  /** Called when "Location" is tapped in the attach menu — use `helpers.setInputText(...)` to
   * insert a Google Maps link into the composer matching the web widget. */
  onShareLocationPress?: (helpers: ChattyChatViewHelpers) => void;
  /** Called when the mic button is tapped. Wire with your audio recorder + `ChattyClient.transcribe()`
   * and populate the composer via `helpers.setInputText(transcript)`. */
  onMicPress?: (helpers: ChattyChatViewHelpers) => void;
  /** Called when the user taps Copy on a markdown code block inside assistant messages. */
  onCopyCode?: (code: string) => void;
  /** Called when the header's notification-bell button is tapped (only shown once granted). */
  onNotificationBellPress?: () => void;
  /** Renders a close (✕) button in the header when provided. */
  onClose?: () => void;
  /** Set `false` to force-hide the header's notification-bell button regardless of permission state. */
  enableNotificationBell?: boolean;
}

/** Mirrors standalone.tsx's LAUNCHER_ICONS map + its MessageCircle fallback:
 * logo(no logoUrl)/custom(no avatarUrl)/anything unmatched falls back to a
 * chat-bubble glyph, NOT a robot — web only shows the robot for avatar_icon
 * === "bot" specifically. */
export function avatarGlyph(avatarIcon: string | null | undefined): string {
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

function sendGlyph(style: string | null | undefined): string {
  switch (style) {
    case "arrowUp": return "↑";
    case "arrowRight": return "→";
    case "square": return "➤";
    default: return "➤"; // "plane"/"label"
  }
}

const EASE_LAYOUT = LayoutAnimation.create
  ? LayoutAnimation.create(220, LayoutAnimation.Types?.easeInEaseOut, LayoutAnimation.Properties?.opacity)
  : undefined;

export const ChattyChatView = forwardRef<ChattyChatViewHandle, ChattyChatViewProps>(
  function ChattyChatView(props, ref) {
    const {
      theme,
      ready,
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
    } = useChattyChat(props);
    const [input, setInput] = useState("");
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [showAttachMenu, setShowAttachMenu] = useState(false);
    const listRef = useRef<FlatList<ChattyMessage>>(null);
    const designId = chattyNormalizeWidgetStyle(theme?.widget_style);

    useImperativeHandle(
      ref,
      () => ({
        sendImage,
        sendText,
        clearChat,
        identify,
        logout,
        registerPushToken,
      }),
      [sendImage, sendText, clearChat, identify, logout, registerPushToken]
    );

    const helpers = useMemo<ChattyChatViewHelpers>(
      () => ({
        sendImage,
        sendText,
        setInputText: setInput,
      }),
      [sendImage, sendText]
    );

    // Per-section dashboard overrides layered on top of the design's own
    // palette — mirrors chatty-android-sdk/chatty_flutter's color_scheme merge.
    const t = useMemo(() => {
      const base = CHATTY_DESIGN_TOKENS[designId];
      const cs = theme?.color_scheme;
      if (!cs) return base;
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

    const notifiedIdsRef = useRef<Set<string>>(new Set());
    const prevBotIdRef = useRef<string>(props.botId);
    if (prevBotIdRef.current !== props.botId) {
      prevBotIdRef.current = props.botId;
      notifiedIdsRef.current.clear();
    }

    useEffect(() => {
      if (ready) props.onReady?.();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready]);

    // Fire `onMessage` exactly ONCE per completed assistant/agent message —
    // never on an empty streaming placeholder or intermediate SSE tokens.
    useEffect(() => {
      if (messages.length === 0) return;

      for (let i = 0; i < messages.length; i++) {
        const msg = messages[i];
        if (msg.role === "user") continue;
        if (notifiedIdsRef.current.has(msg.id)) continue;

        const isLastStreamingAssistant =
          sending && i === messages.length - 1 && msg.role === "assistant";
        if (isLastStreamingAssistant) continue;
        if (!msg.text.trim() && !msg.fileUrl) continue;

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
      if (!text || sending) return;
      setInput("");
      setShowEmojiPicker(false);
      setShowAttachMenu(false);
      void sendText(text);
    };

    const handleStarter = (starter: string) => {
      if (sending) return;
      void sendText(starter);
    };

    const toggleEmojiPicker = () => {
      if (EASE_LAYOUT) LayoutAnimation.configureNext(EASE_LAYOUT);
      setShowAttachMenu(false);
      setShowEmojiPicker((v) => !v);
    };

    const toggleAttachMenu = () => {
      if (EASE_LAYOUT) LayoutAnimation.configureNext(EASE_LAYOUT);
      setShowEmojiPicker(false);
      setShowAttachMenu((v) => !v);
    };

    // Reflect-only POST_NOTIFICATIONS check on Android 13+.
    const [notifGranted, setNotifGranted] = useState(
      !(Platform.OS === "android" && Platform.Version >= 33)
    );
    useEffect(() => {
      if (!(Platform.OS === "android" && Platform.Version >= 33)) return;
      const check = () => {
        PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)
          .then(setNotifGranted)
          .catch(() => {});
      };
      check();
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") check();
      });
      return () => sub.remove();
    }, []);
    const handleBellPress = () => {
      props.onNotificationBellPress?.();
    };

    if (!ready) {
      return (
        <View style={[styles.container, styles.center, { backgroundColor: t.containerBg }]}>
          <ActivityIndicator color={accent} />
        </View>
      );
    }

    const hasEmptyStreamingPlaceholder =
      sending &&
      messages.length > 0 &&
      messages[messages.length - 1].role === "assistant" &&
      messages[messages.length - 1].text.length === 0;
    const visibleMessages = hasEmptyStreamingPlaceholder
      ? messages.slice(0, messages.length - 1)
      : messages;
    const showTypingIndicator =
      sending &&
      (visibleMessages.length === 0 || visibleMessages[visibleMessages.length - 1].role === "user");

    return (
      <KeyboardAvoidingView
        style={[styles.container, { backgroundColor: t.containerBg }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
      >
        <View style={[styles.header, { backgroundColor: t.headerBg }]}>
          <View style={[styles.headerAvatar, { backgroundColor: withAlpha(t.headerText, 0.08) }]}>
            {theme?.logo_url ? (
              <Image source={{ uri: theme.logo_url }} style={styles.headerAvatarImage} />
            ) : (
              <Text style={{ fontSize: 20 }}>{avatarGlyph(theme?.avatar_icon)}</Text>
            )}
          </View>
          <View style={{ flexShrink: 1, flex: 1 }}>
            <Text style={[styles.headerTitle, { color: t.headerText }]} numberOfLines={1}>
              {theme?.name || "Chatty Assistant"}
            </Text>
            <View style={styles.headerStatusRow}>
              <PulsingDot color="#22c55e" />
              <Text style={[styles.headerStatus, { color: withAlpha(t.headerText, 0.7) }]}>
                Online · replies instantly
              </Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            {props.enableNotificationBell !== false && notifGranted ? (
              <TouchableOpacity style={styles.headerActionButton} onPress={handleBellPress}>
                <Text style={{ fontSize: 16 }}>🔔</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={() => {
                notifiedIdsRef.current.clear();
                void clearChat();
              }}
            >
              <Text style={{ fontSize: 16 }}>↺</Text>
            </TouchableOpacity>
            {props.onClose ? (
              <TouchableOpacity style={styles.headerActionButton} onPress={props.onClose}>
                <Text style={{ fontSize: 16 }}>✕</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <FlatList
          ref={listRef}
          data={visibleMessages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.messageList}
          renderItem={({ item }) => (
            <Bubble
              message={item}
              t={t}
              avatarIcon={theme?.avatar_icon}
              avatarUrl={theme?.avatar_url}
              showSenderTag={theme?.show_sender_tag}
              onCopyCode={props.onCopyCode}
            />
          )}
          ListFooterComponent={
            showTypingIndicator ? (
              <TypingIndicator t={t} avatarIcon={theme?.avatar_icon} avatarUrl={theme?.avatar_url} />
            ) : null
          }
        />

        {theme?.conversation_starters && theme.conversation_starters.length > 0 && messages.length <= 1 && (
          <View style={styles.starters}>
            {theme.conversation_starters.map((s, i) => (
              <TouchableOpacity
                key={i}
                style={[styles.starterChip, { borderColor: withAlpha(accent, 0.35) }]}
                onPress={() => handleStarter(s)}
              >
                <Text style={[styles.starterText, { color: accent }]} numberOfLines={2}>
                  {s}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {aiPaused && (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>A human agent has taken over this conversation.</Text>
          </View>
        )}
        {error && (
          <View style={[styles.banner, styles.errorBanner]}>
            <Text style={styles.bannerText}>{error}</Text>
          </View>
        )}

        {/* Bordered rounded-16 bar with the input on top and an icon row
            (emoji + attach + mic + send) below, matching .chat-input-bar on web. */}
        <View
          style={[
            styles.composer,
            { backgroundColor: inputBarBg, borderColor: withAlpha(t.headerText, 0.12) },
          ]}
        >
          {showEmojiPicker && <ChattyEmojiPicker onPick={(emoji) => setInput((v) => v + emoji)} />}
          {showAttachMenu && (
            <View style={styles.attachMenu}>
              <AttachMenuOption
                glyph="📷"
                label="Camera"
                onPress={() => {
                  setShowAttachMenu(false);
                  (props.onCameraPress || props.onAttachPress)?.(helpers);
                }}
              />
              <AttachMenuOption
                glyph="🖼️"
                label="Photo Library"
                onPress={() => {
                  setShowAttachMenu(false);
                  (props.onPhotoLibraryPress || props.onAttachPress)?.(helpers);
                }}
              />
              <AttachMenuOption
                glyph="📄"
                label="Documents"
                onPress={() => {
                  setShowAttachMenu(false);
                  (props.onDocumentPress || props.onAttachPress)?.(helpers);
                }}
              />
              <AttachMenuOption
                glyph="📍"
                label="Location"
                onPress={() => {
                  setShowAttachMenu(false);
                  (props.onShareLocationPress || props.onAttachPress)?.(helpers);
                }}
              />
            </View>
          )}

          <TextInput
            style={[styles.input, { color: inputBarText }]}
            value={input}
            onChangeText={setInput}
            placeholder="Type a message…"
            placeholderTextColor="#9ca3af"
            multiline
            onSubmitEditing={handleSend}
          />
          <View style={styles.composerIconRow}>
            <View style={styles.composerIconGroup}>
              <TouchableOpacity style={styles.iconButton} onPress={toggleEmojiPicker}>
                <Text style={[styles.iconButtonText, inputBarIconTint ? { color: inputBarIconTint } : null]}>
                  🙂
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconButton} onPress={toggleAttachMenu}>
                <Text style={[styles.iconButtonText, inputBarIconTint ? { color: inputBarIconTint } : null]}>
                  📎
                </Text>
              </TouchableOpacity>
              {props.onMicPress ? (
                <TouchableOpacity style={styles.iconButton} onPress={() => props.onMicPress?.(helpers)}>
                  <Text style={[styles.iconButtonText, inputBarIconTint ? { color: inputBarIconTint } : null]}>
                    🎤
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <SendButton
              style={theme?.send_button_style}
              accent={sendBtnBg}
              textColor={sendBtnText}
              enabled={!!input.trim() && !sending}
              onPress={handleSend}
            />
          </View>
          {!theme?.hide_branding ? (
            <TouchableOpacity onPress={() => Linking.openURL("https://chatty.personaliai.com")}>
              <Text
                style={[
                  styles.brandingFooter,
                  { color: withAlpha(t.containerBg === "#ffffff" ? "#111827" : t.botBubbleText, 0.4) },
                ]}
              >
                Powered by <Text style={{ fontWeight: "700" }}>Chatty</Text>
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    );
  }
);

/** Applies an alpha to a "#rrggbb" hex color; passes rgba()/other formats through unchanged. */
function withAlpha(hex: string, alpha: number): string {
  if (!hex.startsWith("#") || hex.length !== 7) return hex;
  const a = Math.round(alpha * 255).toString(16).padStart(2, "0");
  return `${hex}${a}`;
}

function PulsingDot({ color }: { color: string }) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!Animated.loop || !Animated.sequence) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, duration: 1000, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={[styles.pulsingDot, { backgroundColor: color, opacity }]} />;
}

function AttachMenuOption({ glyph, label, onPress }: { glyph: string; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.attachMenuOption} onPress={onPress}>
      <Text style={{ fontSize: 22 }}>{glyph}</Text>
      <Text style={styles.attachMenuOptionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

function BotAvatar({ t, avatarIcon, avatarUrl }: { t: ChattyDesignTokens; avatarIcon?: string | null; avatarUrl?: string | null }) {
  return (
    <View style={[styles.bubbleAvatar, { backgroundColor: t.botBubbleBg }]}>
      {avatarIcon === "custom" && avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.bubbleAvatarImage} />
      ) : (
        <Text style={{ fontSize: 12 }}>{avatarGlyph(avatarIcon)}</Text>
      )}
    </View>
  );
}

function SendButton({
  style,
  accent,
  textColor,
  enabled,
  onPress,
}: {
  style?: string | null;
  accent: string;
  textColor: string;
  enabled: boolean;
  onPress: () => void;
}) {
  const shapeStyle =
    style === "square"
      ? styles.sendButtonSquare
      : style === "label"
        ? styles.sendButtonLabel
        : styles.sendButtonRound;
  return (
    <TouchableOpacity
      style={[shapeStyle, { backgroundColor: accent, opacity: enabled ? 1 : 0.5 }]}
      onPress={onPress}
      disabled={!enabled}
    >
      {style === "label" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={{ color: textColor, fontSize: 14 }}>{sendGlyph(style)}</Text>
          <Text style={{ color: textColor, fontSize: 12, fontWeight: "600" }}>Send</Text>
        </View>
      ) : (
        <Text style={[styles.sendButtonText, { color: textColor }]}>{sendGlyph(style)}</Text>
      )}
    </TouchableOpacity>
  );
}

function Bubble({
  message,
  t,
  avatarIcon,
  avatarUrl,
  showSenderTag,
  onCopyCode,
}: {
  message: ChattyMessage;
  t: ChattyDesignTokens;
  avatarIcon?: string | null;
  avatarUrl?: string | null;
  showSenderTag?: boolean;
  onCopyCode?: (code: string) => void;
}) {
  const isUser = message.role === "user";
  const radius = isUser ? t.userBubbleRadius : t.botBubbleRadius;
  return (
    <View style={[styles.bubbleRow, isUser ? styles.bubbleRowUser : styles.bubbleRowAssistant]}>
      <View style={styles.bubbleGroup}>
        {!isUser && <BotAvatar t={t} avatarIcon={avatarIcon} avatarUrl={avatarUrl} />}
        <View style={{ flexShrink: 1 }}>
          {/* Matches EmbedClient.tsx's own tiny uppercase sender label: 9sp,
              semibold, tracked-out, assistant/agent only. */}
          {!isUser && showSenderTag && (
            <Text style={[styles.senderTag, { color: withAlpha(t.botBubbleText, 0.5) }]}>
              {message.role === "agent" ? "HUMAN AGENT" : "AI"}
            </Text>
          )}
          <View
            style={[
              styles.bubble,
              chattyBubbleRadii(radius, isUser),
              { backgroundColor: isUser ? t.userBubbleBg : t.botBubbleBg },
            ]}
          >
            {message.fileUrl ? <Image source={{ uri: message.fileUrl }} style={styles.attachedImage} /> : null}
            {message.text ? (
              isUser ? (
                <Text style={[styles.bubbleTextUser, { color: t.userBubbleText }]}>{message.text}</Text>
              ) : (
                <ChattyMarkdown
                  text={message.text}
                  color={t.botBubbleText}
                  fontSize={13}
                  style={styles.bubbleTextAssistant}
                  onCopyCode={onCopyCode}
                />
              )
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

function TypingIndicator({
  t,
  avatarIcon,
  avatarUrl,
}: {
  t: ChattyDesignTokens;
  avatarIcon?: string | null;
  avatarUrl?: string | null;
}) {
  return (
    <View style={[styles.bubbleRow, styles.bubbleRowAssistant]}>
      <View style={styles.bubbleGroup}>
        <BotAvatar t={t} avatarIcon={avatarIcon} avatarUrl={avatarUrl} />
        <View style={[styles.bubble, chattyBubbleRadii(t.botBubbleRadius, false), { backgroundColor: t.botBubbleBg }]}>
          <ActivityIndicator size="small" color={t.botBubbleText} />
        </View>
      </View>
    </View>
  );
}

/** Backward compatibility alias for ChattyMarkdown. */
export const SimpleMarkdown = ChattyMarkdown;

const styles = StyleSheet.create({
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
