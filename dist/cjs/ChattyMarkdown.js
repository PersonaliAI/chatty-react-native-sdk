"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.MATH_PLACEHOLDER_PREFIX = void 0;
exports.isAllowedMarkdownUrl = isAllowedMarkdownUrl;
exports.extractMath = extractMath;
exports.formatLatexForDisplay = formatLatexForDisplay;
exports.ChattyLatexView = ChattyLatexView;
exports.parseInlineTokens = parseInlineTokens;
exports.ChattyMarkdown = ChattyMarkdown;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
exports.MATH_PLACEHOLDER_PREFIX = "ChattyMathSpanZ";
const BLOCK_MATH_REGEX = /\$\$([\s\S]+?)\$\$/g;
const INLINE_MATH_REGEX = /(?<!\$)\$(?!\$)([^$\n]+?)(?<!\$)\$(?!\$)/g;
const MATH_PLACEHOLDER_REGEX = new RegExp(`${exports.MATH_PLACEHOLDER_PREFIX}(\\d+)Z`);
const ALLOWED_LINK_SCHEMES = new Set(["https:", "http:", "mailto:"]);
/**
 * Validates that a markdown link URL uses an explicitly allowlisted scheme
 * (`https:`, `http:`, `mailto:`). Rejects `javascript:`, `data:`, `file:`,
 * `intent:`, `vbscript:`, protocol-relative URLs, and malformed strings.
 */
function isAllowedMarkdownUrl(raw) {
    if (!raw)
        return false;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("//"))
        return false;
    // Strip ASCII control characters & whitespace check before extracting scheme
    if (/[\u0000-\u001f\u007f]/.test(trimmed))
        return false;
    const match = /^([a-zA-Z][a-zA-Z0-9+.-]*:)(.+)$/.exec(trimmed);
    if (!match)
        return false;
    const scheme = match[1].toLowerCase();
    if (!ALLOWED_LINK_SCHEMES.has(scheme))
        return false;
    if (scheme === "https:" || scheme === "http:") {
        return /^https?:\/\/[^/\s]+/i.test(trimmed);
    }
    // mailto: requires a non-empty recipient after the colon
    return match[2].trim().length > 0;
}
/**
 * Extracts LaTeX math expressions ($inline$ and $$block$$) and replaces them
 * with alphanumeric placeholders to protect them from markdown parsing collisions
 * (e.g. subscripts `_`, superscripts `^`, backslashes, or asterisks).
 */
function extractMath(raw) {
    const spans = [];
    let text = raw.replace(BLOCK_MATH_REGEX, (_, latex) => {
        const idx = spans.length;
        spans.push({ latex: latex.trim(), isBlock: true });
        return `${exports.MATH_PLACEHOLDER_PREFIX}${idx}Z`;
    });
    text = text.replace(INLINE_MATH_REGEX, (_, latex) => {
        const idx = spans.length;
        spans.push({ latex: latex.trim(), isBlock: false });
        return `${exports.MATH_PLACEHOLDER_PREFIX}${idx}Z`;
    });
    return { text, spans };
}
/**
 * Converts common LaTeX math symbols and patterns into clean Unicode equivalents
 * for readable native rendering across iOS and Android without native binary deps.
 */
