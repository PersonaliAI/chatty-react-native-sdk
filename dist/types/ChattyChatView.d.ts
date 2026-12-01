import React from "react";
import { ChattyIdentity, ChattyPushRegistrationParams, ChattyPushRegistrationResponse } from "./api";
import { ChattyMessage, UseChattyChatOptions } from "./useChattyChat";
import { ChattyMarkdown } from "./ChattyMarkdown";
/** Helper actions passed to attach-menu and mic callbacks on `ChattyChatView`. */
export interface ChattyChatViewHelpers {
    sendImage: (file: {
        uri: string;
        name: string;
        type: string;
    }, caption?: string) => Promise<void>;
    sendText: (text: string) => Promise<void>;
    setInputText: (text: string) => void;
}
/** Imperative ref handle exposed by `ChattyChatView`. */
export interface ChattyChatViewHandle {
    sendImage: (file: {
        uri: string;
        name: string;
        type: string;
    }, caption?: string) => Promise<void>;
    sendText: (text: string) => Promise<void>;
    clearChat: () => Promise<void>;
    identify: (identityToken: string) => Promise<ChattyIdentity>;
    logout: () => Promise<void>;
    registerPushToken: (params: Omit<ChattyPushRegistrationParams, "sessionId">) => Promise<ChattyPushRegistrationResponse>;
}
export interface ChattyChatViewProps extends UseChattyChatOptions {
    /** Called once theme/config has loaded and the chat is ready to use. */
    onReady?: () => void;
    /** Called once after each assistant/agent message finishes arriving (mirrors `chatty:message`). */
    onMessage?: (message: ChattyMessage) => void;
    /** Called when the attachment button is pressed and no onCameraPress/onPhotoLibraryPress
     * are given — kept for backward compatibility with earlier SDK versions. */
    onAttachPress?: (helpers: ChattyChatViewHelpers) => void;
    /** Called when "Camera" is tapped in the attach menu. Wire with expo-image-picker /
     * react-native-image-picker and call `helpers.sendImage(file)` (or via component ref). */
    onCameraPress?: (helpers: ChattyChatViewHelpers) => void;
    /** Called when "Photo Library" is tapped in the attach menu — same pattern as onCameraPress. */
    onPhotoLibraryPress?: (helpers: ChattyChatViewHelpers) => void;
    /** Called when "Documents" is tapped in the attach menu — same pattern as onCameraPress. */
    onDocumentPress?: (helpers: ChattyChatViewHelpers) => void;
    /** Called when "Location" is tapped in the attach menu — use `helpers.setInputText(...)` to
     * insert a Google Maps link into the composer matching the web widget. */
    onShareLocationPress?: (helpers: ChattyChatViewHelpers) => void;
    /** Called when the mic button is tapped. Wire with your audio recorder + `ChattyClient.transcribe()`
     * and populate the composer via `helpers.setInputText(transcript)`. */
    onMicPress?: (helpers: ChattyChatViewHelpers) => void;
    /** Called when the user taps Copy on a markdown code block inside assistant messages. */
    onCopyCode?: (code: string) => void;
    /** Called when the header's notification-bell button is tapped (only shown once granted). */
    onNotificationBellPress?: () => void;
    /** Renders a close (✕) button in the header when provided. */
    onClose?: () => void;
    /** Set `false` to force-hide the header's notification-bell button regardless of permission state. */
    enableNotificationBell?: boolean;
}
/** Mirrors standalone.tsx's LAUNCHER_ICONS map + its MessageCircle fallback:
 * logo(no logoUrl)/custom(no avatarUrl)/anything unmatched falls back to a
 * chat-bubble glyph, NOT a robot — web only shows the robot for avatar_icon
 * === "bot" specifically. */
export declare function avatarGlyph(avatarIcon: string | null | undefined): string;
export declare const ChattyChatView: React.ForwardRefExoticComponent<ChattyChatViewProps & React.RefAttributes<ChattyChatViewHandle>>;
/** Backward compatibility alias for ChattyMarkdown. */
export declare const SimpleMarkdown: typeof ChattyMarkdown;
