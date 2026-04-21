import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React from "react";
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

import { Button, Card, EmptyState, Pill, Row, SectionLabel } from "@/components/UI";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { fmtDate, fmtMoney } from "@/lib/format";
import { t } from "@/lib/i18n";

export default function JournalDetailScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, deleteJournal } = useApp();
  const lang = data.settings.language;

  const j = data.journals.find((x) => x.id === id);
  if (!j) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, padding: 16 }}>
        <EmptyState icon="book" title="Not found" />
      </View>
    );
  }

  const totalDr = j.lines.reduce((s, l) => s + l.debit, 0);
  const totalCr = j.lines.reduce((s, l) => s + l.credit, 0);
  const isManual = j.refType === "manual";

  const onDelete = () => {
    const fn = () => deleteJournal(j.id).then(() => router.back());
    if (Platform.OS === "web") {
      // eslint-disable-next-line no-alert
      if (confirm("Delete this journal entry?")) fn();
    } else {
      Alert.alert("Delete entry?", "This action cannot be undone.", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: fn },
      ]);
    }
  };

  const onOpenSource = () => {
    if (j.refType === "invoice" && j.refId) {
      router.push({ pathname: "/invoice/[id]", params: { id: j.refId } });
    } else if (j.refType === "payment" && j.refId) {
      const pay = data.payments.find((p) => p.id === j.refId);
      if (pay) router.push({ pathname: "/invoice/[id]", params: { id: pay.invoiceId } });
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 14 }}>
        <Card>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "800" }}>
                {j.description}
              </Text>
              <Text style={{ color: c.mutedForeground, fontSize: 13 }}>
                {fmtDate(j.date)} · {j.currency}
              </Text>
            </View>
            <Pill
              label={isManual ? t("manual", lang) : t("auto", lang)}
              tone={isManual ? "info" : "muted"}
            />
          </Row>
        </Card>

        <Card padded={false}>
          <Row
            style={{
              paddingHorizontal: 14,
              paddingVertical: 12,
              backgroundColor: c.muted,
              borderTopLeftRadius: 18,
              borderTopRightRadius: 18,
            }}
          >
            <Text style={{ flex: 2, color: c.mutedForeground, fontSize: 11, fontWeight: "700" }}>
              {t("account", lang)}
            </Text>
            <Text style={{ flex: 1, textAlign: "right", color: c.mutedForeground, fontSize: 11, fontWeight: "700" }}>
              {t("debit", lang)}
            </Text>
            <Text style={{ flex: 1, textAlign: "right", color: c.mutedForeground, fontSize: 11, fontWeight: "700" }}>
              {t("credit", lang)}
            </Text>
          </Row>
          {j.lines.map((l, idx) => {
            const acct = data.accounts.find((a) => a.id === l.accountId);
            return (
              <Pressable
                key={idx}
                onPress={() =>
                  acct && router.push({ pathname: "/ledger/[accountId]", params: { accountId: acct.id } })
                }
                style={({ pressed }) => ({
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: c.border,
                  backgroundColor: pressed ? c.muted : "transparent",
                  flexDirection: "row",
                })}
              >
                <View style={{ flex: 2 }}>
                  <Text style={{ color: c.foreground, fontWeight: "600", fontSize: 13 }}>
                    {acct?.code} · {acct?.name}
                  </Text>
                </View>
                <Text style={{ flex: 1, textAlign: "right", color: l.debit ? c.primary : c.mutedForeground, fontSize: 13, fontWeight: l.debit ? "700" : "400" }}>
                  {l.debit ? fmtMoney(l.debit, j.currency, data.settings.currencies) : "—"}
                </Text>
                <Text style={{ flex: 1, textAlign: "right", color: l.credit ? c.destructive : c.mutedForeground, fontSize: 13, fontWeight: l.credit ? "700" : "400" }}>
                  {l.credit ? fmtMoney(l.credit, j.currency, data.settings.currencies) : "—"}
                </Text>
              </Pressable>
            );
          })}
          <Row
            style={{
              paddingHorizontal: 14,
              paddingVertical: 12,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: c.border,
              backgroundColor: c.accent,
              borderBottomLeftRadius: 18,
              borderBottomRightRadius: 18,
            }}
          >
            <Text style={{ flex: 2, color: c.accentForeground, fontWeight: "800", fontSize: 13 }}>
              {t("total", lang)}
            </Text>
            <Text style={{ flex: 1, textAlign: "right", color: c.accentForeground, fontWeight: "800", fontSize: 13 }}>
              {fmtMoney(totalDr, j.currency, data.settings.currencies)}
            </Text>
            <Text style={{ flex: 1, textAlign: "right", color: c.accentForeground, fontWeight: "800", fontSize: 13 }}>
              {fmtMoney(totalCr, j.currency, data.settings.currencies)}
            </Text>
          </Row>
        </Card>

        {!isManual && j.refId ? (
          <Button
            title="View Source Document"
            icon="external-link"
            variant="secondary"
            onPress={onOpenSource}
          />
        ) : null}

        {isManual ? (
          <Row style={{ gap: 8 }}>
            <Button
              title="Edit"
              icon="edit-2"
              variant="ghost"
              style={{ flex: 1 }}
              onPress={() => router.push({ pathname: "/journal/new", params: { id: j.id } })}
            />
            <Button
              title={t("delete", lang)}
              icon="trash-2"
              variant="danger"
              style={{ flex: 1 }}
              onPress={onDelete}
            />
          </Row>
        ) : null}
      </ScrollView>
    </View>
  );
}
