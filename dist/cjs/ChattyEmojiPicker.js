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
exports.ChattyEmojiPicker = ChattyEmojiPicker;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const chattyEmojiData_1 = require("./chattyEmojiData");
const CATEGORY_GLYPH = {
    "Smileys & Emotion": "😀",
    "People & Body": "🙌",
    "Animals & Nature": "🐾",
    "Food & Drink": "🍔",
    "Travel & Places": "✈️",
    "Activities": "🎮",
    "Objects": "💡",
    "Symbols": "🔣",
    "Flags": "🏳️",
};
/**
 * Search field + category tabs + scrollable grid over the full generated
 * emoji dataset (chattyEmojiData.ts) — the "real emoji library" experience
 * (matching the web widget's emoji-picker-react and the Android SDK's
 * androidx.emoji2 EmojiPickerView), not the old fixed ~60-emoji grid.
 *
 * A FlatList (not a plain mapped View) backs the grid since the full/
 * unfiltered category can be a few hundred entries — FlatList only mounts
 * what's on/near screen instead of ~1,850 TouchableOpacity instances at once.
 * The dataset itself is a compiled-in constant, so there's nothing to fetch —
 * this renders synchronously the moment its parent shows it.
 */
function ChattyEmojiPicker({ onPick }) {
    const [query, setQuery] = (0, react_1.useState)("");
    const [category, setCategory] = (0, react_1.useState)(chattyEmojiData_1.CHATTY_EMOJI_CATEGORIES[0]);
    const isSearching = query.trim().length > 0;
    const visible = (0, react_1.useMemo)(() => {
        if (isSearching) {
            const q = query.trim().toLowerCase();
            return chattyEmojiData_1.CHATTY_EMOJI_DATA.filter((e) => e.name.toLowerCase().includes(q) || e.tags.some((t) => t.toLowerCase().includes(q)));
        }
        return chattyEmojiData_1.CHATTY_EMOJI_DATA.filter((e) => e.category === category);
    }, [query, category, isSearching]);
    return (react_1.default.createElement(react_native_1.View, { style: styles.container },
        react_1.default.createElement(react_native_1.View, { style: styles.searchRow },
            react_1.default.createElement(react_native_1.Text, { style: styles.searchIcon }, "\uD83D\uDD0D"),
            react_1.default.createElement(react_native_1.TextInput, { value: query, onChangeText: setQuery, placeholder: "Search emoji\u2026", placeholderTextColor: "#9ca3af", style: styles.searchInput, autoCapitalize: "none", autoCorrect: false })),
        !isSearching && (react_1.default.createElement(react_native_1.View, { style: styles.categoryRow },
            react_1.default.createElement(react_native_1.FlatList, { horizontal: true, showsHorizontalScrollIndicator: false, data: chattyEmojiData_1.CHATTY_EMOJI_CATEGORIES, keyExtractor: (c) => c, renderItem: ({ item }) => (react_1.default.createElement(react_native_1.TouchableOpacity, { onPress: () => setCategory(item), style: [styles.categoryTab, item === category && styles.categoryTabActive] },
                    react_1.default.createElement(react_native_1.Text, { style: { fontSize: 15 } }, CATEGORY_GLYPH[item] ?? "•"))), contentContainerStyle: { paddingHorizontal: 4 } }))),
        react_1.default.createElement(react_native_1.FlatList, { key: "emoji-grid-8col", data: visible, keyExtractor: (e, i) => `${e.emoji}-${i}`, numColumns: 8, renderItem: ({ item }) => (react_1.default.createElement(react_native_1.TouchableOpacity, { style: styles.cell, onPress: () => onPick(item.emoji) },
                react_1.default.createElement(react_native_1.Text, { style: { fontSize: 18 } }, item.emoji))), style: styles.grid, contentContainerStyle: { padding: 4 }, initialNumToRender: 64, windowSize: 5 })));
}
const styles = react_native_1.StyleSheet.create({
    container: {
        height: 320,
        marginBottom: 8,
        backgroundColor: "#fff",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#e5e7eb",
        overflow: "hidden",
        shadowColor: "#000",
        shadowOpacity: 0.18,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
    },
    searchRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 7,
        backgroundColor: "#f7f7f8",
    },
    searchIcon: { fontSize: 12 },
    searchInput: { flex: 1, fontSize: 12, color: "#1f2937", padding: 0 },
    categoryRow: {
        borderBottomWidth: 1,
        borderBottomColor: "#f0f0f1",
        paddingVertical: 4,
    },
    categoryTab: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
        marginHorizontal: 2,
    },
    categoryTabActive: { backgroundColor: "#eef0f2" },
    grid: { flex: 1 },
    cell: {
        width: "12.5%",
        aspectRatio: 1,
        alignItems: "center",
        justifyContent: "center",
    },
});
