import React from "react";
import { ChattyEmbedView } from "./ChattyEmbedView.js";
/** Standalone LiveKit voice-agent UI backed by the official Chatty embed. */
export function ChattyVoiceView(props) {
    return React.createElement(ChattyEmbedView, { ...props, voiceOnly: true });
}
