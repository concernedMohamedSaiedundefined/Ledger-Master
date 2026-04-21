import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, Chip, EmptyState, IconButton, Pill, Row } from "@/components/UI";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { agingFor, ledgerFor, trialBalance } from "@/lib/accounting";
import { fmtDate, fmtMoney } from "@/lib/format";
import { t } from "@/lib/i18n";

type Tab = "ar" | "ap" | "tb" | "ledger" | "journal";

export default function ReportsScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data } = useApp();
  const lang = data.settings.language;
  const rtl = lang === "ar";
  const [tab, setTab] = useState<Tab>("ar");

  const arAging = useMemo(() => agingFor("customer", data), [data]);
  const apAging = useMemo(() => agingFor("supplier", data), [data]);
  const tb = useMemo(() => trialBalance(data), [data]);
  const journals = useMemo(
    () => [...data.journals].sort((a, b) => (a.date < b.date ? 1 : -1)),
    [data.journals],
  );

  const webPadTop = Platform.OS === "web" ? 67 : insets.top;
  const webPadBottom = Platform.OS === "web" ? 84 + 24 : 100;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: webPadTop + 16,
          paddingHorizontal: 16,
          paddingBottom: webPadBottom,
          gap: 14,
        }}
      >
        <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
          <Text
            style={{
              color: c.foreground,
              fontSize: 28,
              fontWeight: "800",
              letterSpacing: -0.5,
              textAlign: rtl ? "right" : "left",
            }}
          >
            {t("reports", lang)}
          </Text>
          {tab === "journal" ? (
            <IconButton
              icon="plus"
              onPress={() => router.push("/journal/new")}
            />
          ) : null}
        </Row>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          <Chip label={t("arAging", lang)} selected={tab === "ar"} onPress={() => setTab("ar")} />
          <Chip label={t("apAging", lang)} selected={tab === "ap"} onPress={() => setTab("ap")} />
          <Chip label={t("trialBalance", lang)} selected={tab === "tb"} onPress={() => setTab("tb")} />
          <Chip label={t("ledger", lang)} selected={tab === "ledger"} onPress={() => setTab("ledger")} />
          <Chip label={t("journal", lang)} selected={tab === "journal"} onPress={() => setTab("journal")} />
        </ScrollView>

        {tab === "ar" || tab === "ap" ? (
          <AgingTable
            buckets={tab === "ar" ? arAging : apAging}
            currency={data.settings.baseCurrency}
            currencies={data.settings.currencies}
          />
        ) : null}

        {tab === "tb" ? (
          <Card padded={false}>
            {tb.length === 0 ? (
              <EmptyState
                icon="book-open"
                title={t("empty", lang)}
                subtitle="Trial balance will populate as you record invoices."
              />
            ) : (
              <View>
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
                    Account
                  </Text>
                  <Text style={{ flex: 1, textAlign: "right", color: c.mutedForeground, fontSize: 11, fontWeight: "700" }}>
                    {t("debit", lang)}
                  </Text>
                  <Text style={{ flex: 1, textAlign: "right", color: c.mutedForeground, fontSize: 11, fontWeight: "700" }}>
                    {t("credit", lang)}
                  </Text>
                </Row>
                {tb.map((row, i) => (
                  <Pressable
                    key={row.account.id}
                    onPress={() => router.push({ pathname: "/ledger/[accountId]", params: { accountId: row.account.id } })}
                    style={({ pressed }) => ({
                      paddingHorizontal: 14,
                      paddingVertical: 12,
                      borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
                      borderTopColor: c.border,
                      backgroundColor: pressed ? c.muted : "transparent",
                      flexDirection: "row",
                    })}
                  >
                    <View style={{ flex: 2 }}>
                      <Text style={{ color: c.foreground, fontWeight: "600", fontSize: 13 }}>
                        {row.account.code} · {row.account.name}
                      </Text>
                    </View>
                    <Text style={{ flex: 1, textAlign: "right", color: c.foreground, fontSize: 13 }}>
                      {row.debit ? fmtMoney(row.debit, data.settings.baseCurrency, data.settings.currencies) : "—"}
                    </Text>
                    <Text style={{ flex: 1, textAlign: "right", color: c.foreground, fontSize: 13 }}>
                      {row.credit ? fmtMoney(row.credit, data.settings.baseCurrency, data.settings.currencies) : "—"}
                    </Text>
                  </Pressable>
                ))}
                <Row
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    backgroundColor: c.accent,
                    borderBottomLeftRadius: 18,
                    borderBottomRightRadius: 18,
                  }}
                >
                  <Text style={{ flex: 2, color: c.accentForeground, fontWeight: "800", fontSize: 13 }}>
                    Total
                  </Text>
                  <Text style={{ flex: 1, textAlign: "right", color: c.accentForeground, fontWeight: "800", fontSize: 13 }}>
                    {fmtMoney(tb.reduce((s, r) => s + r.debit, 0), data.settings.baseCurrency, data.settings.currencies)}
                  </Text>
                  <Text style={{ flex: 1, textAlign: "right", color: c.accentForeground, fontWeight: "800", fontSize: 13 }}>
                    {fmtMoney(tb.reduce((s, r) => s + r.credit, 0), data.settings.baseCurrency, data.settings.currencies)}
                  </Text>
                </Row>
              </View>
            )}
          </Card>
        ) : null}

        {tab === "ledger" ? (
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
                {t("runningBalance", lang)}
              </Text>
            </Row>
            {data.accounts.map((acct, i) => {
              const led = ledgerFor(acct.id, data);
              if (led.rows.length === 0) return null;
              return (
                <Pressable
                  key={acct.id}
                  onPress={() =>
                    router.push({ pathname: "/ledger/[accountId]", params: { accountId: acct.id } })
                  }
                  style={({ pressed }) => ({
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: c.border,
                    backgroundColor: pressed ? c.muted : "transparent",
                    flexDirection: "row",
                    alignItems: "center",
                  })}
                >
                  <View style={{ flex: 2 }}>
                    <Text style={{ color: c.foreground, fontWeight: "600", fontSize: 13 }}>
                      {acct.code} · {acct.name}
                    </Text>
                    <Text style={{ color: c.mutedForeground, fontSize: 11, marginTop: 2 }}>
                      {acct.type} · {led.rows.length} entries
                    </Text>
                  </View>
                  <Text
                    style={{
                      flex: 1,
                      textAlign: "right",
                      color: led.totals.balance >= 0 ? c.primary : c.destructive,
                      fontSize: 14,
                      fontWeight: "700",
                    }}
                  >
                    {fmtMoney(led.totals.balance, data.settings.baseCurrency, data.settings.currencies)}
                  </Text>
                </Pressable>
              );
            })}
          </Card>
        ) : null}

        {tab === "journal" ? (
          journals.length === 0 ? (
            <Card>
              <EmptyState
                icon="book"
                title={t("empty", lang)}
                subtitle="Tap + to add a manual journal entry, or post invoices and payments."
              />
            </Card>
          ) : (
            journals.map((j) => (
              <Pressable
                key={j.id}
                onPress={() => router.push({ pathname: "/journal/[id]", params: { id: j.id } })}
                style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
              >
              <Card padded={false}>
                <View style={{ padding: 14, gap: 4 }}>
                  <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={{ color: c.foreground, fontWeight: "700", fontSize: 14 }}>
                        {j.description}
                      </Text>
                      <Row style={{ gap: 6 }}>
                        <Text style={{ color: c.mutedForeground, fontSize: 12 }}>
                          {fmtDate(j.date)}
                        </Text>
                        <Pill
                          label={j.refType === "manual" ? t("manual", lang) : t("auto", lang)}
                          tone={j.refType === "manual" ? "info" : "muted"}
                        />
                      </Row>
                    </View>
                  </Row>
                </View>
                {j.lines.map((line, idx) => {
                  const acct = data.accounts.find((a) => a.id === line.accountId);
                  return (
                    <Row
                      key={idx}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 10,
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: c.border,
                      }}
                    >
                      <Text style={{ flex: 2, color: c.foreground, fontSize: 13 }}>
                        {acct?.code} · {acct?.name}
                      </Text>
                      <Text style={{ flex: 1, textAlign: "right", color: line.debit ? c.primary : c.mutedForeground, fontSize: 13, fontWeight: line.debit ? "700" : "400" }}>
                        {line.debit ? fmtMoney(line.debit, j.currency, data.settings.currencies) : "—"}
                      </Text>
                      <Text style={{ flex: 1, textAlign: "right", color: line.credit ? c.destructive : c.mutedForeground, fontSize: 13, fontWeight: line.credit ? "700" : "400" }}>
                        {line.credit ? fmtMoney(line.credit, j.currency, data.settings.currencies) : "—"}
                      </Text>
                    </Row>
                  );
                })}
              </Card>
              </Pressable>
            ))
          )
        ) : null}
      </ScrollView>
    </View>
  );
}

