import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, Chip, EmptyState, IconButton, Row, StatusPill } from "@/components/UI";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { fmtDate, fmtMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { InvoiceType } from "@/lib/types";
import { TypeBadge } from "./index";

const TYPES: { key: InvoiceType | "all"; labelKey: any }[] = [
  { key: "all", labelKey: "all" },
  { key: "sales", labelKey: "sales" },
  { key: "purchase", labelKey: "purchase" },
  { key: "sales_return", labelKey: "salesReturn" },
  { key: "purchase_return", labelKey: "purchaseReturn" },
  { key: "proforma", labelKey: "proforma" },
];

export default function InvoicesScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data } = useApp();
  const lang = data.settings.language;
  const rtl = lang === "ar";

  const [search, setSearch] = useState("");
  const [type, setType] = useState<InvoiceType | "all">("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.invoices]
      .filter((inv) => (type === "all" ? true : inv.type === type))
      .filter((inv) =>
        statusFilter === "all" ? true : inv.status === statusFilter,
      )
      .filter((inv) => {
        if (!q) return true;
        const contact = data.contacts.find((c2) => c2.id === inv.contactId);
        return (
          inv.number.toLowerCase().includes(q) ||
          (contact?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [data.invoices, data.contacts, search, type, statusFilter]);

  const webPadTop = Platform.OS === "web" ? 67 : insets.top;
  const webPadBottom = Platform.OS === "web" ? 84 + 24 : 100;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View
        style={{
          paddingTop: webPadTop + 16,
          paddingHorizontal: 16,
          gap: 12,
        }}
      >
        <Row style={{ justifyContent: "space-between" }}>
          <Text
            style={{
              color: c.foreground,
              fontSize: 28,
              fontWeight: "800",
              letterSpacing: -0.5,
              textAlign: rtl ? "right" : "left",
            }}
          >
            {t("invoices", lang)}
          </Text>
          <IconButton
            icon="plus"
            bg={c.primary}
            color={c.primaryForeground}
            size={44}
            onPress={() => router.push("/invoice/new")}
          />
        </Row>

        <View
          style={{
            backgroundColor: c.card,
            borderRadius: 14,
            paddingHorizontal: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: c.border,
          }}
        >
          <Feather name="search" size={16} color={c.mutedForeground} />
          <TextInput
            placeholder={t("search", lang)}
            placeholderTextColor={c.mutedForeground}
            value={search}
            onChangeText={setSearch}
            style={{
              flex: 1,
              paddingVertical: Platform.OS === "ios" ? 12 : 8,
              color: c.foreground,
              fontSize: 14,
              textAlign: rtl ? "right" : "left",
            }}
          />
        </View>

        <FlatList
          data={TYPES}
          keyExtractor={(i) => i.key}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
          renderItem={({ item }) => (
            <Chip
              label={t(item.labelKey, lang)}
              selected={type === item.key}
              onPress={() => setType(item.key)}
            />
          )}
        />
      </View>

      <FlatList
        data={list}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: webPadBottom,
          gap: 10,
        }}
        scrollEnabled={list.length > 0}
        ListEmptyComponent={
          <Card>
            <EmptyState
              icon="file-text"
              title={t("noResults", lang)}
              subtitle="Try changing your filters or create a new invoice."
            />
          </Card>
        }
        renderItem={({ item }) => {
          const contact = data.contacts.find((c2) => c2.id === item.contactId);
          return (
            <Pressable
              onPress={() =>
                router.push({ pathname: "/invoice/[id]", params: { id: item.id } })
              }
              style={({ pressed }) => ({
                backgroundColor: c.card,
                borderRadius: 16,
                padding: 14,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: c.border,
                opacity: pressed ? 0.9 : 1,
              })}
            >
              <Row style={{ justifyContent: "space-between" }}>
                <View style={{ flex: 1, gap: 6 }}>
                  <Row style={{ gap: 8 }}>
                    <Text
                      style={{ color: c.foreground, fontWeight: "700", fontSize: 15 }}
                    >
                      {item.number}
                    </Text>
                    <TypeBadge type={item.type} />
                  </Row>
                  <Text
                    style={{ color: c.mutedForeground, fontSize: 12 }}
                    numberOfLines={1}
                  >
                    {contact?.name ?? "—"} · {fmtDate(item.date)} · due {fmtDate(item.dueDate)}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 6 }}>
                  <Text
                    style={{ color: c.foreground, fontWeight: "800", fontSize: 15 }}
                  >
                    {fmtMoney(item.total, item.currency, data.settings.currencies)}
                  </Text>
                  <StatusPill status={item.status} />
                </View>
              </Row>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
