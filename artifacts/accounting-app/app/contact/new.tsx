import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Card, Chip, Input, Row, SectionLabel } from "@/components/UI";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { uid } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { ContactType } from "@/lib/types";

export default function NewContactScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ type?: string }>();
  const { data, saveContact } = useApp();
  const lang = data.settings.language;
  const rtl = lang === "ar";

  const [type, setType] = useState<ContactType>(
    (params.type as ContactType) || "customer",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [taxId, setTaxId] = useState("");
  const [currency, setCurrency] = useState(data.settings.baseCurrency);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 14 }}
      >
        <Card>
          <SectionLabel rtl={rtl}>{t("type", lang)}</SectionLabel>
          <Row style={{ gap: 8 }}>
            <Chip label={t("customer", lang)} selected={type === "customer"} onPress={() => setType("customer")} />
            <Chip label={t("supplier", lang)} selected={type === "supplier"} onPress={() => setType("supplier")} />
          </Row>
        </Card>

        <Card>
          <View style={{ gap: 12 }}>
            <Input label={t("name", lang)} value={name} onChangeText={setName} rtl={rtl} />
            <Input label={t("email", lang)} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" rtl={rtl} />
            <Input label={t("phone", lang)} value={phone} onChangeText={setPhone} keyboardType="phone-pad" rtl={rtl} />
            <Input label="Tax ID" value={taxId} onChangeText={setTaxId} rtl={rtl} />
            <Input label="Address" value={address} onChangeText={setAddress} rtl={rtl} />
          </View>
        </Card>

        <Card>
          <SectionLabel rtl={rtl}>{t("currency", lang)}</SectionLabel>
          <Row style={{ gap: 8, flexWrap: "wrap" }}>
            {data.settings.currencies.map((cur) => (
              <Chip
                key={cur.code}
                label={`${cur.code} ${cur.symbol}`}
                selected={currency === cur.code}
                onPress={() => setCurrency(cur.code)}
              />
            ))}
          </Row>
        </Card>

        <Button
          title={t("save", lang)}
          icon="check"
          size="lg"
          disabled={!name.trim()}
          onPress={async () => {
            await saveContact({
              id: uid(),
              type,
              name: name.trim(),
              email: email.trim() || undefined,
              phone: phone.trim() || undefined,
              taxId: taxId.trim() || undefined,
              address: address.trim() || undefined,
              currency,
              openingBalance: 0,
            });
            router.back();
          }}
        />
      </ScrollView>
    </View>
  );
}
