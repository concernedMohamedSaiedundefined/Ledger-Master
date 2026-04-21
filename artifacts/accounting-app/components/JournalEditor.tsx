import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { Button, Card, Chip, EmptyState, Input, Pill, Row, SectionLabel } from "@/components/UI";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { fmtMoney, todayISO, uid } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Account, JournalLine } from "@/lib/types";

interface DraftLine {
  id: string;
  accountId?: string;
  debit: string;
  credit: string;
}

export default function JournalEditor({
  mode,
  journalId,
}: {
  mode: "create" | "edit";
  journalId?: string;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data, saveJournal } = useApp();
  const lang = data.settings.language;
  const rtl = lang === "ar";

  const existing = journalId ? data.journals.find((j) => j.id === journalId) : undefined;
  const isManual = !existing || existing.refType === "manual";

  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [description, setDescription] = useState(existing?.description ?? "");
  const [currency, setCurrency] = useState(
    existing?.currency ?? data.settings.baseCurrency,
  );
  const [fxRate, setFxRate] = useState(String(existing?.fxRate ?? 1));
  const [lines, setLines] = useState<DraftLine[]>(
    existing?.lines.length
      ? existing.lines.map((l) => ({
          id: uid(),
          accountId: l.accountId,
          debit: l.debit ? String(l.debit) : "",
          credit: l.credit ? String(l.credit) : "",
        }))
      : [
          { id: uid(), accountId: undefined, debit: "", credit: "" },
          { id: uid(), accountId: undefined, debit: "", credit: "" },
        ],
  );
  const [pickerLineId, setPickerLineId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totals = useMemo(() => {
    let d = 0;
    let cr = 0;
    for (const l of lines) {
      d += parseFloat(l.debit) || 0;
      cr += parseFloat(l.credit) || 0;
    }
    return { debit: d, credit: cr, diff: d - cr };
  }, [lines]);

  function update(id: string, patch: Partial<DraftLine>) {
    setLines((arr) => arr.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }
  function addLine() {
    setLines((arr) => [...arr, { id: uid(), accountId: undefined, debit: "", credit: "" }]);
  }
  function removeLine(id: string) {
    setLines((arr) => (arr.length > 2 ? arr.filter((l) => l.id !== id) : arr));
  }

  const balanced = Math.abs(totals.diff) < 0.01 && totals.debit > 0;

  async function onSave() {
    if (!balanced) {
      setError(t("notBalanced", lang));
      return;
    }
    if (!description.trim()) {
      setError("Description is required");
      return;
    }
    const cleanLines: JournalLine[] = lines
      .filter((l) => l.accountId && (parseFloat(l.debit) > 0 || parseFloat(l.credit) > 0))
      .map((l) => ({
        accountId: l.accountId!,
        debit: parseFloat(l.debit) || 0,
        credit: parseFloat(l.credit) || 0,
      }));
    if (cleanLines.length < 2) {
      setError("At least two lines are required");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const entry = await saveJournal({
        id: existing?.id,
        date,
        description: description.trim(),
        currency,
        fxRate: parseFloat(fxRate) || 1,
        lines: cleanLines,
      });
      router.replace({ pathname: "/journal/[id]", params: { id: entry.id } });
    } catch (e: any) {
      setError(e?.message ?? "Failed to save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAwareScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 14 }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={20}
      >
        {!isManual ? (
          <Card>
            <Pill label="Auto-generated · read only" tone="warning" />
            <Text style={{ color: c.mutedForeground, fontSize: 13, marginTop: 8 }}>
              This entry was created automatically from a source document and cannot be edited here.
            </Text>
          </Card>
        ) : null}

        <Card>
          <Row style={{ gap: 12 }}>
            <Input
              label={t("date", lang)}
              value={date}
              onChangeText={setDate}
              containerStyle={{ flex: 1 }}
              editable={isManual}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.mutedForeground, fontSize: 12, fontWeight: "600", marginBottom: 6 }}>
                {t("currency", lang)}
              </Text>
              <Pressable
                onPress={() => {}}
                style={{
                  backgroundColor: c.muted,
                  borderRadius: 12,
                  padding: 14,
                }}
              >
                <Text style={{ color: c.foreground, fontWeight: "700" }}>{currency}</Text>
              </Pressable>
            </View>
          </Row>
          <View style={{ height: 12 }} />
          <Row style={{ gap: 8, flexWrap: "wrap" }}>
            {data.settings.currencies.map((cur) => (
              <Chip
                key={cur.code}
                label={`${cur.code} ${cur.symbol}`}
                selected={currency === cur.code}
                onPress={() => {
                  if (!isManual) return;
                  setCurrency(cur.code);
                  setFxRate(String(cur.rate));
                }}
              />
            ))}
          </Row>
          <View style={{ height: 12 }} />
          <Input
            label={t("description", lang)}
            value={description}
            onChangeText={setDescription}
            placeholder="e.g. Owner capital deposit"
            editable={isManual}
            rtl={rtl}
          />
        </Card>

        <Card padded={false}>
          <View style={{ padding: 14 }}>
            <Row style={{ justifyContent: "space-between" }}>
              <SectionLabel>Lines</SectionLabel>
              {isManual ? (
                <Pressable onPress={addLine}>
                  <Text style={{ color: c.primary, fontWeight: "700", fontSize: 13 }}>
                    + Add line
                  </Text>
                </Pressable>
              ) : null}
            </Row>
          </View>
          {lines.map((l, idx) => {
            const acct = data.accounts.find((a) => a.id === l.accountId);
            return (
              <View
                key={l.id}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                  borderTopColor: c.border,
                  gap: 8,
                }}
              >
                <Pressable
                  onPress={() => isManual && setPickerLineId(l.id)}
                  style={{
                    backgroundColor: c.muted,
                    borderRadius: 12,
                    padding: 12,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <Text
                    style={{
                      color: acct ? c.foreground : c.mutedForeground,
                      fontWeight: acct ? "700" : "400",
                      flex: 1,
                    }}
                    numberOfLines={1}
                  >
                    {acct ? `${acct.code} · ${acct.name}` : t("selectAccount", lang)}
                  </Text>
                  {isManual ? <Feather name="chevron-down" size={16} color={c.mutedForeground} /> : null}
                </Pressable>
                <Row style={{ gap: 8 }}>
                  <Input
                    label={t("debit", lang)}
                    value={l.debit}
                    onChangeText={(v) =>
                      update(l.id, { debit: v, credit: v ? "" : l.credit })
                    }
                    keyboardType="numeric"
                    containerStyle={{ flex: 1 }}
                    editable={isManual}
                  />
                  <Input
                    label={t("credit", lang)}
                    value={l.credit}
                    onChangeText={(v) =>
                      update(l.id, { credit: v, debit: v ? "" : l.debit })
                    }
                    keyboardType="numeric"
                    containerStyle={{ flex: 1 }}
                    editable={isManual}
                  />
                  {isManual ? (
                    <Pressable
                      onPress={() => removeLine(l.id)}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 12,
                        backgroundColor: c.muted,
                        alignItems: "center",
                        justifyContent: "center",
                        marginTop: 22,
                      }}
                    >
                      <Feather name="x" size={16} color={c.destructive} />
                    </Pressable>
                  ) : null}
                </Row>
              </View>
            );
          })}
        </Card>

        <Card>
          <Row style={{ justifyContent: "space-between" }}>
            <Text style={{ color: c.mutedForeground, fontSize: 13 }}>{t("debit", lang)}</Text>
            <Text style={{ color: c.foreground, fontWeight: "700" }}>
              {fmtMoney(totals.debit, currency, data.settings.currencies)}
            </Text>
          </Row>
          <Row style={{ justifyContent: "space-between", marginTop: 6 }}>
            <Text style={{ color: c.mutedForeground, fontSize: 13 }}>{t("credit", lang)}</Text>
            <Text style={{ color: c.foreground, fontWeight: "700" }}>
              {fmtMoney(totals.credit, currency, data.settings.currencies)}
            </Text>
          </Row>
          <View style={{ height: 1, backgroundColor: c.border, marginVertical: 10 }} />
          <Row style={{ justifyContent: "space-between" }}>
            <Text style={{ color: c.foreground, fontWeight: "800", fontSize: 15 }}>
              {t("difference", lang)}
            </Text>
            <Text
              style={{
                color: balanced ? c.primary : c.destructive,
                fontWeight: "800",
                fontSize: 16,
              }}
            >
              {fmtMoney(totals.diff, currency, data.settings.currencies)}
            </Text>
          </Row>
        </Card>

        {error ? (
          <Text style={{ color: c.destructive, fontSize: 13, textAlign: "center" }}>
            {error}
          </Text>
        ) : null}

        {isManual ? (
          <Button
            title={t("save", lang)}
            icon="check"
            size="lg"
            disabled={!balanced || !description.trim()}
            loading={busy}
            onPress={onSave}
          />
        ) : null}
      </KeyboardAwareScrollView>

      <AccountPicker
        visible={!!pickerLineId}
        accounts={data.accounts}
        lang={lang}
        onClose={() => setPickerLineId(null)}
        onSelect={(acct) => {
          if (pickerLineId) update(pickerLineId, { accountId: acct.id });
          setPickerLineId(null);
        }}
      />
    </View>
  );
}

