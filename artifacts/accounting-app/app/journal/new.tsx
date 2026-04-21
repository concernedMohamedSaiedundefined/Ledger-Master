import { useLocalSearchParams } from "expo-router";
import React from "react";

import JournalEditor from "@/components/JournalEditor";

export default function NewJournalScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  return <JournalEditor mode={params.id ? "edit" : "create"} journalId={params.id} />;
}