function formatLatexForDisplay(latex) {
    let s = latex;
    // Fractions: \frac{num}{den} -> (num / den)
    s = s.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1 / $2)");
    // Square roots: \sqrt{x} -> √(x)
    s = s.replace(/\\sqrt\{([^}]+)\}/g, "√($1)");
    // Common math symbols
    const symbolMap = {
        "\\alpha": "α",
        "\\beta": "β",
        "\\gamma": "γ",
        "\\delta": "δ",
        "\\epsilon": "ε",
        "\\theta": "θ",
        "\\lambda": "λ",
        "\\mu": "μ",
        "\\pi": "π",
        "\\sigma": "σ",
        "\\omega": "ω",
        "\\Delta": "Δ",
        "\\Sigma": "Σ",
        "\\Omega": "Ω",
        "\\infty": "∞",
        "\\times": "×",
        "\\div": "÷",
        "\\pm": "±",
        "\\mp": "∓",
        "\\le": "≤",
        "\\leq": "≤",
        "\\ge": "≥",
        "\\geq": "≥",
        "\\neq": "≠",
        "\\approx": "≈",
        "\\equiv": "≡",
        "\\in": "∈",
        "\\notin": "∉",
        "\\subset": "⊂",
        "\\subseteq": "⊆",
        "\\cup": "∪",
        "\\cap": "∩",
        "\\forall": "∀",
        "\\exists": "∃",
        "\\to": "→",
        "\\rightarrow": "→",
        "\\leftarrow": "←",
        "\\Rightarrow": "⇒",
        "\\Leftarrow": "⇐",
        "\\sum": "∑",
        "\\prod": "∏",
        "\\int": "∫",
        "\\cdot": "·",
        "\\quad": "  ",
        "\\qquad": "    ",
        "\\,": " ",
    };
    for (const [cmd, sym] of Object.entries(symbolMap)) {
        s = s.split(cmd).join(sym);
    }
    // Superscripts with braces: x^{2} -> x²
    const superMap = {
        "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
        "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
        "+": "⁺", "-": "⁻", "=": "⁼", "n": "ⁿ", "i": "ⁱ",
    };
    s = s.replace(/\^\{([0-9+\-=ni]+)\}/g, (_, exp) => exp.split("").map((c) => superMap[c] || c).join(""));
    s = s.replace(/\^([0-9ni])/g, (_, c) => superMap[c] || `^${c}`);
    // Subscripts with braces: x_{1} -> x₁
    const subMap = {
        "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄",
        "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
        "+": "₊", "-": "₋", "=": "₌", "a": "ₐ", "e": "ₑ",
        "o": "ₒ", "x": "ₓ", "i": "ᵢ", "j": "ⱼ",
    };
    s = s.replace(/_\{([0-9+\-=aeoxij]+)\}/g, (_, sub) => sub.split("").map((c) => subMap[c] || c).join(""));
    s = s.replace(/_([0-9ij])/g, (_, c) => subMap[c] || `_${c}`);
    // Remove redundant LaTeX group braces
    s = s.replace(/\{([^{}]+)\}/g, "$1");
    return s;
}
function ChattyLatexView({ latex, isBlock, color, fontSize, }) {
    const formatted = (0, react_1.useMemo)(() => formatLatexForDisplay(latex), [latex]);
    if (isBlock) {
        return (react_1.default.createElement(react_native_1.View, { style: styles.blockMathContainer },
            react_1.default.createElement(react_native_1.ScrollView, { horizontal: true, showsHorizontalScrollIndicator: false },
                react_1.default.createElement(react_native_1.Text, { style: [
                        styles.blockMathText,
                        { color, fontSize: fontSize * 1.05 },
                        react_native_1.Platform.OS === "ios" ? { fontFamily: "Georgia" } : { fontFamily: "serif" },
                    ] }, formatted))));
    }
    return (react_1.default.createElement(react_native_1.Text, { style: [
            styles.inlineMathText,
            { color, fontSize },
            react_native_1.Platform.OS === "ios" ? { fontFamily: "Georgia" } : { fontFamily: "serif" },
        ] }, formatted));
}
function parseInlineTokens(raw, mathSpans) {
    const tokens = [];
    // Tokenizer regex matching math placeholders, links, bold, italic, code, strikethrough
    const pattern = new RegExp(`(${exports.MATH_PLACEHOLDER_PREFIX}\\d+Z|\\[[^\\]]+?\\]\\([^)]+?\\)|\\*\\*[^*]+?\\*\\*|__[^_]+?__|~~[^~]+?~~|\`[^\`]+?\`|\\*[^*]+?\\*|_[^_]+?_)`, "g");
    let lastIndex = 0;
    let match;
    while ((match = pattern.exec(raw)) !== null) {
        if (match.index > lastIndex) {
            tokens.push({ type: "text", text: raw.slice(lastIndex, match.index) });
        }
        const matched = match[0];
        const mathMatch = MATH_PLACEHOLDER_REGEX.exec(matched);
        if (mathMatch) {
            const idx = parseInt(mathMatch[1], 10);
            const span = mathSpans[idx];
            if (span) {
                tokens.push({ type: "math", text: span.latex, mathSpan: span });
            }
            else {
                tokens.push({ type: "text", text: matched });
            }
        }
        else if (matched.startsWith("[") && matched.includes("](")) {
            const linkParts = matched.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
            if (linkParts) {
                tokens.push({ type: "link", text: linkParts[1], url: linkParts[2] });
            }
            else {
                tokens.push({ type: "text", text: matched });
            }
        }
        else if ((matched.startsWith("**") && matched.endsWith("**")) ||
            (matched.startsWith("__") && matched.endsWith("__"))) {
            tokens.push({ type: "bold", text: matched.slice(2, -2) });
        }
        else if (matched.startsWith("~~") && matched.endsWith("~~")) {
            tokens.push({ type: "strikethrough", text: matched.slice(2, -2) });
        }
        else if (matched.startsWith("`") && matched.endsWith("`")) {
            tokens.push({ type: "code", text: matched.slice(1, -1) });
        }
        else if ((matched.startsWith("*") && matched.endsWith("*")) ||
            (matched.startsWith("_") && matched.endsWith("_"))) {
            tokens.push({ type: "italic", text: matched.slice(1, -1) });
        }
        else {
            tokens.push({ type: "text", text: matched });
        }
        lastIndex = match.index + matched.length;
    }
    if (lastIndex < raw.length) {
        tokens.push({ type: "text", text: raw.slice(lastIndex) });
    }
    return tokens;
}
function safeCopyToClipboard(code, onCopyCode) {
    if (onCopyCode) {
        try {
            onCopyCode(code);
        }
        catch {
            // never crash the markdown view if consumer callback throws
        }
        return;
    }
    try {
        const webClipboard = globalThis.navigator?.clipboard;
        if (webClipboard && typeof webClipboard.writeText === "function") {
            void Promise.resolve(webClipboard.writeText(code)).catch(() => { });
        }
    }
    catch {
        // React Native 0.72+ removed core Clipboard; host apps can wire expo-clipboard
        // or @react-native-clipboard/clipboard via the `onCopyCode` prop.
    }
}
function InlineMarkdownRow({ text, mathSpans, color, fontSize, baseStyle, onLinkPress, }) {
    const tokens = (0, react_1.useMemo)(() => parseInlineTokens(text, mathSpans), [text, mathSpans]);
    return (react_1.default.createElement(react_native_1.Text, { style: [{ color, fontSize, lineHeight: fontSize * 1.45 }, baseStyle] }, tokens.map((token, i) => {
        switch (token.type) {
            case "bold":
                return (react_1.default.createElement(react_native_1.Text, { key: i, style: { fontWeight: "bold" } }, token.text));
            case "italic":
                return (react_1.default.createElement(react_native_1.Text, { key: i, style: { fontStyle: "italic" } }, token.text));
            case "strikethrough":
                return (react_1.default.createElement(react_native_1.Text, { key: i, style: { textDecorationLine: "line-through" } }, token.text));
            case "code":
                return (react_1.default.createElement(react_native_1.Text, { key: i, style: {
                        fontFamily: react_native_1.Platform.OS === "ios" ? "Menlo" : "monospace",
                        backgroundColor: "rgba(0,0,0,0.06)",
                        fontSize: fontSize * 0.9,
                    } }, ` ${token.text} `));
            case "link": {
                const safeUrl = token.url && isAllowedMarkdownUrl(token.url) ? token.url.trim() : null;
                if (!safeUrl) {
                    // Blocked scheme (e.g. javascript:, file:, data:): render as inert text.
                    return react_1.default.createElement(react_native_1.Text, { key: i }, token.text);
                }
                return (react_1.default.createElement(react_native_1.Text, { key: i, style: { color: "#2563EB", textDecorationLine: "underline" }, onPress: () => {
                        if (onLinkPress) {
                            onLinkPress(safeUrl);
                        }
                        else {
                            react_native_1.Linking.openURL(safeUrl).catch(() => { });
                        }
                    } }, token.text));
            }
            case "math":
                return token.mathSpan ? (react_1.default.createElement(ChattyLatexView, { key: i, latex: token.mathSpan.latex, isBlock: token.mathSpan.isBlock, color: color, fontSize: fontSize })) : (react_1.default.createElement(react_native_1.Text, { key: i }, token.text));
            default:
                return react_1.default.createElement(react_native_1.Text, { key: i }, token.text);
        }
    })));
}
function ChattyMarkdown({ text, color = "#111827", fontSize = 13, style, onCopyCode, onLinkPress, }) {
    const { text: processedText, spans: mathSpans } = (0, react_1.useMemo)(() => extractMath(text), [text]);
    const blocks = (0, react_1.useMemo)(() => {
        const rawLines = processedText.split(/\r?\n/);
        const result = [];
        let i = 0;
        while (i < rawLines.length) {
            const line = rawLines[i];
            const trimmed = line.trim();
            // Check lone block math placeholder
            const loneMathMatch = trimmed.match(new RegExp(`^${exports.MATH_PLACEHOLDER_PREFIX}(\\d+)Z$`));
            if (loneMathMatch) {
                const idx = parseInt(loneMathMatch[1], 10);
                const span = mathSpans[idx];
                if (span && span.isBlock) {
                    result.push({ type: "blockMath", latex: span.latex });
                    i++;
                    continue;
                }
            }
            // Fenced code block
            if (trimmed.startsWith("```")) {
                const lang = trimmed.slice(3).trim();
                const codeLines = [];
                i++;
                while (i < rawLines.length && !rawLines[i].trim().startsWith("```")) {
                    codeLines.push(rawLines[i]);
                    i++;
                }
                if (i < rawLines.length)
                    i++; // skip closing ```
                result.push({ type: "code", lang, code: codeLines.join("\n") });
                continue;
            }
            // Horizontal rule
            if (/^(\-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
                result.push({ type: "hr" });
                i++;
                continue;
            }
            // Headings
            const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
            if (headingMatch) {
                result.push({
                    type: "heading",
                    level: headingMatch[1].length,
                    text: headingMatch[2],
                });
                i++;
                continue;
            }
            // Blockquotes
            if (trimmed.startsWith(">")) {
                const bqLines = [];
                while (i < rawLines.length && rawLines[i].trim().startsWith(">")) {
                    bqLines.push(rawLines[i].replace(/^\s*>\s?/, ""));
                    i++;
                }
                result.push({ type: "blockquote", lines: bqLines });
                continue;
            }
            // GFM Tables: lines starting and ending with |
            if (trimmed.startsWith("|") && trimmed.endsWith("|") && i + 1 < rawLines.length) {
                const nextTrimmed = rawLines[i + 1].trim();
                // Check if next line is table separator: | --- | --- |
                if (nextTrimmed.startsWith("|") && nextTrimmed.includes("---")) {
                    const splitRow = (row) => row
                        .slice(1, -1)
                        .split("|")
                        .map((c) => c.trim());
                    const rawHeaders = splitRow(trimmed);
                    i += 2; // skip header and separator
                    const rawRows = [];
                    while (i < rawLines.length && rawLines[i].trim().startsWith("|") && rawLines[i].trim().endsWith("|")) {
                        rawRows.push(splitRow(rawLines[i].trim()));
                        i++;
                    }
                    const maxCols = Math.max(rawHeaders.length, ...rawRows.map((r) => r.length));
                    const pad = (cells) => cells.length >= maxCols ? cells : [...cells, ...Array(maxCols - cells.length).fill("")];
                    result.push({
                        type: "table",
                        headers: pad(rawHeaders),
                        rows: rawRows.map(pad),
                    });
                    continue;
                }
            }
            // Unordered lists (- or *)
            if (/^[-*]\s+/.test(trimmed)) {
                const items = [];
                while (i < rawLines.length && /^[-*]\s+/.test(rawLines[i].trim())) {
                    items.push(rawLines[i].trim().replace(/^[-*]\s+/, ""));
                    i++;
                }
                result.push({ type: "list", ordered: false, start: 1, items });
                continue;
            }
            // Ordered lists (1. 2. etc)
            const olMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
            if (olMatch) {
                const start = parseInt(olMatch[1], 10);
                const items = [];
                while (i < rawLines.length && /^\d+\.\s+/.test(rawLines[i].trim())) {
                    items.push(rawLines[i].trim().replace(/^\d+\.\s+/, ""));
                    i++;
                }
                result.push({ type: "list", ordered: true, start, items });
                continue;
            }
            // Paragraph
            if (trimmed.length > 0) {
                result.push({ type: "paragraph", text: line });
            }
            i++;
        }
        return result;
    }, [processedText, mathSpans]);
    return (react_1.default.createElement(react_native_1.View, { style: [styles.container, style] }, blocks.map((block, idx) => {
        switch (block.type) {
            case "blockMath":
                return (react_1.default.createElement(ChattyLatexView, { key: idx, latex: block.latex, isBlock: true, color: color, fontSize: fontSize }));
            case "heading": {
                const scale = block.level === 1
                    ? 1.4
                    : block.level === 2
                        ? 1.3
                        : block.level === 3
                            ? 1.15
                            : 1.05;
                return (react_1.default.createElement(react_native_1.View, { key: idx, style: styles.blockSpacing },
                    react_1.default.createElement(InlineMarkdownRow, { text: block.text, mathSpans: mathSpans, color: color, fontSize: fontSize * scale, baseStyle: { fontWeight: "bold" }, onLinkPress: onLinkPress })));
            }
            case "code":
                return (react_1.default.createElement(react_native_1.View, { key: idx, style: styles.codeBlock },
                    react_1.default.createElement(react_native_1.View, { style: styles.codeHeader },
                        react_1.default.createElement(react_native_1.Text, { style: styles.codeLang }, block.lang || "code"),
                        react_1.default.createElement(react_native_1.TouchableOpacity, { testID: "chatty-code-copy", onPress: () => safeCopyToClipboard(block.code, onCopyCode), hitSlop: { top: 8, bottom: 8, left: 8, right: 8 } },
                            react_1.default.createElement(react_native_1.Text, { style: styles.copyText }, "Copy"))),
                    react_1.default.createElement(react_native_1.ScrollView, { horizontal: true, showsHorizontalScrollIndicator: false, style: styles.codeBody },
                        react_1.default.createElement(react_native_1.Text, { style: [
                                styles.codeContent,
                                { fontSize: fontSize * 0.9 },
                                react_native_1.Platform.OS === "ios" ? { fontFamily: "Menlo" } : { fontFamily: "monospace" },
                            ] }, block.code))));
            case "table":
                return (react_1.default.createElement(react_native_1.View, { key: idx, style: styles.tableContainer },
                    react_1.default.createElement(react_native_1.ScrollView, { horizontal: true, showsHorizontalScrollIndicator: false },
                        react_1.default.createElement(react_native_1.View, null,
                            react_1.default.createElement(react_native_1.View, { style: [styles.tableRow, styles.tableHeaderRow] }, block.headers.map((h, hIdx) => (react_1.default.createElement(react_native_1.View, { key: hIdx, style: styles.tableCell },
                                react_1.default.createElement(InlineMarkdownRow, { text: h, mathSpans: mathSpans, color: color, fontSize: fontSize * 0.95, baseStyle: { fontWeight: "bold" }, onLinkPress: onLinkPress }))))),
                            block.rows.map((row, rIdx) => (react_1.default.createElement(react_native_1.View, { key: rIdx, style: styles.tableRow }, row.map((cell, cIdx) => (react_1.default.createElement(react_native_1.View, { key: cIdx, style: styles.tableCell },
                                react_1.default.createElement(InlineMarkdownRow, { text: cell, mathSpans: mathSpans, color: color, fontSize: fontSize * 0.95, onLinkPress: onLinkPress })))))))))));
            case "blockquote":
                return (react_1.default.createElement(react_native_1.View, { key: idx, style: [styles.blockquote, { borderLeftColor: color }] }, block.lines.map((l, lIdx) => (react_1.default.createElement(InlineMarkdownRow, { key: lIdx, text: l, mathSpans: mathSpans, color: color, fontSize: fontSize, baseStyle: { opacity: 0.85 }, onLinkPress: onLinkPress })))));
            case "list":
                return (react_1.default.createElement(react_native_1.View, { key: idx, style: styles.blockSpacing }, block.items.map((item, itemIdx) => {
                    const marker = block.ordered ? `${block.start + itemIdx}.` : "•";
                    return (react_1.default.createElement(react_native_1.View, { key: itemIdx, style: styles.listItemRow },
                        react_1.default.createElement(react_native_1.Text, { style: [styles.listMarker, { color, fontSize }] }, marker),
                        react_1.default.createElement(react_native_1.View, { style: styles.listItemContent },
                            react_1.default.createElement(InlineMarkdownRow, { text: item, mathSpans: mathSpans, color: color, fontSize: fontSize, onLinkPress: onLinkPress }))));
                })));
            case "hr":
                return react_1.default.createElement(react_native_1.View, { key: idx, style: [styles.hr, { backgroundColor: "rgba(0,0,0,0.12)" }] });
            case "paragraph":
                return (react_1.default.createElement(react_native_1.View, { key: idx, style: styles.blockSpacing },
                    react_1.default.createElement(InlineMarkdownRow, { text: block.text, mathSpans: mathSpans, color: color, fontSize: fontSize, onLinkPress: onLinkPress })));
            default:
                return null;
        }
    })));
}
const styles = react_native_1.StyleSheet.create({
    container: {
        width: "100%",
    },
    blockSpacing: {
        marginVertical: 2,
    },
    inlineMathText: {
        fontStyle: "italic",
        fontWeight: "500",
    },
    blockMathContainer: {
        marginVertical: 6,
        paddingVertical: 8,
        paddingHorizontal: 12,
        backgroundColor: "rgba(0,0,0,0.03)",
        borderRadius: 8,
        alignItems: "center",
    },
    blockMathText: {
        fontStyle: "italic",
        textAlign: "center",
        letterSpacing: 0.5,
    },
    codeBlock: {
        marginVertical: 6,
        borderRadius: 8,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(0,0,0,0.1)",
        backgroundColor: "#f9fafb",
    },
    codeHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: "rgba(0,0,0,0.05)",
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    codeLang: {
        fontSize: 11,
        fontFamily: react_native_1.Platform.OS === "ios" ? "Menlo" : "monospace",
        color: "#6b7280",
        textTransform: "lowercase",
    },
    copyText: {
        fontSize: 11,
        fontWeight: "600",
        color: "#2563EB",
    },
    codeBody: {
        padding: 10,
    },
    codeContent: {
        color: "#111827",
    },
    tableContainer: {
        marginVertical: 6,
        borderWidth: 1,
        borderColor: "rgba(0,0,0,0.1)",
        borderRadius: 6,
        overflow: "hidden",
    },
    tableRow: {
        flexDirection: "row",
        borderBottomWidth: 1,
        borderBottomColor: "rgba(0,0,0,0.08)",
    },
    tableHeaderRow: {
        backgroundColor: "rgba(0,0,0,0.04)",
    },
    tableCell: {
        paddingVertical: 6,
        paddingHorizontal: 10,
        minWidth: 80,
    },
    blockquote: {
        borderLeftWidth: 3,
        paddingLeft: 10,
        marginVertical: 4,
    },
    listItemRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        marginBottom: 2,
    },
    listMarker: {
        width: 20,
        fontWeight: "600",
    },
    listItemContent: {
        flex: 1,
    },
    hr: {
        height: 1,
        marginVertical: 6,
    },
});