function AgingTable({
  buckets,
  currency,
  currencies,
}: {
  buckets: ReturnType<typeof agingFor>;
  currency: string;
  currencies: any;
}) {
  const c = useColors();
  if (buckets.length === 0) {
    return (
      <Card>
        <EmptyState
          icon="clock"
          title="Nothing outstanding"
          subtitle="All balances are clear."
        />
      </Card>
    );
  }
  return (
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
        <Text style={{ flex: 1.4, color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>Contact</Text>
        <Text style={{ flex: 1, textAlign: "right", color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>0</Text>
        <Text style={{ flex: 1, textAlign: "right", color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>1-30</Text>
        <Text style={{ flex: 1, textAlign: "right", color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>31-60</Text>
        <Text style={{ flex: 1, textAlign: "right", color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>61-90</Text>
        <Text style={{ flex: 1, textAlign: "right", color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>90+</Text>
        <Text style={{ flex: 1.1, textAlign: "right", color: c.mutedForeground, fontSize: 10, fontWeight: "700" }}>Total</Text>
      </Row>
      {buckets.map((row, i) => (
        <Row
          key={row.contact.id}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 12,
            borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
            borderTopColor: c.border,
          }}
        >
          <Text style={{ flex: 1.4, color: c.foreground, fontSize: 12, fontWeight: "600" }} numberOfLines={1}>
            {row.contact.name}
          </Text>
          {(["current", "d30", "d60", "d90", "d90plus"] as const).map((k) => (
            <Text key={k} style={{ flex: 1, textAlign: "right", color: c.foreground, fontSize: 11 }}>
              {row.buckets[k] > 0 ? fmtMoney(row.buckets[k], currency, currencies) : "—"}
            </Text>
          ))}
          <Text style={{ flex: 1.1, textAlign: "right", color: c.primary, fontSize: 12, fontWeight: "800" }}>
            {fmtMoney(row.buckets.total, currency, currencies)}
          </Text>
        </Row>
      ))}
    </Card>
  );
}
