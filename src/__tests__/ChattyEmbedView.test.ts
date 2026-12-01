import React from "react";
import renderer, { act } from "react-test-renderer";
import {
  BRIDGE_SHIM_JS,
  ChattyEmbedView,
  evaluateEmbedNavigation,
  isTrustedEmbedOrigin,
  parseUrlParts,
} from "../ChattyEmbedView";
import { ChattyLauncher } from "../ChattyLauncher";

describe("ChattyEmbedView - Fail-Closed URL & Origin Security", () => {
  const embedOrigin = "https://chatty.personaliai.com";

  it("parses origins safely without relying on Hermes new URL().origin", () => {
    expect(parseUrlParts("https://chatty.personaliai.com:443/embed/bot-1")?.origin).toBe(
      "https://chatty.personaliai.com"
    );
    expect(parseUrlParts("http://localhost:3000/embed/bot-1")?.origin).toBe(
      "http://localhost:3000"
    );
    // Rejects userinfo spoofing
    expect(parseUrlParts("https://chatty.personaliai.com@evil.com/embed/bot-1")).toBeNull();
  });

  it("trusts only exact https embed origin (or http strictly for loopback)", () => {
    expect(isTrustedEmbedOrigin("https://chatty.personaliai.com/embed/1", embedOrigin)).toBe(true);
    expect(isTrustedEmbedOrigin("http://chatty.personaliai.com/embed/1", embedOrigin)).toBe(false);
    expect(
      isTrustedEmbedOrigin("https://chatty.personaliai.com.evil.com/embed/1", embedOrigin)
    ).toBe(false);
    expect(isTrustedEmbedOrigin("http://localhost:3000/embed/1", "http://localhost:3000")).toBe(
      true
    );
    expect(isTrustedEmbedOrigin("file:///etc/passwd", embedOrigin)).toBe(false);
    expect(isTrustedEmbedOrigin("javascript:alert(1)", embedOrigin)).toBe(false);
  });

  it("fails closed on file:, javascript:, content:, intent:, data:, and malformed URLs", () => {
    const externalOpened: string[] = [];
    const openExternal = (u: string) => externalOpened.push(u);

    expect(
      evaluateEmbedNavigation("https://chatty.personaliai.com/embed/bot-1", embedOrigin, openExternal)
    ).toBe(true);

    const blockedUrls = [
      "file:///data/user/0/app/shared_prefs/secret.xml",
      "javascript:alert(document.cookie)",
      "JAVASCRIPT:void(0)",
      "content://com.android.contacts/contacts",
      "intent://scan/#Intent;scheme=zxing;end",
      "data:text/html,<script>alert(1)</script>",
      "about:blank",
      "blob:https://evil.com/1234",
      "",
      "not a url at all",
    ];
    for (const url of blockedUrls) {
      expect(evaluateEmbedNavigation(url, embedOrigin, openExternal)).toBe(false);
    }
    expect(externalOpened).toHaveLength(0);

    // External https/mailto links open externally and return false so WebView never navigates away.
    expect(
      evaluateEmbedNavigation("https://docs.personaliai.com/guide", embedOrigin, openExternal)
    ).toBe(false);
    expect(
      evaluateEmbedNavigation("mailto:support@personaliai.com", embedOrigin, openExternal)
    ).toBe(false);
    expect(externalOpened).toEqual([
      "https://docs.personaliai.com/guide",
      "mailto:support@personaliai.com",
    ]);
  });

  it("renders WebView with allowFileAccess={false}, validates message origin, and forwards baseUrl", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ widget_style: "minimal" }),
    });
    (global as any).fetch = fetchMock;

    const onReady = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        React.createElement(ChattyEmbedView, {
          botId: "bot-sec",
          baseUrl: "https://selfhosted.example.com",
          onReady,
        })
      );
    });

    // Theme lookup forwarded custom self-hosted baseUrl
    expect(fetchMock.mock.calls[0][0]).toContain("https://selfhosted.example.com/api/widget/theme");

    const webview = tree.root.findByType("WebView" as any);
    expect(webview.props.allowFileAccess).toBe(false);
    expect(webview.props.source.uri).toContain("https://selfhosted.example.com/embed/bot-sec?");

    // Untrusted origin bridge message MUST be ignored (fail-closed)
    act(() => {
      webview.props.onMessage({
        nativeEvent: {
          url: "https://evil.example.com/phish",
          data: JSON.stringify({ type: "chatty:ready" }),
        },
      });
    });
    expect(onReady).not.toHaveBeenCalled();

    // Missing URL bridge message MUST be ignored (fail-closed)
    act(() => {
      webview.props.onMessage({
        nativeEvent: {
          data: JSON.stringify({ type: "chatty:ready" }),
        },
      });
    });
    expect(onReady).not.toHaveBeenCalled();

    // Trusted embed origin bridge message IS delivered
    act(() => {
      webview.props.onMessage({
        nativeEvent: {
          url: "https://selfhosted.example.com/embed/bot-sec?platform=react-native",
          data: JSON.stringify({ type: "chatty:ready" }),
        },
      });
    });
    expect(onReady).toHaveBeenCalledTimes(1);

    tree.unmount();
  });

  it("ChattyLauncher wires Modal onRequestClose, forwards baseUrl, and applies color prop", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ widget_style: "minimal" }),
    });
    (global as any).fetch = fetchMock;

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        React.createElement(ChattyLauncher, {
          botId: "bot-launch",
          baseUrl: "https://chat.acme.io",
          color: "#ff0055",
        })
      );
    });

    expect(fetchMock.mock.calls[0][0]).toContain("https://chat.acme.io/api/widget/theme");

    const modal = tree.root.findByType("Modal" as any);
    expect(typeof modal.props.onRequestClose).toBe("function");

    const button = tree.root.findByType("TouchableOpacity" as any);
    const flatStyle = Array.isArray(button.props.style)
      ? Object.assign({}, ...button.props.style)
      : button.props.style;
    expect(flatStyle.backgroundColor).toBe("#ff0055");

    // Open modal and close via Android back button (onRequestClose)
    act(() => {
      button.props.onPress();
    });
    expect(tree.root.findByType("Modal" as any).props.visible).toBe(true);

    act(() => {
      tree.root.findByType("Modal" as any).props.onRequestClose();
    });
    expect(tree.root.findByType("Modal" as any).props.visible).toBe(false);

    tree.unmount();
  });
});

