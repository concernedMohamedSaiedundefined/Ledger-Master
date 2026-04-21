import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Card, Chip, Input, Row, SectionLabel } from "@/components/UI";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { t } from "@/lib/i18n";

export default function SettingsScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data, updateSettings, resetData } = useApp();
  const lang = data.settings.language;
  const rtl = lang === "ar";

  const [companyName, setCompanyName] = useState(data.settings.companyName);
  const [companyAddress, setCompanyAddress] = useState(data.settings.companyAddress);
  const [companyEmail, setCompanyEmail] = useState(data.settings.companyEmail);
  const [companyPhone, setCompanyPhone] = useState(data.settings.companyPhone);
  const [taxLabel, setTaxLabel] = useState(data.settings.taxLabel);

  const webPadTop = Platform.OS === "web" ? 67 : insets.top;
  const webPadBottom = Platform.OS === "web" ? 84 + 24 : 100;

  const onReset = () => {
    if (Platform.OS === "web") {
      // eslint-disable-next-line no-alert
      if (confirm("Reset all data?")) resetData();
    } else {
      Alert.alert("Reset all data?", "This will erase all invoices, contacts, and journal entries.", [
        { text: "Cancel", style: "cancel" },
        { text: "Reset", style: "destructive", onPress: () => resetData() },
      ]);
    }
  };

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
        <Text
          style={{
            color: c.foreground,
            fontSize: 28,
            fontWeight: "800",
            letterSpacing: -0.5,
            textAlign: rtl ? "right" : "left",
          }}
        >
          {t("settings", lang)}
        </Text>

        <Card>
          <SectionLabel rtl={rtl}>{t("language", lang)}</SectionLabel>
          <Row style={{ gap: 8 }}>
            <Chip
              label="English"
              selected={lang === "en"}
              onPress={() => updateSettings({ language: "en" })}
            />
            <Chip
              label="العربية"
              selected={lang === "ar"}
              onPress={() => updateSettings({ language: "ar" })}
            />
          </Row>
        </Card>

        <Card>
          <SectionLabel rtl={rtl}>{t("company", lang)}</SectionLabel>
          <View style={{ gap: 10 }}>
            <Input
              label={t("name", lang)}
              value={companyName}
              onChangeText={setCompanyName}
              onBlur={() => updateSettings({ companyName })}
              rtl={rtl}
            />
            <Input
              label={t("email", lang)}
              value={companyEmail}
              onChangeText={setCompanyEmail}
              onBlur={() => updateSettings({ companyEmail })}
              keyboardType="email-address"
              autoCapitalize="none"
              rtl={rtl}
            />
            <Input
              label={t("phone", lang)}
              value={companyPhone}
              onChangeText={setCompanyPhone}
              onBlur={() => updateSettings({ companyPhone })}
              keyboardType="phone-pad"
              rtl={rtl}
            />
            <Input
              label="Address"
              value={companyAddress}
              onChangeText={setCompanyAddress}
              onBlur={() => updateSettings({ companyAddress })}
              rtl={rtl}
            />
            <Input
              label={t("taxLabel", lang)}
              value={taxLabel}
              onChangeText={setTaxLabel}
              onBlur={() => updateSettings({ taxLabel })}
              rtl={rtl}
            />
          </View>
        </Card>

        <Card>
          <SectionLabel rtl={rtl}>{t("baseCurrency", lang)}</SectionLabel>
          <Row style={{ gap: 8, flexWrap: "wrap" }}>
            {data.settings.currencies.map((cur) => (
              <Chip
                key={cur.code}
                label={`${cur.code}  ${cur.symbol}`}
                selected={data.settings.baseCurrency === cur.code}
                onPress={() =>
                  updateSettings({
                    baseCurrency: cur.code,
                    currencies: data.settings.currencies.map((x) => ({
                      ...x,
                      // recompute rates relative to new base
                      rate:
                        x.code === cur.code
                          ? 1
                          : x.rate /
                            (data.settings.currencies.find((y) => y.code === cur.code)?.rate ||
                              1),
                    })),
                  })
                }
              />
            ))}
          </Row>
        </Card>

        <Card>
          <SectionLabel rtl={rtl}>{t("fxRates", lang)}</SectionLabel>
          <Text style={{ color: c.mutedForeground, fontSize: 12, marginBottom: 10 }}>
            1 unit of currency = X {data.settings.baseCurrency}
          </Text>
          {data.settings.currencies.map((cur) => (
            <Row
              key={cur.code}
              style={{
                paddingVertical: 8,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: c.border,
                gap: 12,
              }}
            >
              <Text style={{ width: 64, color: c.foreground, fontWeight: "700" }}>
                {cur.code}
              </Text>
              <Text style={{ width: 24, color: c.mutedForeground }}>{cur.symbol}</Text>
              <View style={{ flex: 1 }}>
                <Input
                  value={String(cur.rate)}
                  onChangeText={(v) => {
                    const num = parseFloat(v) || 0;
                    updateSettings({
                      currencies: data.settings.currencies.map((x) =>
                        x.code === cur.code ? { ...x, rate: num } : x,
                      ),
                    });
                  }}
                  keyboardType="numeric"
                  editable={cur.code !== data.settings.baseCurrency}
                />
              </View>
            </Row>
          ))}
        </Card>

        <Card>
          <SectionLabel rtl={rtl}>Chart of Accounts</SectionLabel>
          {data.accounts.map((acc, idx) => (
            <Row
              key={acc.id}
              style={{
                paddingVertical: 10,
                borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                borderTopColor: c.border,
              }}
            >
              <Text style={{ width: 60, color: c.mutedForeground, fontSize: 12 }}>
                {acc.code}
              </Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.foreground, fontWeight: "600", fontSize: 13 }}>
                  {lang === "ar" && acc.nameAr ? acc.nameAr : acc.name}
                </Text>
                <Text style={{ color: c.mutedForeground, fontSize: 11 }}>
                  {acc.type}
                </Text>
              </View>
              {acc.isControl ? (
                <View
                  style={{
                    backgroundColor: c.accent,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 8,
                  }}
                >
                  <Text style={{ color: c.accentForeground, fontSize: 10, fontWeight: "700" }}>
                    CONTROL
                  </Text>
                </View>
              ) : null}
            </Row>
          ))}
        </Card>

        <Button
          title={t("reset", lang)}
          variant="danger"
          icon="trash-2"
          onPress={onReset}
        />
      </ScrollView>
    </View>
  );
}
