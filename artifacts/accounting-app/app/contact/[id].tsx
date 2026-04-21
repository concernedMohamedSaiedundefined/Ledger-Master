import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useMemo } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Card, EmptyState, Pill, Row, SectionLabel, StatusPill } from "@/components/UI";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { agingFor, contactBalance, invoicePaidAmount } from "@/lib/accounting";
import { fmtDate, fmtMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import { TypeBadge } from "@/app/(tabs)/index";

export default function ContactDetailScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, deleteContact } = useApp();
  const lang = data.settings.language;
  const rtl = lang === "ar";

  const contact = data.contacts.find((c2) => c2.id === id);
  const balance = contact ? contactBalance(contact, data) : 0;
  const aging = useMemo(() => {
    if (!contact) return null;
    return agingFor(contact.type, data).find((a) => a.contact.id === contact.id);
  }, [contact, data]);

  const invoices = useMemo(
    () =>
      data.invoices
        .filter((i) => i.contactId === id)
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [data.invoices, id],
  );

  if (!contact) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, padding: 16 }}>
        <EmptyState icon="user-x" title="Not found" />
      </View>
    );
  }

  const onDelete = () => {
    const fn = () => deleteContact(contact.id).then(() => router.back());
    if (Platform.OS === "web") {
      // eslint-disable-next-line no-alert
      if (confirm("Delete this contact?")) fn();
    } else {
      Alert.alert("Delete contact?", "Existing invoices will keep referring to it by id.", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: fn },
      ]);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 14 }}>
        <Card>
          <Row style={{ gap: 14 }}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: c.accent,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: c.primary, fontWeight: "800", fontSize: 22 }}>
                {contact.name.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.foreground, fontSize: 20, fontWeight: "800", letterSpacing: -0.3 }}>
                {contact.name}
              </Text>
              <Pill
                label={contact.type === "customer" ? t("customer", lang) : t("supplier", lang)}
                tone={contact.type === "customer" ? "success" : "info"}
              />
            </View>
          </Row>
          <View style={{ height: 1, backgroundColor: c.border, marginVertical: 14 }} />
          <Row style={{ justifyContent: "space-between" }}>
            <View>
              <Text style={{ color: c.mutedForeground, fontSize: 11 }}>{t("balance", lang)}</Text>
              <Text style={{ color: balance > 0 ? c.primary : c.foreground, fontWeight: "800", fontSize: 18 }}>
                {fmtMoney(balance, contact.currency, data.settings.currencies)}
              </Text>
            </View>
            <View>
              <Text style={{ color: c.mutedForeground, fontSize: 11 }}>{t("currency", lang)}</Text>
              <Text style={{ color: c.foreground, fontWeight: "700", fontSize: 16 }}>
                {contact.currency}
              </Text>
            </View>
          </Row>
          {contact.email ? (
            <Text style={{ color: c.mutedForeground, fontSize: 13, marginTop: 12 }}>
              {contact.email}
            </Text>
          ) : null}
          {contact.phone ? (
            <Text style={{ color: c.mutedForeground, fontSize: 13 }}>{contact.phone}</Text>
          ) : null}
        </Card>

        {aging ? (
          <Card>
            <SectionLabel rtl={rtl}>
              {contact.type === "customer" ? t("arAging", lang) : t("apAging", lang)}
            </SectionLabel>
            <Row style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
              {(["current", "d30", "d60", "d90", "d90plus"] as const).map((k) => (
                <View key={k} style={{ alignItems: "center", flex: 1, minWidth: 60 }}>
                  <Text style={{ color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>
                    {k === "current" ? "0" : k === "d30" ? "1-30" : k === "d60" ? "31-60" : k === "d90" ? "61-90" : "90+"}
                  </Text>
                  <Text style={{ color: c.foreground, fontWeight: "700", fontSize: 13, marginTop: 4 }}>
                    {fmtMoney(aging.buckets[k], contact.currency, data.settings.currencies)}
                  </Text>
                </View>
              ))}
            </Row>
          </Card>
        ) : null}

        <View>
          <Row style={{ justifyContent: "space-between", marginBottom: 8 }}>
            <Text style={{ color: c.foreground, fontSize: 16, fontWeight: "700" }}>
              {t("invoices", lang)}
            </Text>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/invoice/new",
                  params: {
                    contactId: contact.id,
                    type: contact.type === "customer" ? "sales" : "purchase",
                  },
                })
              }
            >
              <Text style={{ color: c.primary, fontWeight: "700" }}>+ New</Text>
            </Pressable>
          </Row>

          {invoices.length === 0 ? (
            <Card>
              <EmptyState icon="file-text" title={t("empty", lang)} />
            </Card>
          ) : (
            <Card padded={false}>
              {invoices.map((inv, idx) => {
                const paid = invoicePaidAmount(inv.id, data.payments);
                return (
                  <Pressable
                    key={inv.id}
                    onPress={() => router.push({ pathname: "/invoice/[id]", params: { id: inv.id } })}
                    style={({ pressed }) => ({
                      paddingHorizontal: 14,
                      paddingVertical: 12,
                      borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                      borderTopColor: c.border,
                      backgroundColor: pressed ? c.muted : "transparent",
                    })}
                  >
                    <Row style={{ justifyContent: "space-between" }}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Row style={{ gap: 8 }}>
                          <Text style={{ color: c.foreground, fontWeight: "700", fontSize: 14 }}>
                            {inv.number}
                          </Text>
                          <TypeBadge type={inv.type} />
                        </Row>
                        <Text style={{ color: c.mutedForeground, fontSize: 12 }}>
                          {fmtDate(inv.date)}
                        </Text>
                      </View>
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        <Text style={{ color: c.foreground, fontWeight: "700" }}>
                          {fmtMoney(inv.total, inv.currency, data.settings.currencies)}
                        </Text>
                        <StatusPill status={inv.status} />
                      </View>
                    </Row>
                  </Pressable>
                );
              })}
            </Card>
          )}
        </View>

        <Button title={t("delete", lang)} icon="trash-2" variant="danger" onPress={onDelete} />
      </ScrollView>
    </View>
  );
}