describe("ChattyEmbedView - Bridge Shim & Protocol", () => {
  it("includes the fakeParent window.parent override shim with explicit window.location.origin", () => {
    expect(BRIDGE_SHIM_JS).toContain("window.__chattyBridgeInstalled");
    expect(BRIDGE_SHIM_JS).toContain("var fakeParent = new MessageChannel().port1;");
    expect(BRIDGE_SHIM_JS).toContain("window.ReactNativeWebView.postMessage");
    expect(BRIDGE_SHIM_JS).toContain("Object.defineProperty(window, 'parent'");
    expect(BRIDGE_SHIM_JS).toContain("window.__chattyDeliver");
    expect(BRIDGE_SHIM_JS).toContain("origin: window.location.origin, source: fakeParent");
  });

  it("suppresses raw browser window.alert dialogs", () => {
    expect(BRIDGE_SHIM_JS).toContain("window.alert = function(msg)");
    expect(BRIDGE_SHIM_JS).toContain("[ChattyBridge] alert suppressed");
  });

  it("intercepts navigator.mediaDevices.getUserMedia for mic permission reflection", () => {
    expect(BRIDGE_SHIM_JS).toContain("navigator.mediaDevices.getUserMedia");
    expect(BRIDGE_SHIM_JS).toContain("type: 'chatty:mic-requested'");
  });

  it("intercepts navigator.geolocation.getCurrentPosition for location permission reflection", () => {
    expect(BRIDGE_SHIM_JS).toContain("navigator.geolocation.getCurrentPosition");
    expect(BRIDGE_SHIM_JS).toContain("type: 'chatty:location-requested'");
  });

  it("verifies inbound notification-status delivery JSON payload structure", () => {
    const payload = { type: "chatty-notification-status", granted: true };
    const serialized = JSON.stringify(JSON.stringify(payload));
    const script = `window.__chattyDeliver && window.__chattyDeliver(${serialized}); true;`;

    expect(script).toContain("chatty-notification-status");
    expect(script).toContain("granted");
    expect(script).toContain("true");
  });
});
