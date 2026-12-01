import React, { useEffect, useMemo, useState } from "react";
import { TouchableOpacity, Text, Image, StyleSheet, Modal, SafeAreaView, View, Platform } from "react-native";
import { avatarGlyph } from "./ChattyChatView";
import { ChattyEmbedView, ChattyEmbedViewProps, chattyDefaultEmbedBaseUrl } from "./ChattyEmbedView";
import { ChattyClient, ChattyTheme, DEFAULT_BASE_URL } from "./api";
import { CHATTY_DESIGN_TOKENS, chattyNormalizeWidgetStyle, chattyLauncherRadii } from "./designTokens";

export interface ChattyLauncherProps extends ChattyEmbedViewProps {
  /** "left" | "right", defaults to "right". */
  position?: "left" | "right";
  /** Optional solid hex color override for the launcher button (always wins over dashboard theme). */
  color?: string;
}

const FALLBACK_DESIGN = "minimal";

/**
 * Floating launcher button + full-screen modal chat panel (the actual web
 * widget page, loaded via ChattyEmbedView — see that file for why). 60x60
 * (widget.js's actual size), color/shadow follow the selected design's own
 * LAUNCHER_STYLES entry unless `color` is explicitly passed.
 */
export function ChattyLauncher(props: ChattyLauncherProps) {
  const { position = "right", color, ...chatProps } = props;
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [designId, setDesignId] = useState(FALLBACK_DESIGN);
  const [rawWidgetStyle, setRawWidgetStyle] = useState<string | undefined>(undefined);
  const [avatarIcon, setAvatarIcon] = useState<string | null | undefined>(undefined);
  const [avatarUrl, setAvatarUrl] = useState<string | null | undefined>(undefined);
  const [launcherColorScheme, setLauncherColorScheme] = useState<{ bg?: string; text?: string } | undefined>(undefined);

  const resolvedApiBaseUrl = useMemo(
    () =>
      chatProps.apiBaseUrl ??
      (chatProps.baseUrl && chatProps.baseUrl !== chattyDefaultEmbedBaseUrl
        ? chatProps.baseUrl
        : DEFAULT_BASE_URL),
    [chatProps.apiBaseUrl, chatProps.baseUrl]
  );

  useEffect(() => {
    let cancelled = false;
    new ChattyClient({ botId: chatProps.botId, baseUrl: resolvedApiBaseUrl })
      .getTheme()
      .then((t: ChattyTheme) => {
        if (cancelled) return;
        setDesignId(chattyNormalizeWidgetStyle(t.widget_style));
        setRawWidgetStyle(t.widget_style);
        setAvatarIcon(t.avatar_icon);
        setAvatarUrl(t.avatar_url);
        setLauncherColorScheme(t.color_scheme?.launcher);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [chatProps.botId, resolvedApiBaseUrl]);

  const baseTokens = CHATTY_DESIGN_TOKENS[designId] ?? CHATTY_DESIGN_TOKENS[FALLBACK_DESIGN];
  // Explicit `color` prop > dashboard color_scheme.launcher override > design token.
  const tokens = {
    ...baseTokens,
    launcherBg: color ?? launcherColorScheme?.bg ?? baseTokens.launcherBg,
  };
  const launcherIconColor = launcherColorScheme?.text;
  const launcherRadii = chattyLauncherRadii(rawWidgetStyle, 60, position);

  return (
    <>
      <TouchableOpacity
        style={[
          styles.button,
          launcherRadii,
          {
            [position]: 20,
            backgroundColor: tokens.launcherBg,
            shadowColor: tokens.launcherShadow,
          } as object,
        ]}
        onPress={() => {
          setOpen(true);
          setUnread(0);
        }}
        activeOpacity={0.85}
      >
        {avatarIcon === "custom" && avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.buttonIconImage} />
        ) : (
          <Text style={[styles.buttonIcon, launcherIconColor ? { color: launcherIconColor } : null]}>
            {avatarGlyph(avatarIcon)}
          </Text>
        )}
        {unread > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unread > 9 ? "9+" : unread}</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Close is driven by the page's own header close button (chatty:close)
          and Android's hardware back button via onRequestClose. */}
      <Modal
        visible={open}
        animationType="slide"
        presentationStyle={Platform.OS === "ios" ? "pageSheet" : undefined}
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView style={styles.modalSafeArea}>
          <ChattyEmbedView
            {...chatProps}
            onMessage={() => {
              if (!open) setUnread((u) => u + 1);
              chatProps.onMessage?.();
            }}
            onClose={() => {
              setOpen(false);
              chatProps.onClose?.();
            }}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    bottom: 20,
    // widget.js's launcher is 60x60px.
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    shadowOpacity: 1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    zIndex: 999,
  },
  buttonIcon: { fontSize: 24 },
  buttonIconImage: { width: 36, height: 36, borderRadius: 18 },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#ef4444",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  modalSafeArea: { flex: 1, backgroundColor: "#fff" },
});
