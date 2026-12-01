import React from "react";
import renderer, { act } from "react-test-renderer";
import { ChattyChatView, ChattyChatViewHandle } from "../ChattyChatView";
import { ChattyStorage } from "../session";

function createSpyStorage() {
  const map = new Map<string, string>();
  const setItem = jest.fn(async (k: string, v: string) => {
    map.set(k, v);
  });
  const storage: ChattyStorage = {
    getItem: jest.fn(async (k: string) => map.get(k) ?? null),
    setItem,
    removeItem: jest.fn(async (k: string) => {
      map.delete(k);
    }),
  };
  return { storage, map, setItem };
}

describe("ChattyChatView & useChattyChat - Storage, Streaming, Ref & Theme Overrides", () => {
  it("uses hostKey for message storage, avoids per-token persistence, exposes ref.sendImage, and fires onMessage once after stream finishes", async () => {
    const { storage, map, setItem } = createSpyStorage();
    const onMessage = jest.fn();

    (global as any).fetch = jest.fn().mockImplementation(async (url: string) => {
      if (url.includes("/api/widget/theme")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            name: "Enterprise Bot",
            color_scheme: {
              sendBtn: { bg: "#123456", text: "#ffffff" },
              inputBar: { bg: "#f0f0f0", text: "#222222", icon: "#666666" },
            },
          }),
        };
      }
      if (url.includes("/api/widget/chat/stream")) {
        const lines = [
          'data: {"type":"token","text":"Part 1 "}\n',
          'data: {"type":"token","text":"Part 2 "}\n',
          'data: {"type":"token","text":"Part 3"}\n',
          'data: {"type":"done","reply":"Part 1 Part 2 Part 3"}\n',
        ];
        let idx = 0;
        return {
          ok: true,
          status: 200,
          body: {
            getReader: () => ({
              read: async () => {
                if (idx >= lines.length) return { done: true, value: undefined };
                const value = new TextEncoder().encode(lines[idx++]);
                return { done: false, value };
              },
              cancel: async () => {},
            }),
          },
        };
      }
      if (url.includes("/api/widget/chat/media")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            reply: "Nice image!",
            session_id: "s1",
            file_url: "https://cdn.example.com/img.jpg",
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ messages: [], ai_paused: false }) };
    });

    const ref = React.createRef<ChattyChatViewHandle>();
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        React.createElement(ChattyChatView, {
          ref,
          botId: "bot-chat",
          host: "ignored-advisory-host.com",
          hostKey: "mobile-main",
          pollIntervalMs: 600000,
          storage,
          onMessage,
        })
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    // Verify sendImage and identify are exposed on ref
    expect(ref.current).not.toBeNull();
    expect(typeof ref.current?.sendImage).toBe("function");
    expect(typeof ref.current?.identify).toBe("function");
    expect(typeof ref.current?.logout).toBe("function");

    // Clear initial setup setItem counts so we only measure stream persistence calls
    setItem.mockClear();

    await act(async () => {
      await ref.current!.sendText("Tell me a story");
    });

    // Messages must be persisted under hostKey ("mobile-main"), NOT host ("ignored-advisory-host.com")!
    expect(map.has("chatty_msgs_bot-chat_mobile-main")).toBe(true);
    expect(map.has("chatty_msgs_bot-chat_ignored-advisory-host.com")).toBe(false);

    // Persisted once before stream (user msg) + once after stream finishes (not per token!).
    const msgPersistCalls = setItem.mock.calls.filter(
      ([k]) => k === "chatty_msgs_bot-chat_mobile-main"
    );
    expect(msgPersistCalls.length).toBe(2);

    // onMessage fired ONCE with the completed reply, never mid-stream.
    expect(onMessage).toHaveBeenCalledTimes(1);
    expect(onMessage.mock.calls[0][0].text).toBe("Part 1 Part 2 Part 3");

    // Verify color_scheme.inputBar text color was applied to TextInput
    const input = tree.root.findByType("TextInput" as any);
    const inputStyle = Array.isArray(input.props.style)
      ? Object.assign({}, ...input.props.style)
      : input.props.style;
    expect(inputStyle.color).toBe("#222222");

    // Verify sendImage works via ref
    await act(async () => {
      await ref.current!.sendImage(
        { uri: "file:///tmp/photo.jpg", name: "photo.jpg", type: "image/jpeg" },
        "Look at this"
      );
    });
    expect(onMessage).toHaveBeenCalledTimes(2);
    expect(onMessage.mock.calls[1][0].text).toBe("Nice image!");

    tree.unmount();
  });

  it("bootstraps anonymous ensureIdentity() on init, clearChat(), and logout() so polling sends X-Chatty-Visitor", async () => {
    jest.useFakeTimers();
    try {
      const { storage, map } = createSpyStorage();
      let identitySeq = 0;
      const calls: Array<{ url: string; headers?: Record<string, string>; body?: Record<string, unknown> }> = [];

      (global as any).fetch = jest.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        const headers = (init?.headers ?? {}) as Record<string, string>;
        const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
        calls.push({ url, headers, body });

        if (url.includes("/api/widget/theme")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ name: "Support Bot", welcome_message: "Hello!" }),
          };
        }
        if (url.endsWith("/api/widget/identity")) {
          identitySeq += 1;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              visitor_token: `vtok-anon-${identitySeq}`,
              session_id: `ci-anon-${identitySeq}`,
              expires_at: "2027-01-01T00:00:00Z",
            }),
          };
        }
        if (url.endsWith("/api/widget/identity/logout")) {
          return { ok: true, status: 200, json: async () => ({ ok: true }) };
        }
        if (url.includes("/api/widget/poll")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              messages: [
                {
                  content: "Hi from live agent",
                  created_at: "2026-12-01T12:00:00Z",
                  sender: "human",
                },
              ],
              ai_paused: true,
            }),
          };
        }
        return { ok: true, status: 200, json: async () => ({}) };
      });

      const ref = React.createRef<ChattyChatViewHandle>();
      let tree!: renderer.ReactTestRenderer;

      await act(async () => {
        tree = renderer.create(
          React.createElement(ChattyChatView, {
            ref,
            botId: "bot-anon",
            hostKey: "anon-app",
            pollIntervalMs: 1000,
            storage,
          })
        );
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });

      // 1. Init bootstrapped an anonymous ci- session + visitor token
      expect(map.get("chatty_sid_bot-anon_anon-app")).toBe("ci-anon-1");
      expect(map.get("chatty_vtok_bot-anon_anon-app")).toBe("vtok-anon-1");

      // Advance interval timer so live-agent poll fires and verify it sends X-Chatty-Visitor + ci-anon-1
      await act(async () => {
        jest.advanceTimersByTime(1100);
        await Promise.resolve();
        await Promise.resolve();
      });
      const pollCall = calls.find((c) => c.url.includes("/api/widget/poll"));
      expect(pollCall).toBeDefined();
      expect(pollCall!.url).toContain("session_id=ci-anon-1");
      expect(pollCall!.headers?.["X-Chatty-Visitor"]).toBe("vtok-anon-1");

      // 2. clearChat() rotates to a new conversation using ensureIdentity({ newConversation: true })
      await act(async () => {
        await ref.current!.clearChat();
      });
      const clearIdentityCall = calls.filter((c) => c.url.endsWith("/api/widget/identity"))[1];
      expect(clearIdentityCall.body).toEqual({ bot_id: "bot-anon", new_conversation: true });
      expect(map.get("chatty_sid_bot-anon_anon-app")).toBe("ci-anon-2");
      expect(map.get("chatty_vtok_bot-anon_anon-app")).toBe("vtok-anon-2");

      // 3. logout() revokes old token then immediately re-bootstraps a fresh anonymous ci- session
      await act(async () => {
        await ref.current!.logout();
      });
      const logoutCall = calls.find((c) => c.url.endsWith("/api/widget/identity/logout"));
      expect(logoutCall).toBeDefined();
      expect(logoutCall!.headers?.["X-Chatty-Visitor"]).toBe("vtok-anon-2");

      const postLogoutIdentity = calls.filter((c) => c.url.endsWith("/api/widget/identity"))[2];
      expect(postLogoutIdentity.body).toEqual({ bot_id: "bot-anon" });
      expect(postLogoutIdentity.headers?.["X-Chatty-Visitor"]).toBeUndefined();
      expect(map.get("chatty_sid_bot-anon_anon-app")).toBe("ci-anon-3");
      expect(map.get("chatty_vtok_bot-anon_anon-app")).toBe("vtok-anon-3");

      tree.unmount();
    } finally {
      jest.useRealTimers();
    }
  });
});
