import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { Button, Card, Chip, EmptyState, Input, Row, SectionLabel } from "@/components/UI";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { computeInvoiceTotals } from "@/lib/accounting";
import { fmtMoney, plusDaysISO, todayISO, uid } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { InvoiceItem, InvoiceType } from "@/lib/types";

interface Props {
  mode: "create" | "edit";
  initialType?: InvoiceType;
  initialContactId?: string;
  invoiceId?: string;
  onDone?: () => void;
}

const TYPE_OPTIONS: { key: InvoiceType; labelKey: any; icon: any }[] = [
  { key: "sales", labelKey: "sales", icon: "file-plus" },
  { key: "purchase", labelKey: "purchase", icon: "shopping-bag" },
  { key: "sales_return", labelKey: "salesReturn", icon: "rotate-ccw" },
  { key: "purchase_return", labelKey: "purchaseReturn", icon: "corner-up-left" },
  { key: "proforma", labelKey: "proforma", icon: "file" },
];

export default function InvoiceEditor({
  mode,
  initialType = "sales",
  initialContactId,
  invoiceId,
  onDone,
}: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data, createInvoice, updateInvoice } = useApp();
  const lang = data.settings.language;
  const rtl = lang === "ar";

  const existing = invoiceId ? data.invoices.find((i) => i.id === invoiceId) : undefined;

  const [type, setType] = useState<InvoiceType>(existing?.type ?? initialType);
  const [contactId, setContactId] = useState<string | undefined>(
    existing?.contactId ?? initialContactId,
  );
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [dueDate, setDueDate] = useState(existing?.dueDate ?? plusDaysISO(15));
  const [currency, setCurrency] = useState(
    existing?.currency ?? data.settings.baseCurrency,
  );
  const [fxRate, setFxRate] = useState(String(existing?.fxRate ?? 1));
  const [discount, setDiscount] = useState(String(existing?.discount ?? 0));
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [linkedInvoiceId, setLinkedInvoiceId] = useState<string | undefined>(
    existing?.linkedInvoiceId,
  );
  const [items, setItems] = useState<InvoiceItem[]>(
    existing?.items ?? [
      { id: uid(), name: "", qty: 1, price: 0, taxRate: 0, discount: 0 },
    ],
  );
  const [showContactPicker, setShowContactPicker] = useState(false);
  const [showLinkedPicker, setShowLinkedPicker] = useState(false);
  const [busy, setBusy] = useState(false);

  // pick currency from contact when chosen
  useEffect(() => {
    if (!contactId || existing) return;
    const c2 = data.contacts.find((c3) => c3.id === contactId);
    if (c2?.currency) setCurrency(c2.currency);
  }, [contactId, data.contacts, existing]);

  const isReturn = type === "sales_return" || type === "purchase_return";
  const contactRole: "customer" | "supplier" =
    type === "purchase" || type === "purchase_return" ? "supplier" : "customer";
  const filteredContacts = data.contacts.filter((c2) => c2.type === contactRole);

  const totals = useMemo(
    () => computeInvoiceTotals(items, parseFloat(discount) || 0),
    [items, discount],
  );

  const linkableInvoices = useMemo(() => {
    if (!isReturn) return [];
    const sourceType = type === "sales_return" ? "sales" : "purchase";
    return data.invoices.filter(
      (i) => i.type === sourceType && (!contactId || i.contactId === contactId),
    );
  }, [isReturn, type, data.invoices, contactId]);

  function updateItem(id: string, patch: Partial<InvoiceItem>) {
    setItems((arr) => arr.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }
  function addItem() {
    setItems((arr) => [
      ...arr,
      { id: uid(), name: "", qty: 1, price: 0, taxRate: 0, discount: 0 },
    ]);
  }
  function removeItem(id: string) {
    setItems((arr) => (arr.length > 1 ? arr.filter((it) => it.id !== id) : arr));
  }

  function loadFromLinked(linkedId: string) {
    const src = data.invoices.find((i) => i.id === linkedId);
    if (!src) return;
    setLinkedInvoiceId(linkedId);
    setContactId(src.contactId);
    setCurrency(src.currency);
    setFxRate(String(src.fxRate));
    setItems(src.items.map((it) => ({ ...it, id: uid() })));
    setDiscount(String(src.discount));
  }

  async function onSave() {
    if (!contactId) return;
    if (items.every((i) => !i.name.trim())) return;
    setBusy(true);
    const cleanItems = items
      .filter((i) => i.name.trim() && i.qty > 0)
      .map((i) => ({
        ...i,
        qty: Number(i.qty) || 0,
        price: Number(i.price) || 0,
        taxRate: Number(i.taxRate) || 0,
        discount: Number(i.discount) || 0,
      }));
    const payload = {
      type,
      contactId,
      date,
      dueDate,
      currency,
      fxRate: parseFloat(fxRate) || 1,
      items: cleanItems,
      discount: parseFloat(discount) || 0,
      notes,
      linkedInvoiceId,
    };
    try {
      let inv;
      if (mode === "edit" && invoiceId) {
        inv = await updateInvoice(invoiceId, payload);
      } else {
        inv = await createInvoice(payload);
      }
      if (onDone) {
        onDone();
      } else {
        router.replace({ pathname: "/invoice/[id]", params: { id: inv.id } });
      }
    } finally {
      setBusy(false);
    }
  }

  const selectedContact = data.contacts.find((c2) => c2.id === contactId);
  const linkedInv = linkedInvoiceId
    ? data.invoices.find((i) => i.id === linkedInvoiceId)
    : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAwareScrollView
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 32,
          gap: 14,
        }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={20}
      >
        {/* Type selector */}
        {mode === "create" ? (
          <Card>
            <SectionLabel rtl={rtl}>{t("type", lang)}</SectionLabel>
            <Row style={{ gap: 8, flexWrap: "wrap" }}>
              {TYPE_OPTIONS.map((opt) => (
                <Chip
                  key={opt.key}
                  label={t(opt.labelKey, lang)}
                  selected={type === opt.key}
                  onPress={() => {
                    setType(opt.key);
                    setLinkedInvoiceId(undefined);
                  }}
                />
              ))}
            </Row>
          </Card>
        ) : null}

        {isReturn ? (
          <Card>
            <SectionLabel rtl={rtl}>{t("linkedTo", lang)}</SectionLabel>
            <Pressable
              onPress={() => setShowLinkedPicker(true)}
              style={{
                backgroundColor: c.muted,
                borderRadius: 12,
                padding: 14,
              }}
            >
              <Text
                style={{
                  color: linkedInv ? c.foreground : c.mutedForeground,
                  fontWeight: linkedInv ? "700" : "400",
                }}
              >
                {linkedInv
                  ? `${linkedInv.number} · ${data.contacts.find((c2) => c2.id === linkedInv.contactId)?.name}`
                  : `Select ${type === "sales_return" ? "sales invoice" : "purchase invoice"}`}
              </Text>
            </Pressable>
          </Card>
        ) : null}

        {/* Contact */}
        <Card>
          <SectionLabel rtl={rtl}>
            {contactRole === "customer" ? t("customer", lang) : t("supplier", lang)}
          </SectionLabel>
          {filteredContacts.length === 0 ? (
            <EmptyState
              icon="user-plus"
              title={t("noContacts", lang)}
            />
          ) : (
            <Pressable
              onPress={() => setShowContactPicker(true)}
              style={{
                backgroundColor: c.muted,
                borderRadius: 12,
                padding: 14,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text
                style={{
                  color: selectedContact ? c.foreground : c.mutedForeground,
                  fontWeight: selectedContact ? "700" : "400",
                }}
              >
                {selectedContact?.name ?? t("selectContact", lang)}
              </Text>
              <Feather name="chevron-down" size={18} color={c.mutedForeground} />
            </Pressable>
          )}
        </Card>

        {/* Dates */}
        <Card>
          <Row style={{ gap: 12 }}>
            <Input
              label={t("date", lang)}
              value={date}
              onChangeText={setDate}
              containerStyle={{ flex: 1 }}
              placeholder="YYYY-MM-DD"
            />
            <Input
              label={t("dueDate", lang)}
              value={dueDate}
              onChangeText={setDueDate}
              containerStyle={{ flex: 1 }}
              placeholder="YYYY-MM-DD"
            />
          </Row>
        </Card>

        {/* Currency */}
        <Card>
          <SectionLabel rtl={rtl}>{t("currency", lang)}</SectionLabel>
          <Row style={{ gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            {data.settings.currencies.map((cur) => (
              <Chip
                key={cur.code}
                label={`${cur.code} ${cur.symbol}`}
                selected={currency === cur.code}
                onPress={() => {
                  setCurrency(cur.code);
                  const r = data.settings.currencies.find((x) => x.code === cur.code)?.rate ?? 1;
                  setFxRate(String(r));
                }}
              />
            ))}
          </Row>
          {currency !== data.settings.baseCurrency ? (
            <Input
              label={`${t("exchangeRate", lang)} (1 ${currency} = X ${data.settings.baseCurrency})`}
              value={fxRate}
              onChangeText={setFxRate}
              keyboardType="numeric"
            />
          ) : null}
        </Card>

        {/* Items */}
        <Card padded={false}>
          <View style={{ padding: 14 }}>
            <Row style={{ justifyContent: "space-between" }}>
              <SectionLabel>{t("items", lang)}</SectionLabel>
              <Pressable onPress={addItem}>
                <Text style={{ color: c.primary, fontWeight: "700", fontSize: 13 }}>
                  + {t("addItem", lang)}
                </Text>
              </Pressable>
            </Row>
          </View>
          {items.map((it, idx) => (
            <View
              key={it.id}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                borderTopColor: c.border,
                gap: 8,
              }}
            >
              <Row style={{ gap: 8 }}>
                <Input
                  placeholder={t("itemName", lang)}
                  value={it.name}
                  onChangeText={(v) => updateItem(it.id, { name: v })}
                  containerStyle={{ flex: 1 }}
                />
                <Pressable
                  onPress={() => removeItem(it.id)}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: c.muted,
                    alignItems: "center",
                    justifyContent: "center",
                    marginTop: 2,
                  }}
                >
                  <Feather name="trash-2" size={16} color={c.destructive} />
                </Pressable>
              </Row>
              <Row style={{ gap: 8 }}>
                <Input
                  label={t("qty", lang)}
                  value={String(it.qty)}
                  onChangeText={(v) => updateItem(it.id, { qty: parseFloat(v) || 0 })}
                  keyboardType="numeric"
                  containerStyle={{ flex: 1 }}
                />
                <Input
                  label={t("price", lang)}
                  value={String(it.price)}
                  onChangeText={(v) => updateItem(it.id, { price: parseFloat(v) || 0 })}
                  keyboardType="numeric"
                  containerStyle={{ flex: 1.4 }}
                />
                <Input
                  label={t("tax", lang)}
                  value={String(it.taxRate)}
                  onChangeText={(v) => updateItem(it.id, { taxRate: parseFloat(v) || 0 })}
                  keyboardType="numeric"
                  containerStyle={{ flex: 1 }}
                />
              </Row>
              <Row style={{ justifyContent: "flex-end" }}>
                <Text style={{ color: c.mutedForeground, fontSize: 12 }}>
                  Line:{" "}
                </Text>
                <Text style={{ color: c.foreground, fontWeight: "700", fontSize: 13 }}>
                  {fmtMoney(
                    Math.max(0, it.qty * it.price - (it.discount || 0)) *
                      (1 + (it.taxRate || 0) / 100),
                    currency,
                    data.settings.currencies,
                  )}
                </Text>
              </Row>
            </View>
          ))}
        </Card>

        <Card>
          <Input
            label={`${t("discount", lang)} (${currency})`}
            value={discount}
            onChangeText={setDiscount}
            keyboardType="numeric"
          />
          <View style={{ height: 12 }} />
          <Input
            label={t("notes", lang)}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            style={{ minHeight: 80 }}
          />
        </Card>

        <Card>
          <Row style={{ justifyContent: "space-between" }}>
            <Text style={{ color: c.mutedForeground, fontSize: 13 }}>
              {t("subtotal", lang)}
            </Text>
            <Text style={{ color: c.foreground, fontWeight: "600" }}>
              {fmtMoney(totals.subtotal, currency, data.settings.currencies)}
            </Text>
          </Row>
          <Row style={{ justifyContent: "space-between", marginTop: 6 }}>
            <Text style={{ color: c.mutedForeground, fontSize: 13 }}>
              {data.settings.taxLabel}
            </Text>
            <Text style={{ color: c.foreground, fontWeight: "600" }}>
              {fmtMoney(totals.taxTotal, currency, data.settings.currencies)}
            </Text>
          </Row>
          <View style={{ height: 1, backgroundColor: c.border, marginVertical: 10 }} />
          <Row style={{ justifyContent: "space-between" }}>
            <Text style={{ color: c.foreground, fontWeight: "800", fontSize: 16 }}>
              {t("total", lang)}
            </Text>
            <Text style={{ color: c.primary, fontWeight: "800", fontSize: 18 }}>
              {fmtMoney(totals.total, currency, data.settings.currencies)}
            </Text>
          </Row>
          {currency !== data.settings.baseCurrency ? (
            <Text style={{ color: c.mutedForeground, fontSize: 12, textAlign: "right", marginTop: 4 }}>
              ≈ {fmtMoney(totals.total * (parseFloat(fxRate) || 1), data.settings.baseCurrency, data.settings.currencies)}
            </Text>
          ) : null}
        </Card>

        <Button
          title={t("save", lang)}
          icon="check"
          onPress={onSave}
          loading={busy}
          disabled={!contactId || items.every((i) => !i.name.trim())}
          size="lg"
        />
      </KeyboardAwareScrollView>

      {/* Contact picker */}
      <PickerModal
        visible={showContactPicker}
        title={contactRole === "customer" ? t("customers", lang) : t("suppliers", lang)}
        onClose={() => setShowContactPicker(false)}
        options={filteredContacts.map((c2) => ({
          key: c2.id,
          label: c2.name,
          subtitle: c2.email ?? c2.phone ?? c2.currency,
        }))}
        onSelect={(k) => {
          setContactId(k);
          setShowContactPicker(false);
        }}
      />

      {/* Linked picker */}
      <PickerModal
        visible={showLinkedPicker}
        title="Source Invoice"
        onClose={() => setShowLinkedPicker(false)}
        options={linkableInvoices.map((i) => ({
          key: i.id,
          label: `${i.number} · ${data.contacts.find((c2) => c2.id === i.contactId)?.name ?? ""}`,
          subtitle: fmtMoney(i.total, i.currency, data.settings.currencies),
        }))}
        onSelect={(k) => {
          loadFromLinked(k);
          setShowLinkedPicker(false);
        }}
      />
    </View>
  );
}

