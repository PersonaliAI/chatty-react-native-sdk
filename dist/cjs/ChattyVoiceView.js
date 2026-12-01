"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChattyVoiceView = ChattyVoiceView;
const react_1 = __importDefault(require("react"));
const ChattyEmbedView_1 = require("./ChattyEmbedView");
/** Standalone LiveKit voice-agent UI backed by the official Chatty embed. */
function ChattyVoiceView(props) {
    return react_1.default.createElement(ChattyEmbedView_1.ChattyEmbedView, { ...props, voiceOnly: true });
}
