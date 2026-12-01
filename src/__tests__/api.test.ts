import {
  buildUrl,
  ChattyClient,
  ChattyDomainNotAllowedError,
  ChattyRateLimitError,
  ChattyStreamError,
  DEFAULT_BASE_URL,
} from "../api";

function mockFetchOnce(
  status: number,
  body: unknown,
  opts: { streamLines?: string[]; textBody?: string } = {}
) {
  const mock = jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: opts.textBody !== undefined ? async () => opts.textBody! : undefined,
    body: opts.streamLines
      ? {
          getReader: () => {
            const lines = opts.streamLines!.map((l) => l + "\n");
            let i = 0;
            return {
              read: async () => {
                if (i >= lines.length) return { done: true, value: undefined };
                const value = new TextEncoder().encode(lines[i]);
                i++;
                return { done: false, value };
              },
              cancel: async () => {},
            };
          },
        }
      : undefined,
  });
  (global as any).fetch = mock;
  return mock;
}

describe("buildUrl (Hermes-safe)", () => {
  it("preserves custom path prefixes on baseUrl and encodes query params", () => {
    const url = buildUrl("https://corp.example.com/chatty-proxy/", "/api/widget/theme", {
      bot_id: "bot+1/2",
      after: "2026-01-01T00:00:00+05:30",
      ignored: undefined,
    });
    expect(url).toBe(
      "https://corp.example.com/chatty-proxy/api/widget/theme?bot_id=bot%2B1%2F2&after=2026-01-01T00%3A00%3A00%2B05%3A30"
    );
  });
});

describe("ChattyClient.getTheme", () => {
  it("requests /api/widget/theme with bot_id and parses the JSON response", async () => {
    const fetchMock = mockFetchOnce(200, { name: "Acme", welcome_message: "hi" });
    const client = new ChattyClient({ botId: "bot-42" });

    const theme = await client.getTheme();

    expect(theme.name).toBe("Acme");
    const calledUrl = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toContain(`${DEFAULT_BASE_URL}/api/widget/theme`);
    expect(calledUrl).toContain("bot_id=bot-42");
  });

  it("maps 429 and 403 consistently in getTheme()", async () => {
    mockFetchOnce(429, {});
    const client = new ChattyClient({ botId: "bot-42" });
    await expect(client.getTheme()).rejects.toBeInstanceOf(ChattyRateLimitError);

    mockFetchOnce(403, {});
    await expect(client.getTheme()).rejects.toBeInstanceOf(ChattyDomainNotAllowedError);
  });

  it("throws a generic error on non-ok status", async () => {
    mockFetchOnce(500, {});
    const client = new ChattyClient({ botId: "bot-42" });
    await expect(client.getTheme()).rejects.toThrow("getTheme failed: 500");
  });
});

describe("ChattyClient.sendMessage", () => {
  it("posts bot_id/session_id/text/timezone/host in the JSON body", async () => {
    const fetchMock = mockFetchOnce(200, { reply: "hello back", session_id: "s1" });
    const client = new ChattyClient({ botId: "bot-42", host: "example.com" });

    const res = await client.sendMessage("s1", "hi there", "Asia/Colombo");

    expect(res.reply).toBe("hello back");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("/api/widget/chat");
    const sentBody = JSON.parse((init as RequestInit).body as string);
    expect(sentBody).toEqual({
      bot_id: "bot-42",
      session_id: "s1",
      text: "hi there",
      visitor_timezone: "Asia/Colombo",
      host: "example.com",
    });
  });

  it("sends host as undefined when not configured", async () => {
    const fetchMock = mockFetchOnce(200, { reply: "ok", session_id: "s1" });
    const client = new ChattyClient({ botId: "bot-42" });

    await client.sendMessage("s1", "hi");

    const [, init] = fetchMock.mock.calls[0];
    const sentBody = JSON.parse((init as RequestInit).body as string);
    expect(sentBody.host).toBeUndefined();
  });

  it("throws ChattyRateLimitError on 429", async () => {
    mockFetchOnce(429, {});
    const client = new ChattyClient({ botId: "bot-42" });
    await expect(client.sendMessage("s1", "hi")).rejects.toBeInstanceOf(ChattyRateLimitError);
  });

  it("throws ChattyDomainNotAllowedError on 403", async () => {
    mockFetchOnce(403, {});
    const client = new ChattyClient({ botId: "bot-42" });
    await expect(client.sendMessage("s1", "hi")).rejects.toBeInstanceOf(ChattyDomainNotAllowedError);
  });

  it("defaults visitor_timezone to UTC when not provided", async () => {
    const fetchMock = mockFetchOnce(200, { reply: "ok", session_id: "s1" });
    const client = new ChattyClient({ botId: "bot-42" });

    await client.sendMessage("s1", "hi");

    const [, init] = fetchMock.mock.calls[0];
    const sentBody = JSON.parse((init as RequestInit).body as string);
    expect(sentBody.visitor_timezone).toBe("UTC");
  });
});

