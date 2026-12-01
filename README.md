<div align="center">

# Chatty React Native SDK

**Official React Native SDK for [Chatty](https://github.com/PersonaliAI/chatty) AI chatbots — 1:1 Web Widget Parity (`ChattyEmbedView`) & Native React Native UI (`ChattyChatView`).**

Drop a fully functional, on-brand support chat or LiveKit voice agent into any React Native or Expo app in minutes. Choose **Script Method** (`ChattyEmbedView`, `ChattyVoiceView`, `ChattyLauncher`) for guaranteed pixel-for-pixel parity with the web widget, or **Native Components** (`ChattyChatView`, `useChattyChat`, `ChattyMarkdown`) for a pure React Native UI talking directly to `/api/widget/*`.

[![CI](https://github.com/PersonaliAI/chatty-react-native-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/PersonaliAI/chatty-react-native-sdk/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@personaliai/react-native.svg)](https://www.npmjs.com/package/@personaliai/react-native)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Expo compatible](https://img.shields.io/badge/Expo-compatible-000020.svg?logo=expo&logoColor=white)](#requirements)

[Install](#install) · [Quick start](#quick-start) · [LiveKit voice](#livekit-voice) · [Design gallery](#design-gallery) · [API reference](#api-reference) · [Example app](#example-app)

</div>

---

## Why this SDK

| | |
|---|---|
| **Two integration paths** | Use **`ChattyEmbedView` / `ChattyVoiceView` / `ChattyLauncher`** (hardened `react-native-webview` with fail-closed navigation, `allowFileAccess={false}`, origin validation, and offline retry) for 1:1 web widget parity, OR **`ChattyChatView` / `useChattyChat`** for pure native React Native components. |
| **Hermes-ready SSE streaming** | `ChattyClient.sendMessageStream` speaks the backend SSE wire format (`type: "token" | "done" | "paused" | "error"`) with automatic `ReadableStream` / `XMLHttpRequest.onprogress` / buffered fallback and 120s `AbortController` timeouts. |
| **Credentialed identity & push** | First-class support for `POST /api/widget/identity` (`X-Chatty-Visitor`), `identify()`, `logout()`, `registerPushToken()`, `submitFeedback()`, and `submitCsat()`. |
| **Matches your dashboard automatically** | Fetches the bot's theme, per-section `color_scheme` overrides (`header`, `botBubble`, `userBubble`, `inputBar`, `sendBtn`, `launcher`), corner radii, and conversation starters automatically. |
| **Works with bare RN and Expo** | Ships dual CommonJS + ESM builds with TypeScript declarations and zero native binary dependencies beyond the declared peer dependencies. |

## Install

```bash
npm install @personaliai/react-native \
  @react-native-async-storage/async-storage \
  react-native-webview \
  @react-native-community/netinfo
```

Peer dependencies:
- `react` >= 18
- `react-native` >= 0.72
- `@react-native-async-storage/async-storage` >= 1.19
- `react-native-webview` >= 13.0.0
- `@react-native-community/netinfo` >= 11.0.0

## Quick start

Find your bot ID in the Chatty dashboard under **Embed & Integrate → React Native SDK**.

### Floating launcher (`ChattyLauncher` — recommended)

A 60x60 floating button that opens a full-screen modal backed by `ChattyEmbedView`:

```tsx
import { ChattyLauncher } from "@personaliai/react-native";

export default function App() {
  return (
    <>
      {/* ...your app... */}
      <ChattyLauncher botId="YOUR_BOT_ID" position="right" />
    </>
  );
}
```

### Script Method (`ChattyEmbedView` — 100% web widget parity)

Loads the exact production widget served at `/embed/{botId}` inside a hardened WebView with offline detection, safe-area forwarding, and contextual permission callbacks:

```tsx
import { ChattyEmbedView } from "@personaliai/react-native";

function SupportScreen() {
  return (
    <ChattyEmbedView
      botId="YOUR_BOT_ID"
      onReady={() => console.log("Chat ready")}
      onMessage={() => console.log("New message")}
      onClose={() => navigation.goBack()}
      onRequestNotificationPermission={(botName) => {
        // Request POST_NOTIFICATIONS contextually (Android 13+ / iOS)
      }}
      onMicPermissionNeeded={() => {
        // Request RECORD_AUDIO permission contextually when user taps the mic
      }}
      onLocationPermissionNeeded={() => {
        // Request location permission contextually when user selects "Location"
      }}
    />
  );
}
```

### Native Components Chat (`ChattyChatView`)

Renders with pure React Native components (`FlatList`, `View`, `Text`, `ChattyMarkdown`), exposing `sendImage`, `identify`, `logout`, and `registerPushToken` both via `ref` (`ChattyChatViewHandle`) and via attach-menu callback helpers:

```tsx
import React, { useRef } from "react";
import { ChattyChatView, ChattyChatViewHandle } from "@personaliai/react-native";

function SupportScreen() {
  const chatRef = useRef<ChattyChatViewHandle>(null);

  return (
    <ChattyChatView
      ref={chatRef}
      botId="YOUR_BOT_ID"
      onCameraPress={async ({ sendImage }) => {
        // Wire your image picker and upload via helpers.sendImage(...)
      }}
      onCopyCode={(code) => {
        // Wire to expo-clipboard or @react-native-clipboard/clipboard
      }}
    />
  );
}
```

<details>
<summary><strong>Headless</strong> — build your own UI with <code>useChattyChat</code></summary>

<br>

```tsx
import { useChattyChat } from "@personaliai/react-native";

function CustomChat() {
  const {
    messages,
    sendText,
    sendImage,
    sending,
    theme,
    identify,
    logout,
    registerPushToken,
  } = useChattyChat({ botId: "YOUR_BOT_ID" });
  // render messages and call sendText(text) yourself
}
```

</details>

## LiveKit voice

### Drop-in Voice Agent UI (`ChattyVoiceView`)

```tsx
import { ChattyVoiceView } from "@personaliai/react-native";

function VoiceSupportScreen() {
  return (
    <ChattyVoiceView
      botId="YOUR_BOT_ID"
      onMicPermissionNeeded={() => {
        // Request microphone permission contextually
      }}
    />
  );
}
```

### Custom LiveKit Client (`ChattyClient`)

```tsx
import { ChattyClient } from "@personaliai/react-native";

const client = new ChattyClient({ botId: "YOUR_BOT_ID" });
const identity = await client.ensureIdentity();
const voiceToken = await client.createVoiceToken({
  sessionId: identity.session_id,
  participantName: "Visitor",
  visitorTimezone: "America/New_York",
  roomNonce: "nonce-1",
  voiceLanguage: "en-US",
});

// Connect voiceToken.serverUrl and voiceToken.participantToken with @livekit/react-native
```

## Design gallery

The SDK ships all 10 Chatty widget designs as color/radius tokens, ported 1:1 from the web widget's `globals.css`:

| Design | Accent |
|---|---|
| `minimal` | `#1c1a15` |
| `playful` | `#ff8a5c` |
| `corporate` | `#1c2e4a` |
| `dark-sleek` | `#00e5c7` |
| `gradient-glow` | `#a855f7` |
| `glassmorphism` | `#8f6ff0` |
| `ecommerce` | `#0f9d8c` |
| `healthcare-calm` | `#6f9c7d` |
| `neubrutalism` | `#ff3d67` |
| `luxury-editorial` | `#161412` |

## API reference

### `ChattyLauncher`

```tsx
<ChattyLauncher
  botId={string}
  baseUrl={string}                    // optional embed host (defaults to https://chatty.personaliai.com)
  apiBaseUrl={string}                 // optional widget API host for pre-paint theme lookup
  position={"left" | "right"}         // optional, defaults to "right"
  color={string}                      // optional solid hex color override for the button
  onReady={() => void}
  onMessage={() => void}
  onClose={() => void}
  onRequestNotificationPermission={(botName) => void}
  onMicPermissionNeeded={() => void}
  onLocationPermissionNeeded={() => void}
/>
```

### `ChattyEmbedView` & `ChattyVoiceView`

```tsx
<ChattyEmbedView
  botId={string}
  baseUrl={string}                    // optional, defaults to https://chatty.personaliai.com
  apiBaseUrl={string}                 // optional widget API host override
  voiceOnly={boolean}                 // optional, true in ChattyVoiceView
  topInset={number}                   // optional safe-area top inset
  bottomInset={number}                // optional safe-area bottom inset
  onReady={() => void}
  onMessage={() => void}
  onClose={() => void}
  onRequestNotificationPermission={(botName) => void}
  onMicPermissionNeeded={() => void}
  onLocationPermissionNeeded={() => void}
/>
```

### `ChattyChatView`

```tsx
<ChattyChatView
  ref={chatRef}                       // ChattyChatViewHandle: sendImage, sendText, clearChat, identify, logout, registerPushToken
  botId={string}
  baseUrl={string}                    // optional widget API base URL
  host={string}                       // optional advisory host
  hostKey={string}                    // optional session scope key (defaults to "app")
  storage={ChattyStorage}             // optional custom storage backend (e.g. MMKV)
  onReady={() => void}
  onMessage={(message) => void}       // fired once per finished assistant/agent reply
  onCameraPress={(helpers) => void}
  onPhotoLibraryPress={(helpers) => void}
  onDocumentPress={(helpers) => void}
  onShareLocationPress={(helpers) => void}
  onAttachPress={(helpers) => void}
  onMicPress={(helpers) => void}
  onCopyCode={(code) => void}
  onNotificationBellPress={() => void}
  onClose={() => void}
  enableNotificationBell={boolean}
/>
```

### `ChattyMarkdown`

```tsx
import { ChattyMarkdown } from "@personaliai/react-native";

<ChattyMarkdown
  text="Solve $$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$$ for $x$."
  color="#111827"
  fontSize={13}
  onCopyCode={(code) => { /* copy via expo-clipboard */ }}
  onLinkPress={(url) => { /* custom allowlisted link handler */ }}
/>
```

### `useChattyChat` (headless)

```tsx
const {
  theme, ready, sessionId, visitorToken, messages, sending, aiPaused, error,
  sendText, sendImage, clearChat, identify, logout, registerPushToken,
  submitFeedback, submitCsat,
} = useChattyChat({ botId: "YOUR_BOT_ID", baseUrl?, host?, hostKey?, storage? });
```

### `ChattyClient`

- `ensureIdentity(identityToken?, { newConversation? })` / `identify(identityToken)` / `logout()` — manages credentialed `X-Chatty-Visitor` sessions.
- `getTheme()`, `sendMessageStream(...)`, `sendMessage(...)`, `sendMedia(...)`, `transcribe(...)`, `poll(...)`.
- `createVoiceToken(options | positionalArgs)`, `resetVoiceSession(sessionId)`, `getVoiceConfig()`.
- `registerPushToken(params)`, `submitFeedback(sessionId, "up" | "down")`, `submitCsat(sessionId, rating, comment?)`.

### Permissions ("Reflect, Never Request")

This SDK never triggers unsolicited OS permission prompts. In `ChattyEmbedView`, it checks permissions read-only and invokes `onMicPermissionNeeded`, `onLocationPermissionNeeded`, or `onRequestNotificationPermission` contextually so your app controls the permission UX.

## Example app

[`example/`](example) is a minimal, runnable Expo app demonstrating both integration styles side by side:

```bash
npm install && npm run build
cd example
npm install
npm start
```

## Requirements

- React 18+, React Native 0.72+ (Expo SDK 49+)
- `@react-native-async-storage/async-storage` >= 1.19
- `react-native-webview` >= 13.0.0
- `@react-native-community/netinfo` >= 11.0.0

---

<div align="center">

**[Contributing](CONTRIBUTING.md)** — bug reports, design-parity fixes, and PRs are welcome.

Licensed under [MIT](LICENSE) © PersonaliAI

</div>
