import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import React from "react";

import InvoiceEditor from "@/components/InvoiceEditor";
import type { InvoiceType } from "@/lib/types";

export default function NewInvoiceScreen() {
  const params = useLocalSearchParams<{ type?: string; contactId?: string }>();
  const type = (params.type as InvoiceType) || "sales";
  return <InvoiceEditor mode="create" initialType={type} initialContactId={params.contactId} />;
}