describe("ChattyClient.poll", () => {
  it("builds the URL with bot_id, session_id, and after params", async () => {
    const fetchMock = mockFetchOnce(200, { messages: [], ai_paused: false });
    const client = new ChattyClient({ botId: "bot-42" });

    await client.poll("s1", "2026-01-01T00:00:00Z");

    const calledUrl = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toContain("bot_id=bot-42");
    expect(calledUrl).toContain("session_id=s1");
    expect(calledUrl).toContain("after=2026-01-01T00%3A00%3A00Z");
  });

  it("maps 429 and 403 consistently in poll()", async () => {
    mockFetchOnce(429, {});
    const client = new ChattyClient({ botId: "bot-42" });
    await expect(client.poll("s1", "2026-01-01T00:00:00Z")).rejects.toBeInstanceOf(
      ChattyRateLimitError
    );

    mockFetchOnce(403, {});
    await expect(client.poll("s1", "2026-01-01T00:00:00Z")).rejects.toBeInstanceOf(
      ChattyDomainNotAllowedError
    );
  });
});

describe("ChattyClient.sendMessageStream - Backend SSE Wire Format & Hermes Fallbacks", () => {
  it("parses real backend type:token and type:done SSE events", async () => {
    mockFetchOnce(200, undefined, {
      streamLines: [
        'data: {"type":"token","text":"Hel"}',
        'data: {"type":"token","text":"lo"}',
        'data: {"type":"done","reply":"Hello!"}',
        'data: {"type":"token","text":"ignored"}',
      ],
    });
    const client = new ChattyClient({ botId: "bot-42" });
    const tokens: string[] = [];
    let doneReply = "";

    const result = await client.sendMessageStream("s1", "hi", (t) => tokens.push(t), "UTC", {
      onDone: (r) => {
        doneReply = r;
      },
    });

    expect(tokens).toEqual(["Hel", "lo"]);
    expect(doneReply).toBe("Hello!");
    expect(result).toEqual({ reply: "Hello!", aiPaused: false });
  });

  it("handles type:paused and type:error events", async () => {
    mockFetchOnce(200, undefined, {
      streamLines: ['data: {"type":"paused"}'],
    });
    const client = new ChattyClient({ botId: "bot-42" });
    let paused = false;

    const res = await client.sendMessageStream("s1", "hi", () => {}, "UTC", {
      onPaused: () => {
        paused = true;
      },
    });
    expect(paused).toBe(true);
    expect(res.aiPaused).toBe(true);

    mockFetchOnce(200, undefined, {
      streamLines: ['data: {"type":"error","detail":"Upstream model failed"}'],
    });
    await expect(client.sendMessageStream("s1", "hi", () => {})).rejects.toEqual(
      expect.objectContaining({
        name: "ChattyStreamError",
        detail: "Upstream model failed",
      })
    );
    mockFetchOnce(200, undefined, {
      streamLines: ['data: {"type":"error","detail":"Boom"}'],
    });
    await expect(client.sendMessageStream("s1", "hi", () => {})).rejects.toBeInstanceOf(
      ChattyStreamError
    );
  });

  it("handles type:delta tokens and flushes a trailing type:paused event after type:done", async () => {
    // Emit raw chunks where the final paused frame has NO trailing newline to test EOF buffer flush.
    const rawChunks = [
      'data: {"type":"delta","text":"Hand"}\n',
      'data: {"type":"delta","text":"off"}\n',
      'data: {"type":"done","reply":"Handoff"}\n',
      'data: {"type":"paused"}',
    ];
    let idx = 0;
    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      body: {
        getReader: () => ({
          read: async () => {
            if (idx >= rawChunks.length) return { done: true, value: undefined };
            const value = new TextEncoder().encode(rawChunks[idx++]);
            return { done: false, value };
          },
          cancel: async () => {},
        }),
      },
    });

    const client = new ChattyClient({ botId: "bot-42" });
    const tokens: string[] = [];
    let pausedFired = false;
    let doneReply = "";

    const result = await client.sendMessageStream("s1", "agent please", (t) => tokens.push(t), "UTC", {
      onDone: (r) => {
        doneReply = r;
      },
      onPaused: () => {
        pausedFired = true;
      },
    });

    expect(tokens).toEqual(["Hand", "off"]);
    expect(doneReply).toBe("Handoff");
    expect(pausedFired).toBe(true);
    expect(result).toEqual({ reply: "Handoff", aiPaused: true });
  });

  it("keeps backward-compatible fallback for legacy {token}/{done} frames", async () => {
    mockFetchOnce(200, undefined, {
      streamLines: [
        "data: not json",
        'data: {"token":"Hel"}',
        'data: {"token":"lo"}',
        'data: {"done":true}',
        'data: {"token":"never seen"}',
      ],
    });
    const client = new ChattyClient({ botId: "bot-42" });
    const tokens: string[] = [];

    const result = await client.sendMessageStream("s1", "hi", (t) => tokens.push(t));

    expect(tokens).toEqual(["Hel", "lo"]);
    expect(result.reply).toBe("Hello");
  });

  it("gracefully parses buffered SSE text when res.body.getReader is absent (Hermes fetch)", async () => {
    mockFetchOnce(200, undefined, {
      textBody:
        'data: {"type":"token","text":"Hermes "}\n\n' +
        'data: {"type":"token","text":"works"}\n\n' +
        'data: {"type":"done","reply":"Hermes works"}\n\n',
    });
    const client = new ChattyClient({ botId: "bot-42" });
    const tokens: string[] = [];

    const result = await client.sendMessageStream("s1", "hi", (t) => tokens.push(t));

    expect(tokens).toEqual(["Hermes ", "works"]);
    expect(result.reply).toBe("Hermes works");
  });

  it("streams progressively via XMLHttpRequest.onprogress in React Native runtimes", async () => {
    const origNavigator = (global as any).navigator;
    const origXhr = (global as any).XMLHttpRequest;

    const sentHeaders: Record<string, string> = {};
    class FakeXhr {
      readyState = 0;
      status = 200;
      responseText = "";
      timeout = 0;
      onprogress: (() => void) | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      open() {}
      setRequestHeader(k: string, v: string) {
        sentHeaders[k] = v;
      }
      abort() {}
      send() {
        this.responseText += 'data: {"type":"token","text":"Pro"}\n';
        this.onprogress?.();
        this.responseText += 'data: {"type":"token","text":"gressive"}\n';
        this.onprogress?.();
        this.responseText += 'data: {"type":"done","reply":"Progressive"}\n';
        this.onload?.();
      }
    }

    Object.defineProperty(global, "navigator", {
      value: { product: "ReactNative" },
      configurable: true,
    });
    (global as any).XMLHttpRequest = FakeXhr;

    try {
      const client = new ChattyClient({ botId: "bot-rn", visitorToken: "vtok-rn" });
      const tokens: string[] = [];
      const res = await client.sendMessageStream("s1", "hi", (t) => tokens.push(t));

      expect(sentHeaders["X-Chatty-Visitor"]).toBe("vtok-rn");
      expect(tokens).toEqual(["Pro", "gressive"]);
      expect(res.reply).toBe("Progressive");
    } finally {
      Object.defineProperty(global, "navigator", {
        value: origNavigator,
        configurable: true,
      });
      (global as any).XMLHttpRequest = origXhr;
    }
  });

  it("throws ChattyRateLimitError on 429 before reading the body", async () => {
    mockFetchOnce(429, undefined);
    const client = new ChattyClient({ botId: "bot-42" });
    await expect(client.sendMessageStream("s1", "hi", () => {})).rejects.toBeInstanceOf(
      ChattyRateLimitError
    );
  });
});

