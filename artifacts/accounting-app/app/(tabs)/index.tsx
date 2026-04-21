import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useMemo } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card, EmptyState, IconButton, Pill, Row, StatusPill } from "@/components/UI";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { summary } from "@/lib/accounting";
import { fmtDate, fmtMoney } from "@/lib/format";
import { t } from "@/lib/i18n";

export default function DashboardScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data } = useApp();
  const lang = data.settings.language;
  const rtl = lang === "ar";
  const s = useMemo(() => summary(data), [data]);

  const recent = useMemo(
    () =>
      [...data.invoices]
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .slice(0, 6),
    [data.invoices],
  );

  const webPadTop = Platform.OS === "web" ? 67 : insets.top;
  const webPadBottom = Platform.OS === "web" ? 84 + 24 : 84;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: webPadTop + 16,
          paddingHorizontal: 16,
          paddingBottom: webPadBottom,
          gap: 16,
        }}
      >
        <Row
          rtl={rtl}
          style={{ justifyContent: "space-between", marginBottom: 4 }}
        >
          <View>
            <Text
              style={{
                color: c.mutedForeground,
                fontSize: 13,
                textAlign: rtl ? "right" : "left",
              }}
            >
              {data.settings.companyName}
            </Text>
            <Text
              style={{
                color: c.foreground,
                fontSize: 28,
                fontWeight: "800",
                letterSpacing: -0.5,
                textAlign: rtl ? "right" : "left",
              }}
            >
              {t("dashboard", lang)}
            </Text>
          </View>
          <IconButton
            icon="plus"
            bg={c.primary}
            color={c.primaryForeground}
            size={48}
            onPress={() => router.push("/invoice/new")}
          />
        </Row>

        <View
          style={{
            borderRadius: 22,
            overflow: "hidden",
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: c.border,
          }}
        >
          <LinearGradient
            colors={["#0EA47A", "#0B6149"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ padding: 20 }}
          >
            <Text
              style={{
                color: "rgba(255,255,255,0.85)",
                fontSize: 12,
                fontWeight: "600",
                letterSpacing: 1,
                textTransform: "uppercase",
              }}
            >
              {t("netIncome", lang)} · {data.settings.baseCurrency}
            </Text>
            <Text
              style={{
                color: "#fff",
                fontSize: 36,
                fontWeight: "800",
                marginTop: 4,
                letterSpacing: -1,
              }}
            >
              {fmtMoney(s.net, data.settings.baseCurrency, data.settings.currencies)}
            </Text>
            <Row style={{ gap: 16, marginTop: 16 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: "rgba(255,255,255,0.75)", fontSize: 11 }}>
                  {t("revenue", lang)}
                </Text>
                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>
                  {fmtMoney(s.revenue, data.settings.baseCurrency, data.settings.currencies)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: "rgba(255,255,255,0.75)", fontSize: 11 }}>
                  {t("expenses", lang)}
                </Text>
                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>
                  {fmtMoney(s.expenses, data.settings.baseCurrency, data.settings.currencies)}
                </Text>
              </View>
            </Row>
          </LinearGradient>
        </View>

        <Row style={{ gap: 12 }}>
          <KpiCard
            icon="trending-up"
            label={t("receivable", lang)}
            value={fmtMoney(s.receivable, data.settings.baseCurrency, data.settings.currencies)}
            tone="success"
          />
          <KpiCard
            icon="trending-down"
            label={t("payable", lang)}
            value={fmtMoney(s.payable, data.settings.baseCurrency, data.settings.currencies)}
            tone="danger"
          />
        </Row>

        <Row style={{ gap: 12 }}>
          <QuickAction
            icon="file-plus"
            label={t("sales", lang)}
            onPress={() => router.push({ pathname: "/invoice/new", params: { type: "sales" } })}
          />
          <QuickAction
            icon="shopping-bag"
            label={t("purchase", lang)}
            onPress={() => router.push({ pathname: "/invoice/new", params: { type: "purchase" } })}
          />
          <QuickAction
            icon="rotate-ccw"
            label={t("salesReturn", lang)}
            onPress={() => router.push({ pathname: "/invoice/new", params: { type: "sales_return" } })}
          />
          <QuickAction
            icon="file"
            label={t("proforma", lang)}
            onPress={() => router.push({ pathname: "/invoice/new", params: { type: "proforma" } })}
          />
        </Row>

        <View>
          <Row style={{ justifyContent: "space-between", marginBottom: 10 }}>
            <Text style={{ color: c.foreground, fontSize: 16, fontWeight: "700" }}>
              {t("recentActivity", lang)}
            </Text>
            <Pressable onPress={() => router.push("/invoices")}>
              <Text style={{ color: c.primary, fontSize: 13, fontWeight: "600" }}>
                See all
              </Text>
            </Pressable>
          </Row>

          {recent.length === 0 ? (
            <Card>
              <EmptyState
                icon="file-text"
                title={t("empty", lang)}
                subtitle="Create your first invoice to get started."
              />
            </Card>
          ) : (
            <Card padded={false}>
              {recent.map((inv, idx) => {
                const contact = data.contacts.find((c2) => c2.id === inv.contactId);
                return (
                  <Pressable
                    key={inv.id}
                    onPress={() => router.push({ pathname: "/invoice/[id]", params: { id: inv.id } })}
                    style={({ pressed }) => ({
                      paddingHorizontal: 16,
                      paddingVertical: 14,
                      borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                      borderTopColor: c.border,
                      backgroundColor: pressed ? c.muted : "transparent",
                    })}
                  >
                    <Row style={{ justifyContent: "space-between" }}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Row style={{ gap: 8 }}>
                          <Text
                            style={{
                              color: c.foreground,
                              fontWeight: "700",
                              fontSize: 14,
                            }}
                          >
                            {inv.number}
                          </Text>
                          <TypeBadge type={inv.type} />
                        </Row>
                        <Text
                          style={{ color: c.mutedForeground, fontSize: 12 }}
                          numberOfLines={1}
                        >
                          {contact?.name ?? "—"} · {fmtDate(inv.date)}
                        </Text>
                      </View>
                      <View style={{ alignItems: "flex-end", gap: 4 }}>
                        <Text
                          style={{
                            color: c.foreground,
                            fontWeight: "700",
                            fontSize: 14,
                          }}
                        >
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
      </ScrollView>
    </View>
  );
}

function KpiCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentProps<typeof Feather>["name"];
  label: string;
  value: string;
  tone: "success" | "danger";
}) {
  const c = useColors();
  const color = tone === "success" ? c.primary : c.destructive;
  return (
    <Card style={{ flex: 1, gap: 8 }}>
      <Row style={{ justifyContent: "space-between" }}>
        <Text style={{ color: c.mutedForeground, fontSize: 12, fontWeight: "600" }}>
          {label}
        </Text>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: c.accent,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name={icon} size={14} color={color} />
        </View>
      </Row>
      <Text
        style={{
          color: c.foreground,
          fontWeight: "800",
          fontSize: 18,
          letterSpacing: -0.3,
        }}
      >
        {value}
      </Text>
    </Card>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
}: {
  icon: React.ComponentProps<typeof Feather>["name"];
  label: string;
  onPress?: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        backgroundColor: c.card,
        borderRadius: 16,
        paddingVertical: 14,
        alignItems: "center",
        gap: 6,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: c.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: c.accent,
        }}
      >
        <Feather name={icon} size={18} color={c.primary} />
      </View>
      <Text
        style={{ color: c.foreground, fontSize: 11, fontWeight: "600" }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function TypeBadge({ type }: { type: string }) {
  const map: Record<string, { label: string; tone: "success" | "danger" | "info" | "warning" | "muted" }> = {
    sales: { label: "Sales", tone: "success" },
    purchase: { label: "Purchase", tone: "info" },
    sales_return: { label: "Credit Note", tone: "warning" },
    purchase_return: { label: "Debit Note", tone: "warning" },
    proforma: { label: "Proforma", tone: "muted" },
  };
  const { label, tone } = map[type] ?? { label: type, tone: "muted" };
  return <Pill label={label} tone={tone} />;
}
