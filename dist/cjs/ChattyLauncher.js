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
exports.ChattyLauncher = ChattyLauncher;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const ChattyChatView_1 = require("./ChattyChatView");
const ChattyEmbedView_1 = require("./ChattyEmbedView");
const api_1 = require("./api");
const designTokens_1 = require("./designTokens");
const FALLBACK_DESIGN = "minimal";
/**
 * Floating launcher button + full-screen modal chat panel (the actual web
 * widget page, loaded via ChattyEmbedView — see that file for why). 60x60
 * (widget.js's actual size), color/shadow follow the selected design's own
 * LAUNCHER_STYLES entry unless `color` is explicitly passed.
 */
function ChattyLauncher(props) {
    const { position = "right", color, ...chatProps } = props;
    const [open, setOpen] = (0, react_1.useState)(false);
    const [unread, setUnread] = (0, react_1.useState)(0);
    const [designId, setDesignId] = (0, react_1.useState)(FALLBACK_DESIGN);
    const [rawWidgetStyle, setRawWidgetStyle] = (0, react_1.useState)(undefined);
    const [avatarIcon, setAvatarIcon] = (0, react_1.useState)(undefined);
    const [avatarUrl, setAvatarUrl] = (0, react_1.useState)(undefined);
    const [launcherColorScheme, setLauncherColorScheme] = (0, react_1.useState)(undefined);
    const resolvedApiBaseUrl = (0, react_1.useMemo)(() => chatProps.apiBaseUrl ??
        (chatProps.baseUrl && chatProps.baseUrl !== ChattyEmbedView_1.chattyDefaultEmbedBaseUrl
            ? chatProps.baseUrl
            : api_1.DEFAULT_BASE_URL), [chatProps.apiBaseUrl, chatProps.baseUrl]);
    (0, react_1.useEffect)(() => {
        let cancelled = false;
        new api_1.ChattyClient({ botId: chatProps.botId, baseUrl: resolvedApiBaseUrl })
            .getTheme()
            .then((t) => {
            if (cancelled)
                return;
            setDesignId((0, designTokens_1.chattyNormalizeWidgetStyle)(t.widget_style));
            setRawWidgetStyle(t.widget_style);
            setAvatarIcon(t.avatar_icon);
            setAvatarUrl(t.avatar_url);
            setLauncherColorScheme(t.color_scheme?.launcher);
        })
            .catch(() => { });
        return () => {
            cancelled = true;
        };
    }, [chatProps.botId, resolvedApiBaseUrl]);
    const baseTokens = designTokens_1.CHATTY_DESIGN_TOKENS[designId] ?? designTokens_1.CHATTY_DESIGN_TOKENS[FALLBACK_DESIGN];
    // Explicit `color` prop > dashboard color_scheme.launcher override > design token.
    const tokens = {
        ...baseTokens,
        launcherBg: color ?? launcherColorScheme?.bg ?? baseTokens.launcherBg,
    };
    const launcherIconColor = launcherColorScheme?.text;
    const launcherRadii = (0, designTokens_1.chattyLauncherRadii)(rawWidgetStyle, 60, position);
    return (react_1.default.createElement(react_1.default.Fragment, null,
        react_1.default.createElement(react_native_1.TouchableOpacity, { style: [
                styles.button,
                launcherRadii,
                {
                    [position]: 20,
                    backgroundColor: tokens.launcherBg,
                    shadowColor: tokens.launcherShadow,
                },
            ], onPress: () => {
                setOpen(true);
                setUnread(0);
            }, activeOpacity: 0.85 },
            avatarIcon === "custom" && avatarUrl ? (react_1.default.createElement(react_native_1.Image, { source: { uri: avatarUrl }, style: styles.buttonIconImage })) : (react_1.default.createElement(react_native_1.Text, { style: [styles.buttonIcon, launcherIconColor ? { color: launcherIconColor } : null] }, (0, ChattyChatView_1.avatarGlyph)(avatarIcon))),
            unread > 0 && (react_1.default.createElement(react_native_1.View, { style: styles.badge },
                react_1.default.createElement(react_native_1.Text, { style: styles.badgeText }, unread > 9 ? "9+" : unread)))),
        react_1.default.createElement(react_native_1.Modal, { visible: open, animationType: "slide", presentationStyle: react_native_1.Platform.OS === "ios" ? "pageSheet" : undefined, onRequestClose: () => setOpen(false) },
            react_1.default.createElement(react_native_1.SafeAreaView, { style: styles.modalSafeArea },
                react_1.default.createElement(ChattyEmbedView_1.ChattyEmbedView, { ...chatProps, onMessage: () => {
                        if (!open)
                            setUnread((u) => u + 1);
                        chatProps.onMessage?.();
                    }, onClose: () => {
                        setOpen(false);
                        chatProps.onClose?.();
                    } })))));
}
const styles = react_native_1.StyleSheet.create({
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
