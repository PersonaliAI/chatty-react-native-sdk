import React, { useMemo, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet } from "react-native";
import { CHATTY_EMOJI_CATEGORIES, CHATTY_EMOJI_DATA } from "./chattyEmojiData.js";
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
export function ChattyEmojiPicker({ onPick }) {
    const [query, setQuery] = useState("");
    const [category, setCategory] = useState(CHATTY_EMOJI_CATEGORIES[0]);
    const isSearching = query.trim().length > 0;
    const visible = useMemo(() => {
        if (isSearching) {
            const q = query.trim().toLowerCase();
            return CHATTY_EMOJI_DATA.filter((e) => e.name.toLowerCase().includes(q) || e.tags.some((t) => t.toLowerCase().includes(q)));
        }
        return CHATTY_EMOJI_DATA.filter((e) => e.category === category);
    }, [query, category, isSearching]);
    return (React.createElement(View, { style: styles.container },
        React.createElement(View, { style: styles.searchRow },
            React.createElement(Text, { style: styles.searchIcon }, "\uD83D\uDD0D"),
            React.createElement(TextInput, { value: query, onChangeText: setQuery, placeholder: "Search emoji\u2026", placeholderTextColor: "#9ca3af", style: styles.searchInput, autoCapitalize: "none", autoCorrect: false })),
        !isSearching && (React.createElement(View, { style: styles.categoryRow },
            React.createElement(FlatList, { horizontal: true, showsHorizontalScrollIndicator: false, data: CHATTY_EMOJI_CATEGORIES, keyExtractor: (c) => c, renderItem: ({ item }) => (React.createElement(TouchableOpacity, { onPress: () => setCategory(item), style: [styles.categoryTab, item === category && styles.categoryTabActive] },
                    React.createElement(Text, { style: { fontSize: 15 } }, CATEGORY_GLYPH[item] ?? "•"))), contentContainerStyle: { paddingHorizontal: 4 } }))),
        React.createElement(FlatList, { key: "emoji-grid-8col", data: visible, keyExtractor: (e, i) => `${e.emoji}-${i}`, numColumns: 8, renderItem: ({ item }) => (React.createElement(TouchableOpacity, { style: styles.cell, onPress: () => onPick(item.emoji) },
                React.createElement(Text, { style: { fontSize: 18 } }, item.emoji))), style: styles.grid, contentContainerStyle: { padding: 4 }, initialNumToRender: 64, windowSize: 5 })));
}
const styles = StyleSheet.create({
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
