export {
  ChattyClient,
  DEFAULT_BASE_URL,
  ChattyRateLimitError,
  ChattyDomainNotAllowedError,
  ChattyStreamError,
  buildUrl,
} from "./api";
export type {
  ChattyTheme,
  ChattyColorScheme,
  ChattySectionColors,
  ChattyIdentity,
  ChattyChatResponse,
  ChattyMediaResponse,
  ChattyPollMessage,
  ChattyPollResponse,
  ChattyClientOptions,
  ChattyVoiceToken,
  ChattyVoiceTokenOptions,
  ChattyVoiceConfig,
  ChattyVoiceResetResponse,
  ChattyPushRegistrationParams,
  ChattyPushRegistrationResponse,
  ChattyStreamCallbacks,
  ChattyStreamResult,
} from "./api";
export { useChattyChat } from "./useChattyChat";
export type { ChattyMessage, ChattyRole, UseChattyChatOptions, UseChattyChatResult } from "./useChattyChat";
export { ChattyChatView, SimpleMarkdown } from "./ChattyChatView";
export type {
  ChattyChatViewProps,
  ChattyChatViewHandle,
  ChattyChatViewHelpers,
} from "./ChattyChatView";
export { ChattyLauncher } from "./ChattyLauncher";
export type { ChattyLauncherProps } from "./ChattyLauncher";
// Primary integration path — loads the actual web widget page in a WebView,
// guaranteeing exact parity with it. See ChattyChatView above for the
// native-components alternative (more native feel, manually kept in parity).
export {
  ChattyEmbedView,
  chattyDefaultEmbedBaseUrl,
  BRIDGE_SHIM_JS,
  parseUrlParts,
  isTrustedEmbedOrigin,
  evaluateEmbedNavigation,
} from "./ChattyEmbedView";
export type { ChattyEmbedViewProps, ParsedUrlParts } from "./ChattyEmbedView";

export { ChattyVoiceView } from "./ChattyVoiceView";
export {
  getSessionId,
  getOrCreateSessionId,
  setSessionId,
  newSession,
  getVisitorToken,
  setVisitorToken,
  clearVisitorToken,
  clearSession,
  generateSecureId,
  setChattyStorage,
  getChattyStorage,
  resetChattyStorage,
} from "./session";
export type { ChattyStorage } from "./session";
export {
  CHATTY_DESIGN_TOKENS,
  chattyNormalizeWidgetStyle,
  chattyLogoBgColor,
  chattyLauncherRadii,
  chattyBubbleRadii,
} from "./designTokens";
export type { ChattyDesignTokens } from "./designTokens";
export {
  ChattyMarkdown,
  extractMath,
  formatLatexForDisplay,
  parseInlineTokens,
  isAllowedMarkdownUrl,
} from "./ChattyMarkdown";
export type { ChattyMarkdownProps, ChattyMathSpan } from "./ChattyMarkdown";
