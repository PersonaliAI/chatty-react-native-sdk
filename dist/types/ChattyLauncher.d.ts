import React from "react";
import { ChattyEmbedViewProps } from "./ChattyEmbedView";
export interface ChattyLauncherProps extends ChattyEmbedViewProps {
    /** "left" | "right", defaults to "right". */
    position?: "left" | "right";
    /** Optional solid hex color override for the launcher button (always wins over dashboard theme). */
    color?: string;
}
/**
 * Floating launcher button + full-screen modal chat panel (the actual web
 * widget page, loaded via ChattyEmbedView — see that file for why). 60x60
 * (widget.js's actual size), color/shadow follow the selected design's own
 * LAUNCHER_STYLES entry unless `color` is explicitly passed.
 */
export declare function ChattyLauncher(props: ChattyLauncherProps): React.JSX.Element;
