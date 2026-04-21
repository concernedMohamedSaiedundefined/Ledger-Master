import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, EmptyState, Input, Pill, Row, SectionLabel } from "@/components/UI";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { ledgerFor } from "@/lib/accounting";
import { fmtDate, fmtMoney } from "@/lib/format";
import { t } from "@/lib/i18n";

export default function LedgerScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { accountId } = useLocalSearchParams<{ accountId: string }>();
  const { data } = useApp();
  const lang = data.settings.language;

  const account = data.accounts.find((a) => a.id === accountId);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const ledger = useMemo(
    () => (account ? ledgerFor(account.id, data, { from: from || undefined, to: to || undefined }) : null),
    [account, data, from, to],
  );

  if (!account || !ledger) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, padding: 16 }}>
        <EmptyState icon="book-open" title="Account not found" />
      </View>
    );
  }

  const debitNature = account.type === "asset" || account.type === "expense";

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 14 }}>
        <Card>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.mutedForeground, fontSize: 12, fontWeight: "700" }}>
                {account.code}
              </Text>
              <Text style={{ color: c.foreground, fontSize: 20, fontWeight: "800", letterSpacing: -0.3 }}>
                {lang === "ar" && account.nameAr ? account.nameAr : account.name}
              </Text>
              <View style={{ marginTop: 6, flexDirection: "row", gap: 6 }}>
                <Pill label={account.type.toUpperCase()} tone="muted" />
                {account.isControl ? <Pill label="CONTROL" tone="info" /> : null}
              </View>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ color: c.mutedForeground, fontSize: 11 }}>
                {t("balance", lang)}
              </Text>
              <Text
                style={{
                  color: ledger.totals.balance >= 0 ? c.primary : c.destructive,
                  fontWeight: "800",
                  fontSize: 20,
                  letterSpacing: -0.3,
                }}
              >
                {fmtMoney(ledger.totals.balance, data.settings.baseCurrency, data.settings.currencies)}
              </Text>
              <Text style={{ color: c.mutedForeground, fontSize: 10 }}>
                {debitNature ? "Dr balance" : "Cr balance"}
              </Text>
            </View>
          </Row>
        </Card>

        <Card>
          <SectionLabel>Date Range</SectionLabel>
          <Row style={{ gap: 12 }}>
            <Input
              label="From"
              value={from}
              onChangeText={setFrom}
              placeholder="YYYY-MM-DD"
              containerStyle={{ flex: 1 }}
            />
            <Input
              label="To"
              value={to}
              onChangeText={setTo}
              placeholder="YYYY-MM-DD"
              containerStyle={{ flex: 1 }}
            />
          </Row>
        </Card>

        <Card padded={false}>
          <Row
            style={{
              paddingHorizontal: 12,
              paddingVertical: 10,
              backgroundColor: c.muted,
              borderTopLeftRadius: 18,
              borderTopRightRadius: 18,
            }}
          >
            <Text style={{ flex: 1.5, color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>
              {t("date", lang)}
            </Text>
            <Text style={{ flex: 1, textAlign: "right", color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>
              {t("debit", lang)}
            </Text>
            <Text style={{ flex: 1, textAlign: "right", color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>
              {t("credit", lang)}
            </Text>
            <Text style={{ flex: 1.1, textAlign: "right", color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>
              {t("runningBalance", lang)}
            </Text>
          </Row>

          {ledger.rows.length === 0 ? (
            <View style={{ padding: 20 }}>
              <EmptyState
                icon="book-open"
                title={t("empty", lang)}
                subtitle="No transactions for this account in the selected range."
              />
            </View>
          ) : (
            ledger.rows.map((row, idx) => (
              <Pressable
                key={`${row.journalId}-${idx}`}
                onPress={() => router.push({ pathname: "/journal/[id]", params: { id: row.journalId } })}
                style={({ pressed }) => ({
                  paddingHorizontal: 12,
                  paddingVertical: 12,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: c.border,
                  backgroundColor: pressed ? c.muted : "transparent",
                })}
              >
                <Row>
                  <View style={{ flex: 1.5 }}>
                    <Text style={{ color: c.foreground, fontWeight: "600", fontSize: 12 }}>
                      {fmtDate(row.date)}
                    </Text>
                    <Text style={{ color: c.mutedForeground, fontSize: 11 }} numberOfLines={1}>
                      {row.description}
                    </Text>
                  </View>
                  <Text style={{ flex: 1, textAlign: "right", color: row.debit ? c.primary : c.mutedForeground, fontSize: 12, fontWeight: row.debit ? "700" : "400" }}>
                    {row.debit ? fmtMoney(row.debit, data.settings.baseCurrency, data.settings.currencies) : "—"}
                  </Text>
                  <Text style={{ flex: 1, textAlign: "right", color: row.credit ? c.destructive : c.mutedForeground, fontSize: 12, fontWeight: row.credit ? "700" : "400" }}>
                    {row.credit ? fmtMoney(row.credit, data.settings.baseCurrency, data.settings.currencies) : "—"}
                  </Text>
                  <Text style={{ flex: 1.1, textAlign: "right", color: c.foreground, fontSize: 12, fontWeight: "700" }}>
                    {fmtMoney(row.balance, data.settings.baseCurrency, data.settings.currencies)}
                  </Text>
                </Row>
              </Pressable>
            ))
          )}

          <Row
            style={{
              paddingHorizontal: 12,
              paddingVertical: 12,
              backgroundColor: c.accent,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: c.border,
              borderBottomLeftRadius: 18,
              borderBottomRightRadius: 18,
            }}
          >
            <Text style={{ flex: 1.5, color: c.accentForeground, fontWeight: "800", fontSize: 12 }}>
              {t("total", lang)}
            </Text>
            <Text style={{ flex: 1, textAlign: "right", color: c.accentForeground, fontWeight: "800", fontSize: 12 }}>
              {fmtMoney(ledger.totals.debit, data.settings.baseCurrency, data.settings.currencies)}
            </Text>
            <Text style={{ flex: 1, textAlign: "right", color: c.accentForeground, fontWeight: "800", fontSize: 12 }}>
              {fmtMoney(ledger.totals.credit, data.settings.baseCurrency, data.settings.currencies)}
            </Text>
            <Text style={{ flex: 1.1, textAlign: "right", color: c.accentForeground, fontWeight: "800", fontSize: 12 }}>
              {fmtMoney(ledger.totals.balance, data.settings.baseCurrency, data.settings.currencies)}
            </Text>
          </Row>
        </Card>
      </ScrollView>
    </View>
  );
}