function AccountPicker({
  visible,
  accounts,
  lang,
  onClose,
  onSelect,
}: {
  visible: boolean;
  accounts: Account[];
  lang: "en" | "ar";
  onClose: () => void;
  onSelect: (a: Account) => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const filtered = accounts.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.code.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q) ||
      (a.nameAr ?? "").toLowerCase().includes(q)
    );
  });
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
            maxHeight: "80%",
          }}
        >
          <View style={{ paddingHorizontal: 20, gap: 12, paddingBottom: 8 }}>
            <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "800" }}>
              {t("selectAccount", lang)}
            </Text>
            <Input value={search} onChangeText={setSearch} placeholder={t("search", lang)} />
          </View>
          <ScrollView>
            {filtered.length === 0 ? (
              <View style={{ padding: 20 }}>
                <EmptyState icon="inbox" title={t("noResults", lang)} />
              </View>
            ) : (
              filtered.map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => onSelect(a)}
                  style={({ pressed }) => ({
                    paddingHorizontal: 20,
                    paddingVertical: 14,
                    backgroundColor: pressed ? c.muted : "transparent",
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: c.border,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  })}
                >
                  <Text style={{ color: c.mutedForeground, width: 56, fontSize: 12, fontWeight: "700" }}>
                    {a.code}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.foreground, fontWeight: "600", fontSize: 14 }}>
                      {lang === "ar" && a.nameAr ? a.nameAr : a.name}
                    </Text>
                    <Text style={{ color: c.mutedForeground, fontSize: 11 }}>{a.type}</Text>
                  </View>
                </Pressable>
              ))
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