describe("ChattyClient - Credentialed Identity & Enterprise Endpoints", () => {
  it("identify() sets X-Chatty-Visitor on subsequent requests and logout() clears it", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    (global as any).fetch = jest.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      if (url.endsWith("/api/widget/identity")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            visitor_token: "vtok-abc-123",
            session_id: "ci-session-99",
            expires_at: "2026-12-31T00:00:00Z",
          }),
        };
      }
      if (url.endsWith("/api/widget/identity/logout")) {
        return { ok: true, status: 200, json: async () => ({ ok: true }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ reply: "Verified hello", session_id: "ci-session-99" }),
      };
    });

    const client = new ChattyClient({ botId: "bot-id-1" });
    const identity = await client.identify("signed-jwt-token");

    expect(identity.visitor_token).toBe("vtok-abc-123");
    expect(identity.session_id).toBe("ci-session-99");
    expect(client.getVisitorToken()).toBe("vtok-abc-123");

    await client.sendMessage(identity.session_id, "Hi");
    expect((calls[1].init?.headers as Record<string, string>)["X-Chatty-Visitor"]).toBe(
      "vtok-abc-123"
    );

    await client.logout();
    expect(calls[2].url).toContain("/api/widget/identity/logout");
    expect((calls[2].init?.headers as Record<string, string>)["X-Chatty-Visitor"]).toBe(
      "vtok-abc-123"
    );
    expect(client.getVisitorToken()).toBeUndefined();
  });

  it("supports createVoiceToken (with roomNonce/voiceLanguage), resetVoiceSession, getVoiceConfig, push, feedback, csat", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    (global as any).fetch = jest.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      if (url.includes("/api/widget/voice/token")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            serverUrl: "wss://lk.example.com",
            participantToken: "lk-jwt",
            roomName: "chatty-bot-ci1-nonce7",
            participantName: "Bob",
          }),
        };
      }
      if (url.includes("/api/widget/voice/config")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            enabled: true,
            mode: "pipeline",
            welcome_message: "Hello",
            expression_enabled: true,
            visualizer: "wave",
            agent_name: "chatty-voice-agent",
            stt_language: "en-US",
            max_duration_minutes: 15,
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true, registered: true, success: true, reset: true, session_id: "ci-1" }) };
    });

    const client = new ChattyClient({ botId: "bot-voice", visitorToken: "tok-v" });

    const vt = await client.createVoiceToken({
      sessionId: "ci-1",
      participantName: "Bob",
      visitorTimezone: "America/New_York",
      roomNonce: "nonce7",
      voiceLanguage: "fr-FR",
    });
    expect(vt.roomName).toBe("chatty-bot-ci1-nonce7");
    expect(JSON.parse(calls[0].init?.body as string)).toEqual({
      bot_id: "bot-voice",
      session_id: "ci-1",
      participant_name: "Bob",
      visitor_timezone: "America/New_York",
      room_nonce: "nonce7",
      voice_language: "fr-FR",
    });

    const cfg = await client.getVoiceConfig();
    expect(cfg.enabled).toBe(true);
    expect(calls[1].url).toContain("/api/widget/voice/config?bot_id=bot-voice");

    const reset = await client.resetVoiceSession("ci-1");
    expect(reset.reset).toBe(true);
    expect(calls[2].url).toContain("/api/widget/voice/reset");

    const push = await client.registerPushToken({ sessionId: "ci-1", subscriptionId: "sub-99" });
    expect(push.registered).toBe(true);
    expect(JSON.parse(calls[3].init?.body as string)).toMatchObject({
      bot_id: "bot-voice",
      session_id: "ci-1",
      subscription_id: "sub-99",
      platform: "react_native",
      channel: "push",
    });

    await client.submitFeedback("ci-1", "up");
    expect(calls[4].url).toContain("/api/widget/feedback");

    await client.submitCsat("ci-1", 5, "Awesome");
    expect(JSON.parse(calls[5].init?.body as string)).toEqual({
      bot_id: "bot-voice",
      session_id: "ci-1",
      rating: 5,
      comment: "Awesome",
    });
  });
});