function PickerModal({
  visible,
  title,
  onClose,
  options,
  onSelect,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  options: { key: string; label: string; subtitle?: string }[];
  onSelect: (key: string) => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            backgroundColor: c.background,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingTop: 16,
            paddingBottom: insets.bottom + 16,
            maxHeight: "75%",
          }}
        >
          <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
            <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "800" }}>
              {title}
            </Text>
          </View>
          <ScrollView>
            {options.length === 0 ? (
              <View style={{ padding: 20 }}>
                <EmptyState icon="inbox" title="Nothing to show" />
              </View>
            ) : (
              options.map((opt) => (
                <Pressable
                  key={opt.key}
                  onPress={() => onSelect(opt.key)}
                  style={({ pressed }) => ({
                    paddingHorizontal: 20,
                    paddingVertical: 14,
                    backgroundColor: pressed ? c.muted : "transparent",
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: c.border,
                  })}
                >
                  <Text style={{ color: c.foreground, fontWeight: "600", fontSize: 15 }}>
                    {opt.label}
                  </Text>
                  {opt.subtitle ? (
                    <Text style={{ color: c.mutedForeground, fontSize: 12, marginTop: 2 }}>
                      {opt.subtitle}
                    </Text>
                  ) : null}
                </Pressable>
              ))
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
