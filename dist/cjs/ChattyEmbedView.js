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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BRIDGE_SHIM_JS = exports.chattyDefaultEmbedBaseUrl = void 0;
exports.parseUrlParts = parseUrlParts;
exports.isTrustedEmbedOrigin = isTrustedEmbedOrigin;
exports.evaluateEmbedNavigation = evaluateEmbedNavigation;
exports.ChattyEmbedView = ChattyEmbedView;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const react_native_webview_1 = __importDefault(require("react-native-webview"));
const netinfo_1 = __importDefault(require("@react-native-community/netinfo"));
const api_1 = require("./api");
const designTokens_1 = require("./designTokens");
exports.chattyDefaultEmbedBaseUrl = "https://chatty.personaliai.com";
function isLoopbackHost(host) {
    const h = host.toLowerCase();
    return h === "localhost" || h === "127.0.0.1" || h === "10.0.2.2" || h === "[::1]" || h === "::1";
}
/**
 * Hermes-safe URL parser that extracts scheme, host, port, and normalized origin
 * without relying on `new URL(...).origin` (which throws or returns empty/null
 * on some React Native Hermes builds).
 */
function parseUrlParts(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string")
        return null;
    const trimmed = rawUrl.trim();
    if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed))
        return null;
    const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):(.*)$/.exec(trimmed);
    if (!schemeMatch)
        return null;
    const scheme = `${schemeMatch[1].toLowerCase()}:`;
    const rest = schemeMatch[2];
    if (!rest.startsWith("//")) {
        return { scheme, host: "", port: "", origin: "" };
    }
    const afterSlashes = rest.slice(2);
    const authorityEnd = afterSlashes.search(/[/?#]/);
    const authority = authorityEnd === -1 ? afterSlashes : afterSlashes.slice(0, authorityEnd);
    if (!authority)
        return null;
    // Reject userinfo (`user:pass@host`) to prevent origin-spoofing attacks.
    if (authority.includes("@"))
        return null;
    let host = "";
    let port = "";
    if (authority.startsWith("[")) {
        const closeIdx = authority.indexOf("]");
        if (closeIdx === -1)
            return null;
        host = authority.slice(0, closeIdx + 1).toLowerCase();
        const portPart = authority.slice(closeIdx + 1);
        if (portPart.startsWith(":")) {
            port = portPart.slice(1);
        }
        else if (portPart.length > 0) {
            return null;
        }
    }
    else {
        const colonIdx = authority.lastIndexOf(":");
        if (colonIdx !== -1) {
            host = authority.slice(0, colonIdx).toLowerCase();
            port = authority.slice(colonIdx + 1);
        }
        else {
            host = authority.toLowerCase();
        }
    }
    if (!host || /\s/.test(host))
        return null;
    if (port && !/^\d+$/.test(port))
        return null;
    const normalizedPort = (scheme === "https:" && port === "443") || (scheme === "http:" && port === "80") ? "" : port;
    const origin = `${scheme}//${host}${normalizedPort ? `:${normalizedPort}` : ""}`;
    return { scheme, host, port: normalizedPort, origin };
}
/**
 * Returns true only when `rawUrl` parses as a valid URL matching `expectedOrigin`
 * over `https:` (or `http:` strictly for local loopback development hosts).
 */
function isTrustedEmbedOrigin(rawUrl, expectedOrigin) {
    if (!rawUrl || !expectedOrigin)
        return false;
    const parsed = parseUrlParts(rawUrl);
    const expected = parseUrlParts(expectedOrigin);
    if (!parsed || !expected || !parsed.origin || !expected.origin)
        return false;
    if (parsed.origin !== expected.origin)
        return false;
    if (parsed.scheme === "https:")
        return true;
    if (parsed.scheme === "http:" && isLoopbackHost(parsed.host))
        return true;
    return false;
}
/**
 * Fail-closed navigation policy for `ChattyEmbedView`'s WebView.
 *
 * - Returns `true` (allow inside WebView) ONLY for the trusted embed origin.
 * - Opens external `https:`, `http:`, `mailto:`, `tel:`, `sms:` links externally
 *   and returns `false` so the WebView itself never navigates away.
 * - Fails CLOSED (`false`) for malformed URLs, unknown/dangerous schemes
 *   (`file:`, `javascript:`, `content:`, `intent:`, `data:`, `blob:`), and any error.
 */
function evaluateEmbedNavigation(rawUrl, expectedOrigin, openExternal = (url) => {
    react_native_1.Linking.openURL(url).catch(() => { });
}) {
    try {
        if (!rawUrl || typeof rawUrl !== "string")
            return false;
        const trimmed = rawUrl.trim();
        if (!trimmed)
            return false;
        if (isTrustedEmbedOrigin(trimmed, expectedOrigin)) {
            return true;
        }
        const parsed = parseUrlParts(trimmed);
        if (!parsed)
            return false;
        if (parsed.scheme === "mailto:" || parsed.scheme === "tel:" || parsed.scheme === "sms:") {
            openExternal(trimmed);
            return false;
        }
        if ((parsed.scheme === "https:" || parsed.scheme === "http:") && parsed.host.length > 0) {
            openExternal(trimmed);
            return false;
        }
        // Fail closed for file:, javascript:, data:, content:, intent:, blob:, about:, etc.
        return false;
    }
    catch {
        return false;
    }
}
// Injected before the page's own scripts run. EmbedClient.tsx only sends/accepts
// bridge messages when `window.parent !== window` (it thinks it's iframed) and
// filters inbound messages with `e.source !== window.parent` — a plain
// `window.ReactNativeWebView.postMessage` bridge satisfies neither check, since
// there's no real parent frame in a WebView. This shim gives the page a stable
// fake `window.parent` object so both checks pass in both directions.
exports.BRIDGE_SHIM_JS = `
(function() {
  if (window.__chattyBridgeInstalled) { return true; }
  window.__chattyBridgeInstalled = true;
  // MessageEvent's constructor only accepts a Window or MessagePort for
  // 'source' (not a generic EventTarget, and definitely not a plain object
  // literal) — a MessagePort from a throwaway MessageChannel is the only
  // one of those we can actually construct standalone. Its native
  // postMessage is shadowed with our own override (own-property lookup
  // beats the prototype's), so the port itself is never really used to
  // send anything, only to satisfy the type check and as a stable
  // identity for the page's own 'e.source !== window.parent' filter.
  var fakeParent = new MessageChannel().port1;
  fakeParent.postMessage = function(data) {
    try { window.ReactNativeWebView.postMessage(JSON.stringify(data)); } catch (e) {}
  };
  try {
    Object.defineProperty(window, 'parent', { get: function() { return fakeParent; }, configurable: true });
  } catch (e) {}
  window.__chattyDeliver = function(json) {
    try {
      var data = JSON.parse(json);
      window.dispatchEvent(new MessageEvent('message', { data: data, origin: window.location.origin, source: fakeParent }));
    } catch (e) {}
  };
  // Suppress raw browser window.alert() calls (e.g. "Browser push notifications
  // are not supported on this browser" from EmbedClient.tsx) which would otherwise
  // render as a jarring browser dialog.
  try {
    window.alert = function(msg) {
      try { console.log('[ChattyBridge] alert suppressed: ' + msg); } catch (e) {}
    };
  } catch (e) {}
  // Intercept getUserMedia so native host knows mic access was requested.
  try {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      var _origGUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = function(constraints) {
        try { fakeParent.postMessage({ type: 'chatty:mic-requested' }); } catch (e) {}
        return _origGUM(constraints);
      };
    }
  } catch (e) {}
  // Intercept geolocation so native host knows location access was requested.
  try {
    if (navigator.geolocation && navigator.geolocation.getCurrentPosition) {
      var _origGCP = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
      navigator.geolocation.getCurrentPosition = function(success, error, options) {
        try { fakeParent.postMessage({ type: 'chatty:location-requested' }); } catch (e) {}
        return _origGCP(success, error, options);
      };
    }
  } catch (e) {}
  true;
})();
`;
function OfflineView({ onRetry, bg, fg }) {
    return (react_1.default.createElement(react_native_1.View, { style: [styles.center, { backgroundColor: bg }] },
        react_1.default.createElement(react_native_1.Text, { style: [styles.offlineTitle, { color: fg }] }, "You're offline"),
        react_1.default.createElement(react_native_1.Text, { style: [styles.offlineBody, { color: fg }] }, "Check your connection and try again."),
        react_1.default.createElement(react_native_1.TouchableOpacity, { style: styles.retryButton, onPress: onRetry },
            react_1.default.createElement(react_native_1.Text, { style: styles.retryButtonText }, "Retry"))));
}
/**
 * Loads the bot's own web widget page (the exact code chatty.personaliai.com
 * serves at /embed/[botId]) inside a hardened WebView — guaranteed pixel-for-pixel
 * and feature-for-feature parity with the web widget.
 */
function ChattyEmbedView(props) {
    const { botId, voiceOnly = false, baseUrl = exports.chattyDefaultEmbedBaseUrl, apiBaseUrl, onReady, onMessage, onClose, onRequestNotificationPermission, onMicPermissionNeeded, onLocationPermissionNeeded, topInset, bottomInset, } = props;
    const embedUrl = (0, react_1.useMemo)(() => {
        const params = {
            platform: "react-native",
            safeArea: "true",
            voice: voiceOnly ? "only" : undefined,
            topInset: String(typeof topInset === "number" ? Math.round(topInset) : 0),
            bottomInset: typeof bottomInset === "number" ? String(Math.round(bottomInset)) : undefined,
        };
        return (0, api_1.buildUrl)(baseUrl, `/embed/${encodeURIComponent(botId)}`, params);
    }, [baseUrl, botId, voiceOnly, topInset, bottomInset]);
    const embedOrigin = (0, react_1.useMemo)(() => parseUrlParts(embedUrl)?.origin ?? "", [embedUrl]);
    const resolvedApiBaseUrl = (0, react_1.useMemo)(() => apiBaseUrl ??
        (baseUrl !== exports.chattyDefaultEmbedBaseUrl ? baseUrl : api_1.DEFAULT_BASE_URL), [apiBaseUrl, baseUrl]);
    const webviewRef = (0, react_1.useRef)(null);
    const [pageReady, setPageReady] = (0, react_1.useState)(false);
    const [loadError, setLoadError] = (0, react_1.useState)(false);
    const [isOnline, setIsOnline] = (0, react_1.useState)(true);
    const [reloadKey, setReloadKey] = (0, react_1.useState)(0);
    const [notifGranted, setNotifGranted] = (0, react_1.useState)(!(react_native_1.Platform.OS === "android" && react_native_1.Platform.Version >= 33));
    const [theme, setTheme] = (0, react_1.useState)(null);
    // Only used for the loading/offline/error screens' background so there's no
    // white flash before the page paints — the page itself owns all real theming.
    (0, react_1.useEffect)(() => {
        let cancelled = false;
        new api_1.ChattyClient({ botId, baseUrl: resolvedApiBaseUrl })
            .getTheme()
            .then((t) => {
            if (!cancelled)
                setTheme(t);
        })
            .catch(() => { });
        return () => {
            cancelled = true;
        };
    }, [botId, resolvedApiBaseUrl]);
    const t = designTokens_1.CHATTY_DESIGN_TOKENS[(0, designTokens_1.chattyNormalizeWidgetStyle)(theme?.widget_style)];
    (0, react_1.useEffect)(() => {
        const unsubscribe = netinfo_1.default.addEventListener((state) => {
            setIsOnline(state.isConnected !== false && state.isInternetReachable !== false);
        });
        return unsubscribe;
    }, []);
    const checkNotifPermission = (0, react_1.useCallback)(() => {
        if (!(react_native_1.Platform.OS === "android" && react_native_1.Platform.Version >= 33))
            return;
        react_native_1.PermissionsAndroid.check(react_native_1.PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)
            .then(setNotifGranted)
            .catch(() => { });
    }, []);
    (0, react_1.useEffect)(() => {
        checkNotifPermission();
        const sub = react_native_1.AppState.addEventListener("change", (state) => {
            if (state === "active")
                checkNotifPermission();
        });
        return () => sub.remove();
    }, [checkNotifPermission]);
    const deliver = (0, react_1.useCallback)((data) => {
        const json = JSON.stringify(JSON.stringify(data));
        webviewRefInject(webviewRef, `window.__chattyDeliver && window.__chattyDeliver(${json}); true;`);
    }, []);
    // Reflect the current (never requested by us) permission state into the page
    // whenever it changes, matching web's own postMessage-driven status updates.
    (0, react_1.useEffect)(() => {
        if (pageReady)
            deliver({ type: "chatty-notification-status", granted: notifGranted });
    }, [pageReady, notifGranted, deliver]);
    (0, react_1.useEffect)(() => {
        if (pageReady && (typeof topInset === "number" || typeof bottomInset === "number")) {
            deliver({
                type: "chatty-safe-area",
                top: topInset ?? 0,
                bottom: bottomInset ?? 0,
            });
        }
    }, [pageReady, topInset, bottomInset, deliver]);
    const handleWebViewMessage = (0, react_1.useCallback)((event) => {
        // Fail closed: reject bridge messages whose source URL does not match our embed origin.
        const sourceUrl = event.nativeEvent?.url;
        if (!isTrustedEmbedOrigin(sourceUrl, embedOrigin)) {
            return;
        }
        let msg = null;
        try {
            msg = JSON.parse(event.nativeEvent.data);
        }
        catch {
            return;
        }
        if (!msg || typeof msg !== "object")
            return;
        switch (msg.type) {
            case "chatty:ready":
                setPageReady(true);
                onReady?.();
                break;
            case "chatty:message":
                onMessage?.();
                break;
            case "chatty:close":
                onClose?.();
                break;
            case "chatty-request-notification":
                onRequestNotificationPermission?.(msg.botName);
                break;
            case "chatty-trigger-notification":
                // This SDK doesn't bundle a local-notification dependency (matches
                // ChattyChatView's own scope) — a host app that wants a system
                // notification while backgrounded should watch onMessage instead
                // and post it with its own notifee/expo-notifications setup.
                break;
            case "chatty:mic-requested":
                if (react_native_1.Platform.OS === "android") {
                    react_native_1.PermissionsAndroid.check(react_native_1.PermissionsAndroid.PERMISSIONS.RECORD_AUDIO)
                        .then((granted) => {
                        if (!granted)
                            onMicPermissionNeeded?.();
                    })
                        .catch(() => {
                        onMicPermissionNeeded?.();
                    });
                }
                else {
                    onMicPermissionNeeded?.();
                }
                break;
            case "chatty:location-requested":
                if (react_native_1.Platform.OS === "android") {
                    react_native_1.PermissionsAndroid.check(react_native_1.PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION)
                        .then((fineGranted) => {
                        if (fineGranted)
                            return true;
                        return react_native_1.PermissionsAndroid.check(react_native_1.PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION);
                    })
                        .then((granted) => {
                        if (!granted)
                            onLocationPermissionNeeded?.();
                    })
                        .catch(() => {
                        onLocationPermissionNeeded?.();
                    });
                }
                else {
                    onLocationPermissionNeeded?.();
                }
                break;
        }
    }, [
        embedOrigin,
        onReady,
        onMessage,
        onClose,
        onRequestNotificationPermission,
        onMicPermissionNeeded,
        onLocationPermissionNeeded,
    ]);
    const handleShouldStartLoad = (0, react_1.useCallback)((request) => evaluateEmbedNavigation(request.url, embedOrigin), [embedOrigin]);
    const retry = (0, react_1.useCallback)(() => {
        setLoadError(false);
        setPageReady(false);
        setReloadKey((k) => k + 1);
    }, []);
    if (!isOnline) {
        return react_1.default.createElement(OfflineView, { onRetry: retry, bg: t.containerBg, fg: t.headerText });
    }
    if (loadError) {
        return (react_1.default.createElement(react_native_1.View, { style: [styles.center, { backgroundColor: t.containerBg }] },
            react_1.default.createElement(react_native_1.Text, { style: [styles.offlineTitle, { color: t.headerText }] }, "Couldn't load chat"),
            react_1.default.createElement(react_native_1.TouchableOpacity, { style: styles.retryButton, onPress: retry },
                react_1.default.createElement(react_native_1.Text, { style: styles.retryButtonText }, "Retry"))));
    }
    return (react_1.default.createElement(react_native_1.View, { style: [styles.flex, { backgroundColor: t.containerBg }] },
        react_1.default.createElement(react_native_webview_1.default, { key: reloadKey, ref: webviewRef, source: { uri: embedUrl }, style: styles.flex, onMessage: handleWebViewMessage, onShouldStartLoadWithRequest: handleShouldStartLoad, injectedJavaScriptBeforeContentLoaded: exports.BRIDGE_SHIM_JS, onError: () => setLoadError(true), onHttpError: () => setLoadError(true), allowsBackForwardNavigationGestures: false, setSupportMultipleWindows: false, geolocationEnabled: true, allowFileAccess: false, mediaPlaybackRequiresUserAction: false, allowsInlineMediaPlayback: true, mediaCapturePermissionGrantType: "grantIfSameHostElsePrompt", textZoom: 100, overScrollMode: "never", bounces: false }),
        !pageReady ? (react_1.default.createElement(react_native_1.View, { style: [react_native_1.StyleSheet.absoluteFill, styles.center, { backgroundColor: t.containerBg }] },
            react_1.default.createElement(react_native_1.ActivityIndicator, { color: t.userBubbleBg }))) : null));
}
// react-native-webview's `injectJavaScript` is an imperative ref method, not a
// prop — wrapped here so `deliver` can stay a stable useCallback without
// re-deriving on every ref churn.
function webviewRefInject(ref, js) {
    ref.current?.injectJavaScript(js);
}
const styles = react_native_1.StyleSheet.create({
    flex: { flex: 1 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
    offlineTitle: { fontSize: 17, fontWeight: "700", marginBottom: 6 },
    offlineBody: { fontSize: 14, opacity: 0.7, marginBottom: 16, textAlign: "center" },
    retryButton: { backgroundColor: "#111827", paddingVertical: 10, paddingHorizontal: 20, borderRadius: 10 },
    retryButtonText: { color: "#fff", fontSize: 14, fontWeight: "600" },
});
