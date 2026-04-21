import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Card, EmptyState, Input, Row, SectionLabel, StatusPill } from "@/components/UI";
import InvoiceEditor from "@/components/InvoiceEditor";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { fmtDate, fmtMoney, todayISO } from "@/lib/format";
import { t } from "@/lib/i18n";
import { invoiceHTML, printInvoice, sendEmail, sendWhatsApp, shareInvoice } from "@/lib/pdf";
import { TypeBadge } from "@/app/(tabs)/index";

export default function InvoiceDetailScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, paid, statusOf, recordPayment, deleteInvoice, convertProforma } = useApp();
  const lang = data.settings.language;
  const rtl = lang === "ar";

  const inv = useMemo(() => data.invoices.find((i) => i.id === id), [data.invoices, id]);
  const contact = useMemo(
    () => (inv ? data.contacts.find((c2) => c2.id === inv.contactId) : undefined),
    [data.contacts, inv],
  );
  const payments = useMemo(
    () => data.payments.filter((p) => p.invoiceId === id),
    [data.payments, id],
  );

  const [edit, setEdit] = useState(false);
  const [showPay, setShowPay] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"cash" | "bank" | "card" | "transfer">("bank");

  if (!inv) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, padding: 16 }}>
        <EmptyState icon="file-text" title="Not found" />
      </View>
    );
  }

  if (edit) {
    return (
      <InvoiceEditor
        mode="edit"
        invoiceId={inv.id}
        initialType={inv.type}
        onDone={() => setEdit(false)}
      />
    );
  }

  const paidSum = paid(inv.id);
  const outstanding = Math.max(0, inv.total - paidSum);
  const status = statusOf(inv);

  const html = invoiceHTML(inv, contact, data.settings);

  const onDelete = () => {
    if (Platform.OS === "web") {
      // eslint-disable-next-line no-alert
      if (confirm("Delete this invoice?")) {
        deleteInvoice(inv.id).then(() => router.back());
      }
    } else {
      Alert.alert("Delete invoice?", "This action cannot be undone.", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteInvoice(inv.id).then(() => router.back()),
        },
      ]);
    }
  };

  const onPay = async () => {
    const amount = parseFloat(payAmount);
    if (!amount || amount <= 0) return;
    await recordPayment(inv.id, amount, payMethod, todayISO());
    setShowPay(false);
    setPayAmount("");
  };

  const messageBody = `${data.settings.companyName}\n${inv.number}\nTotal: ${fmtMoney(inv.total, inv.currency, data.settings.currencies)}\nDue: ${fmtDate(inv.dueDate)}`;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 32,
          gap: 14,
        }}
      >
        <Card>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ gap: 4, flex: 1 }}>
              <Row style={{ gap: 8 }}>
                <Text style={{ color: c.foreground, fontSize: 22, fontWeight: "800", letterSpacing: -0.5 }}>
                  {inv.number}
                </Text>
                <TypeBadge type={inv.type} />
              </Row>
              <Text style={{ color: c.mutedForeground, fontSize: 13 }}>
                {contact?.name ?? "—"}
              </Text>
            </View>
            <StatusPill status={status} />
          </Row>

          <View style={{ height: 1, backgroundColor: c.border, marginVertical: 14 }} />

          <Row style={{ justifyContent: "space-between" }}>
            <View>
              <Text style={{ color: c.mutedForeground, fontSize: 11 }}>{t("date", lang)}</Text>
              <Text style={{ color: c.foreground, fontWeight: "600" }}>{fmtDate(inv.date)}</Text>
            </View>
            <View>
              <Text style={{ color: c.mutedForeground, fontSize: 11 }}>{t("dueDate", lang)}</Text>
              <Text style={{ color: c.foreground, fontWeight: "600" }}>{fmtDate(inv.dueDate)}</Text>
            </View>
            <View>
              <Text style={{ color: c.mutedForeground, fontSize: 11 }}>{t("currency", lang)}</Text>
              <Text style={{ color: c.foreground, fontWeight: "600" }}>{inv.currency}</Text>
            </View>
          </Row>

          {inv.linkedInvoiceId ? (
            <Pressable
              onPress={() => router.push({ pathname: "/invoice/[id]", params: { id: inv.linkedInvoiceId! } })}
              style={{
                marginTop: 12,
                padding: 10,
                backgroundColor: c.muted,
                borderRadius: 10,
              }}
            >
              <Text style={{ color: c.mutedForeground, fontSize: 12 }}>
                {t("linkedTo", lang)}{" "}
                <Text style={{ color: c.primary, fontWeight: "700" }}>
                  {data.invoices.find((i) => i.id === inv.linkedInvoiceId)?.number}
                </Text>
              </Text>
            </Pressable>
          ) : null}
        </Card>

        <Card padded={false}>
          <View style={{ padding: 14 }}>
            <SectionLabel>{t("items", lang)}</SectionLabel>
          </View>
          {inv.items.map((it, idx) => (
            <Row
              key={it.id}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                borderTopColor: c.border,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.foreground, fontWeight: "600", fontSize: 14 }}>
                  {it.name}
                </Text>
                <Text style={{ color: c.mutedForeground, fontSize: 11 }}>
                  {it.qty} × {fmtMoney(it.price, inv.currency, data.settings.currencies)}
                  {it.taxRate ? ` · ${it.taxRate}% ${data.settings.taxLabel}` : ""}
                </Text>
              </View>
              <Text style={{ color: c.foreground, fontWeight: "700" }}>
                {fmtMoney(
                  Math.max(0, it.qty * it.price - (it.discount || 0)) *
                    (1 + (it.taxRate || 0) / 100),
                  inv.currency,
                  data.settings.currencies,
                )}
              </Text>
            </Row>
          ))}
          <View
            style={{
              padding: 14,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: c.border,
              gap: 6,
            }}
          >
            <SummaryRow label={t("subtotal", lang)} value={fmtMoney(inv.subtotal, inv.currency, data.settings.currencies)} />
            <SummaryRow label={data.settings.taxLabel} value={fmtMoney(inv.taxTotal, inv.currency, data.settings.currencies)} />
            <SummaryRow label={t("discount", lang)} value={`-${fmtMoney(inv.discount, inv.currency, data.settings.currencies)}`} />
            <View style={{ height: 1, backgroundColor: c.border, marginVertical: 6 }} />
            <Row style={{ justifyContent: "space-between" }}>
              <Text style={{ color: c.foreground, fontWeight: "800", fontSize: 16 }}>
                {t("total", lang)}
              </Text>
              <Text style={{ color: c.primary, fontWeight: "800", fontSize: 18 }}>
                {fmtMoney(inv.total, inv.currency, data.settings.currencies)}
              </Text>
            </Row>
            {inv.type !== "proforma" ? (
              <>
                <SummaryRow
                  label={t("paid", lang)}
                  value={fmtMoney(paidSum, inv.currency, data.settings.currencies)}
                />
                <SummaryRow
                  label={t("outstanding", lang)}
                  value={fmtMoney(outstanding, inv.currency, data.settings.currencies)}
                />
              </>
            ) : null}
          </View>
        </Card>

        {inv.type !== "proforma" && payments.length > 0 ? (
          <Card padded={false}>
            <View style={{ padding: 14 }}>
              <SectionLabel>{t("paymentsReceived", lang)}</SectionLabel>
            </View>
            {payments.map((p, idx) => (
              <Row
                key={p.id}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                  borderTopColor: c.border,
                }}
              >
                <Feather name="check-circle" size={16} color={c.primary} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={{ color: c.foreground, fontWeight: "600" }}>
                    {fmtMoney(p.amount, inv.currency, data.settings.currencies)}
                  </Text>
                  <Text style={{ color: c.mutedForeground, fontSize: 12 }}>
                    {fmtDate(p.date)} · {p.method}
                  </Text>
                </View>
              </Row>
            ))}
          </Card>
        ) : null}

        <View style={{ gap: 8 }}>
          {inv.type === "proforma" ? (
            <Button
              title={t("convertToInvoice", lang)}
              icon="arrow-right-circle"
              onPress={async () => {
                const sales = await convertProforma(inv.id);
                router.replace({ pathname: "/invoice/[id]", params: { id: sales.id } });
              }}
            />
          ) : (
            outstanding > 0.001 && (
              <Button
                title={t("recordPayment", lang)}
                icon="dollar-sign"
                onPress={() => {
                  setPayAmount(outstanding.toFixed(2));
                  setShowPay(true);
                }}
              />
            )
          )}
          <Row style={{ gap: 8 }}>
            <Button
              title={t("print", lang)}
              icon="printer"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => printInvoice(html)}
            />
            <Button
              title={t("share", lang)}
              icon="share-2"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => shareInvoice(html, `${inv.number}.pdf`)}
            />
          </Row>
          <Row style={{ gap: 8 }}>
            <Button
              title={t("whatsapp", lang)}
              icon="message-circle"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => sendWhatsApp(contact?.phone, messageBody)}
            />
            <Button
              title={t("email", lang)}
              icon="mail"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => sendEmail(contact?.email, `${inv.number}`, messageBody)}
            />
          </Row>
          <Row style={{ gap: 8 }}>
            <Button
              title="Edit"
              icon="edit-2"
              variant="ghost"
              style={{ flex: 1 }}
              onPress={() => setEdit(true)}
            />
            <Button
              title={t("delete", lang)}
              icon="trash-2"
              variant="danger"
              style={{ flex: 1 }}
              onPress={onDelete}
            />
          </Row>
        </View>
      </ScrollView>

      <Modal
        visible={showPay}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPay(false)}
      >
        <Pressable
          onPress={() => setShowPay(false)}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            justifyContent: "flex-end",
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: c.background,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 20,
              paddingBottom: insets.bottom + 20,
              gap: 14,
            }}
          >
            <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "800" }}>
              {t("recordPayment", lang)}
            </Text>
            <Input
              label={t("amount", lang)}
              value={payAmount}
              onChangeText={setPayAmount}
              keyboardType="numeric"
            />
            <View>
              <Text style={{ color: c.mutedForeground, fontSize: 12, fontWeight: "600", marginBottom: 8 }}>
                {t("method", lang)}
              </Text>
              <Row style={{ gap: 8, flexWrap: "wrap" }}>
                {(["cash", "bank", "card", "transfer"] as const).map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => setPayMethod(m)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      borderRadius: 999,
                      backgroundColor: payMethod === m ? c.primary : c.muted,
                    }}
                  >
                    <Text
                      style={{
                        color: payMethod === m ? c.primaryForeground : c.foreground,
                        fontWeight: "600",
                      }}
                    >
                      {t(m as any, lang)}
                    </Text>
                  </Pressable>
                ))}
              </Row>
            </View>
            <Button title={t("save", lang)} icon="check" onPress={onPay} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <Row style={{ justifyContent: "space-between" }}>
      <Text style={{ color: c.mutedForeground, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: c.foreground, fontSize: 13, fontWeight: "600" }}>{value}</Text>
    </Row>
  );
}
