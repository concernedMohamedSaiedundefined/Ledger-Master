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

import { Card, Chip, EmptyState, IconButton, Row } from "@/components/UI";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { contactBalance } from "@/lib/accounting";
import { fmtMoney } from "@/lib/format";
import { t } from "@/lib/i18n";

export default function ContactsScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data } = useApp();
  const lang = data.settings.language;
  const rtl = lang === "ar";
  const [tab, setTab] = useState<"customer" | "supplier">("customer");
  const [search, setSearch] = useState("");

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.contacts
      .filter((c2) => c2.type === tab)
      .filter((c2) => (q ? c2.name.toLowerCase().includes(q) : true))
      .map((contact) => ({
        contact,
        balance: contactBalance(contact, data),
      }))
      .sort((a, b) => b.balance - a.balance);
  }, [data, tab, search]);

  const webPadTop = Platform.OS === "web" ? 67 : insets.top;
  const webPadBottom = Platform.OS === "web" ? 84 + 24 : 100;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={{ paddingTop: webPadTop + 16, paddingHorizontal: 16, gap: 12 }}>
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
            {t("contacts", lang)}
          </Text>
          <IconButton
            icon="plus"
            bg={c.primary}
            color={c.primaryForeground}
            size={44}
            onPress={() =>
              router.push({ pathname: "/contact/new", params: { type: tab } })
            }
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

        <Row style={{ gap: 8 }}>
          <Chip
            label={t("customers", lang)}
            selected={tab === "customer"}
            onPress={() => setTab("customer")}
          />
          <Chip
            label={t("suppliers", lang)}
            selected={tab === "supplier"}
            onPress={() => setTab("supplier")}
          />
        </Row>
      </View>

      <FlatList
        data={list}
        keyExtractor={(i) => i.contact.id}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: webPadBottom,
          gap: 10,
        }}
        scrollEnabled={list.length > 0}
        ListEmptyComponent={
          <Card>
            <EmptyState
              icon="users"
              title={t("empty", lang)}
              subtitle="Tap + to add your first contact."
            />
          </Card>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              router.push({ pathname: "/contact/[id]", params: { id: item.contact.id } })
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
              <Row style={{ gap: 12, flex: 1 }}>
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    backgroundColor: c.accent,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{ color: c.primary, fontWeight: "800", fontSize: 16 }}
                  >
                    {item.contact.name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{ color: c.foreground, fontWeight: "700", fontSize: 15 }}
                    numberOfLines={1}
                  >
                    {item.contact.name}
                  </Text>
                  <Text
                    style={{ color: c.mutedForeground, fontSize: 12 }}
                    numberOfLines={1}
                  >
                    {item.contact.email || item.contact.phone || item.contact.currency}
                  </Text>
                </View>
              </Row>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ color: c.mutedForeground, fontSize: 11 }}>
                  {t("balance", lang)}
                </Text>
                <Text
                  style={{
                    color:
                      item.balance > 0.001
                        ? c.primary
                        : item.balance < -0.001
                        ? c.destructive
                        : c.foreground,
                    fontWeight: "800",
                    fontSize: 15,
                  }}
                >
                  {fmtMoney(
                    item.balance,
                    item.contact.currency,
                    data.settings.currencies,
                  )}
                </Text>
              </View>
            </Row>
          </Pressable>
        )}
      />
    </View>
  );
}
