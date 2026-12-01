import React from "react";
import { Linking } from "react-native";
import renderer, { act } from "react-test-renderer";
import {
  ChattyMarkdown,
  extractMath,
  formatLatexForDisplay,
  isAllowedMarkdownUrl,
  parseInlineTokens,
  MATH_PLACEHOLDER_PREFIX,
} from "../ChattyMarkdown";

describe("ChattyMarkdown - LaTeX Math Extraction", () => {
  it("extracts inline math equations correctly", () => {
    const raw = "The equation is $E = mc^2$ in physics.";
    const { text, spans } = extractMath(raw);

    expect(spans).toHaveLength(1);
    expect(spans[0].latex).toBe("E = mc^2");
    expect(spans[0].isBlock).toBe(false);
    expect(text).toBe(`The equation is ${MATH_PLACEHOLDER_PREFIX}0Z in physics.`);
  });

  it("extracts block math equations correctly", () => {
    const raw = "Quadratic formula:\n$$\nx = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}\n$$";
    const { text, spans } = extractMath(raw);

    expect(spans).toHaveLength(1);
    expect(spans[0].latex).toBe("x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}");
    expect(spans[0].isBlock).toBe(true);
    expect(text).toContain(`${MATH_PLACEHOLDER_PREFIX}0Z`);
  });

  it("extracts multiple mixed inline and block equations in order", () => {
    const raw = "Inline $a^2 + b^2 = c^2$ and block:\n$$\\sum_{i=1}^n i = \\frac{n(n+1)}{2}$$\nand another $x_i \\ge 0$.";
    const { text, spans } = extractMath(raw);

    expect(spans).toHaveLength(3);
    expect(spans[0].isBlock).toBe(true);
    expect(spans[0].latex).toContain("\\sum_{i=1}^n");
    expect(spans[1].isBlock).toBe(false);
    expect(spans[1].latex).toBe("a^2 + b^2 = c^2");
    expect(spans[2].isBlock).toBe(false);
    expect(spans[2].latex).toBe("x_i \\ge 0");

    expect(text).toContain(`${MATH_PLACEHOLDER_PREFIX}0Z`);
    expect(text).toContain(`${MATH_PLACEHOLDER_PREFIX}1Z`);
    expect(text).toContain(`${MATH_PLACEHOLDER_PREFIX}2Z`);
  });

  it("preserves LaTeX characters without breaking markdown syntax", () => {
    const raw = "Subscripts $a_1, a_2$ and asterisks $A * B$ and carets $x^2$.";
    const { text, spans } = extractMath(raw);

    expect(spans).toHaveLength(3);
    expect(text).not.toContain("a_1");
    expect(text).not.toContain("A * B");
    expect(text).not.toContain("x^2");
  });
});

describe("ChattyMarkdown - LaTeX Display Formatter", () => {
  it("formats fractions and square roots into readable unicode", () => {
    expect(formatLatexForDisplay("\\frac{1}{2}")).toBe("(1 / 2)");
    expect(formatLatexForDisplay("\\sqrt{x}")).toBe("√(x)");
  });

  it("converts greek and mathematical symbols", () => {
    const formatted = formatLatexForDisplay("\\alpha + \\beta = \\gamma \\le \\pi \\times \\infty");
    expect(formatted).toContain("α");
    expect(formatted).toContain("β");
    expect(formatted).toContain("γ");
    expect(formatted).toContain("≤");
    expect(formatted).toContain("π");
    expect(formatted).toContain("×");
    expect(formatted).toContain("∞");
  });

  it("converts superscripts and subscripts", () => {
    const formatted = formatLatexForDisplay("x^2 + y_1 = z_8");
    expect(formatted).toContain("x²");
    expect(formatted).toContain("y₁");
    expect(formatted).toContain("z₈");
  });
});

