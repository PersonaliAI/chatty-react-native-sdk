import {
  ChattyStorage,
  clearVisitorToken,
  generateSecureId,
  getOrCreateSessionId,
  getVisitorToken,
  newSession,
  resetChattyStorage,
  setChattyStorage,
  setSessionId,
  setVisitorToken,
} from "../session";

function createMemoryStorage(): ChattyStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

afterEach(() => {
  resetChattyStorage();
});

describe("CSPRNG session IDs & pluggable ChattyStorage", () => {
  it("creates and persists a 128-bit hex id prefixed with v- using crypto.getRandomValues", async () => {
    const getRandomValuesSpy = jest.spyOn(globalThis.crypto, "getRandomValues");
    const id = await getOrCreateSessionId("bot-1");

    expect(id).toMatch(/^v-[0-9a-f]{32}$/);
    expect(getRandomValuesSpy).toHaveBeenCalled();
    getRandomValuesSpy.mockRestore();
  });

  it("falls back cleanly to high-entropy hex IDs when globalThis.crypto is unavailable", () => {
    const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, "crypto");
    Object.defineProperty(globalThis, "crypto", { value: undefined, configurable: true });

    try {
      const a = generateSecureId(16);
      const b = generateSecureId(16);
      expect(a).toMatch(/^[0-9a-f]{32}$/);
      expect(b).toMatch(/^[0-9a-f]{32}$/);
      expect(a).not.toBe(b);
    } finally {
      if (originalCrypto) {
        Object.defineProperty(globalThis, "crypto", originalCrypto);
      }
    }
  });

  it("returns the same id on repeated calls", async () => {
    const first = await getOrCreateSessionId("bot-2");
    const second = await getOrCreateSessionId("bot-2");
    expect(first).toBe(second);
  });

  it("gives independent ids for different botId or hostKey", async () => {
    const botA = await getOrCreateSessionId("bot-a");
    const botB = await getOrCreateSessionId("bot-b");
    const hostKeyed = await getOrCreateSessionId("bot-a", "widget");

    expect(botA).not.toBe(botB);
    expect(botA).not.toBe(hostKeyed);
  });

  it("supports pluggable ChattyStorage and visitor token persistence", async () => {
    const mem = createMemoryStorage();
    setChattyStorage(mem);

    await setSessionId("bot-mem", "ci-explicit-1", "custom");
    expect(await getOrCreateSessionId("bot-mem", "custom")).toBe("ci-explicit-1");
    expect(mem.map.get("chatty_sid_bot-mem_custom")).toBe("ci-explicit-1");

    expect(await getVisitorToken("bot-mem", "custom")).toBeNull();
    await setVisitorToken("bot-mem", "vtok-xyz", "custom");
    expect(await getVisitorToken("bot-mem", "custom")).toBe("vtok-xyz");

    await clearVisitorToken("bot-mem", "custom");
    expect(await getVisitorToken("bot-mem", "custom")).toBeNull();
  });
});

describe("newSession", () => {
  it("overwrites the previously stored id", async () => {
    const original = await getOrCreateSessionId("bot-3");
    const fresh = await newSession("bot-3");

    expect(fresh).not.toBe(original);
    expect(fresh).toMatch(/^v-[0-9a-f]{32}$/);
    expect(await getOrCreateSessionId("bot-3")).toBe(fresh);
  });

  it("scopes independently by hostKey", async () => {
    const appId = await newSession("bot-4", "app");
    const widgetId = await newSession("bot-4", "widget");
    expect(appId).not.toBe(widgetId);
  });
});