describe("ChattyMarkdown - Inline Tokenizer & Security", () => {
  it("parses bold, italic, code, strikethrough, and links", () => {
    const raw = "This is **bold**, *italic*, ~~deleted~~, `code`, and [Chatty](https://chatty.personaliai.com).";
    const tokens = parseInlineTokens(raw, []);

    const types = tokens.map((t) => t.type);
    expect(types).toContain("bold");
    expect(types).toContain("italic");
    expect(types).toContain("strikethrough");
    expect(types).toContain("code");
    expect(types).toContain("link");

    const link = tokens.find((t) => t.type === "link");
    expect(link?.text).toBe("Chatty");
    expect(link?.url).toBe("https://chatty.personaliai.com");
  });

  it("identifies math placeholders and attaches math span metadata", () => {
    const raw = `Solve ${MATH_PLACEHOLDER_PREFIX}0Z for x.`;
    const mathSpans = [{ latex: "x^2 - 4 = 0", isBlock: false }];
    const tokens = parseInlineTokens(raw, mathSpans);

    const mathToken = tokens.find((t) => t.type === "math");
    expect(mathToken).toBeDefined();
    expect(mathToken?.text).toBe("x^2 - 4 = 0");
    expect(mathToken?.mathSpan?.latex).toBe("x^2 - 4 = 0");
  });

  it("enforces strict URL scheme allowlist (https, http, mailto only)", () => {
    expect(isAllowedMarkdownUrl("https://chatty.personaliai.com/docs")).toBe(true);
    expect(isAllowedMarkdownUrl("http://example.com")).toBe(true);
    expect(isAllowedMarkdownUrl("mailto:help@personaliai.com")).toBe(true);

    expect(isAllowedMarkdownUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedMarkdownUrl("JAVASCRIPT:alert(1)")).toBe(false);
    expect(isAllowedMarkdownUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isAllowedMarkdownUrl("file:///etc/passwd")).toBe(false);
    expect(isAllowedMarkdownUrl("intent://evil")).toBe(false);
    expect(isAllowedMarkdownUrl("//evil.com/phish")).toBe(false);
    expect(isAllowedMarkdownUrl("")).toBe(false);
  });

  it("renders blocked javascript: links as inert text and opens safe links via Linking", () => {
    (Linking.openURL as jest.Mock).mockClear();
    const tree = renderer.create(
      React.createElement(ChattyMarkdown, {
        text: "Click [Safe](https://chatty.personaliai.com) or [Evil](javascript:alert(1)).",
      })
    );

    const pressableTexts = tree.root.findAll(
      (node) => String(node.type) === "Text" && typeof node.props.onPress === "function"
    );
    expect(pressableTexts).toHaveLength(1);
    expect(pressableTexts[0].props.children).toBe("Safe");

    act(() => {
      pressableTexts[0].props.onPress();
    });
    expect(Linking.openURL).toHaveBeenCalledWith("https://chatty.personaliai.com");
    expect(Linking.openURL).toHaveBeenCalledTimes(1);

    tree.unmount();
  });

  it("handles code block Copy safely without react-native Clipboard and invokes onCopyCode", () => {
    const onCopyCode = jest.fn();
    const md = "```ts\nconst x = 42;\n```";

    // 1. With onCopyCode callback
    const treeWithCb = renderer.create(
      React.createElement(ChattyMarkdown, { text: md, onCopyCode })
    );
    const copyBtn = treeWithCb.root.findByProps({ testID: "chatty-code-copy" });
    act(() => {
      copyBtn.props.onPress();
    });
    expect(onCopyCode).toHaveBeenCalledWith("const x = 42;");
    treeWithCb.unmount();

    // 2. Without onCopyCode callback (must NOT crash even though RN removed Clipboard)
    const treeNoCb = renderer.create(React.createElement(ChattyMarkdown, { text: md }));
    const copyBtnNoCb = treeNoCb.root.findByProps({ testID: "chatty-code-copy" });
    expect(() => {
      act(() => {
        copyBtnNoCb.props.onPress();
      });
    }).not.toThrow();
    treeNoCb.unmount();
  });
});
