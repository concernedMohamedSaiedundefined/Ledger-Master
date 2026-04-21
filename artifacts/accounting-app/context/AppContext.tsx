import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  buildJournalForInvoice,
  buildJournalForPayment,
  computeInvoiceTotals,
  invoicePaidAmount,
  invoiceStatus,
  nextInvoiceNumber,
} from "@/lib/accounting";
import { uid } from "@/lib/format";
import { initialData } from "@/lib/seed";
import type {
  AppData,
  Contact,
  Invoice,
  InvoiceItem,
  JournalEntry,
  JournalLine,
  Payment,
  Settings,
} from "@/lib/types";

const STORAGE_KEY = "ledger.app.data.v1";

interface CreateInvoiceInput {
  type: Invoice["type"];
  contactId: string;
  date: string;
  dueDate: string;
  currency: string;
  fxRate: number;
  items: InvoiceItem[];
  discount: number;
  notes?: string;
  linkedInvoiceId?: string;
}

interface AppCtx {
  data: AppData;
  loading: boolean;
  // contacts
  saveContact: (c: Contact) => Promise<void>;
  deleteContact: (id: string) => Promise<void>;
  // invoices
  createInvoice: (input: CreateInvoiceInput) => Promise<Invoice>;
  updateInvoice: (id: string, input: CreateInvoiceInput) => Promise<Invoice>;
  deleteInvoice: (id: string) => Promise<void>;
  convertProforma: (proformaId: string) => Promise<Invoice>;
  // payments
  recordPayment: (
    invoiceId: string,
    amount: number,
    method: Payment["method"],
    date: string,
    note?: string,
  ) => Promise<void>;
  // journals
  saveJournal: (j: {
    id?: string;
    date: string;
    description: string;
    currency: string;
    fxRate: number;
    lines: JournalLine[];
  }) => Promise<JournalEntry>;
  deleteJournal: (id: string) => Promise<void>;
  // settings
  updateSettings: (s: Partial<Settings>) => Promise<void>;
  resetData: () => Promise<void>;
  // helpers
  paid: (invoiceId: string) => number;
  statusOf: (invoice: Invoice) => Invoice["status"];
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(initialData);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as AppData;
          // light merge to ensure new fields exist
          setData({ ...initialData, ...parsed });
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const persist = useCallback(async (next: AppData) => {
    setData(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const saveContact = useCallback(
    async (c: Contact) => {
      const exists = data.contacts.some((x) => x.id === c.id);
      const contacts = exists
        ? data.contacts.map((x) => (x.id === c.id ? c : x))
        : [...data.contacts, c];
      await persist({ ...data, contacts });
    },
    [data, persist],
  );

  const deleteContact = useCallback(
    async (id: string) => {
      await persist({
        ...data,
        contacts: data.contacts.filter((c) => c.id !== id),
      });
    },
    [data, persist],
  );

  const buildInvoiceFrom = useCallback(
    (
      input: CreateInvoiceInput,
      existing?: Invoice,
    ): Invoice => {
      const totals = computeInvoiceTotals(input.items, input.discount);
      const number =
        existing?.number ??
        nextInvoiceNumber(input.type, data.counters[input.type]);
      const id = existing?.id ?? uid();
      return {
        id,
        number,
        type: input.type,
        date: input.date,
        dueDate: input.dueDate,
        contactId: input.contactId,
        currency: input.currency,
        fxRate: input.fxRate,
        items: input.items,
        notes: input.notes,
        discount: input.discount,
        subtotal: totals.subtotal,
        taxTotal: totals.taxTotal,
        total: totals.total,
        status: input.type === "proforma" ? "draft" : "unpaid",
        linkedInvoiceId: input.linkedInvoiceId,
        convertedFromId: existing?.convertedFromId,
      };
    },
    [data.counters],
  );

  const createInvoice = useCallback(
    async (input: CreateInvoiceInput) => {
      const invoice = buildInvoiceFrom(input);
      const counters = {
        ...data.counters,
        [input.type]: data.counters[input.type] + 1,
      };
      const journals = [...data.journals];
      const j = buildJournalForInvoice(invoice, data.accounts);
      if (j) journals.push(j);
      await persist({
        ...data,
        invoices: [...data.invoices, invoice],
        journals,
        counters,
      });
      return invoice;
    },
    [buildInvoiceFrom, data, persist],
  );

  const updateInvoice = useCallback(
    async (id: string, input: CreateInvoiceInput) => {
      const existing = data.invoices.find((i) => i.id === id);
      if (!existing) throw new Error("Invoice not found");
      const next = buildInvoiceFrom(input, existing);
      // preserve status based on payments
      const paidSum = invoicePaidAmount(id, data.payments);
      next.status =
        next.type === "proforma"
          ? "draft"
          : paidSum <= 0
          ? "unpaid"
          : paidSum + 0.001 >= next.total
          ? "paid"
          : "partial";
      // rebuild journals: remove existing invoice journal, add new
      const journals = data.journals.filter(
        (j) => !(j.refType === "invoice" && j.refId === id),
      );
      const j = buildJournalForInvoice(next, data.accounts);
      if (j) journals.push(j);
      await persist({
        ...data,
        invoices: data.invoices.map((i) => (i.id === id ? next : i)),
        journals,
      });
      return next;
    },
    [buildInvoiceFrom, data, persist],
  );

  const deleteInvoice = useCallback(
    async (id: string) => {
      await persist({
        ...data,
        invoices: data.invoices.filter((i) => i.id !== id),
        payments: data.payments.filter((p) => p.invoiceId !== id),
        journals: data.journals.filter(
          (j) =>
            !(j.refType === "invoice" && j.refId === id) &&
            !(
              j.refType === "payment" &&
              j.refId &&
              data.payments.some(
                (p) => p.id === j.refId && p.invoiceId === id,
              )
            ),
        ),
      });
    },
    [data, persist],
  );

  const convertProforma = useCallback(
    async (proformaId: string) => {
      const pf = data.invoices.find((i) => i.id === proformaId);
      if (!pf || pf.type !== "proforma") throw new Error("Not a proforma");
      const sales = buildInvoiceFrom({
        type: "sales",
        contactId: pf.contactId,
        date: new Date().toISOString().slice(0, 10),
        dueDate: pf.dueDate,
        currency: pf.currency,
        fxRate: pf.fxRate,
        items: pf.items.map((it) => ({ ...it, id: uid() })),
        discount: pf.discount,
        notes: pf.notes,
      });
      sales.convertedFromId = pf.id;
      const counters = {
        ...data.counters,
        sales: data.counters.sales + 1,
      };
      const journals = [...data.journals];
      const j = buildJournalForInvoice(sales, data.accounts);
      if (j) journals.push(j);
      await persist({
        ...data,
        invoices: [...data.invoices, sales],
        journals,
        counters,
      });
      return sales;
    },
    [buildInvoiceFrom, data, persist],
  );

  const recordPayment = useCallback(
    async (
      invoiceId: string,
      amount: number,
      method: Payment["method"],
      date: string,
      note?: string,
    ) => {
      const inv = data.invoices.find((i) => i.id === invoiceId);
      if (!inv) throw new Error("Invoice not found");
      if (inv.type === "proforma") throw new Error("Cannot pay a proforma");
      const payment: Payment = {
        id: uid(),
        invoiceId,
        amount,
        method,
        date,
        note,
      };
      const journals = [
        ...data.journals,
        buildJournalForPayment(payment, inv, data.accounts),
      ];
      // recompute status
      const paidSum =
        data.payments
          .filter((p) => p.invoiceId === invoiceId)
          .reduce((s, p) => s + p.amount, 0) + amount;
      const newStatus: Invoice["status"] =
        paidSum + 0.001 >= inv.total
          ? "paid"
          : paidSum <= 0
          ? "unpaid"
          : "partial";
      await persist({
        ...data,
        payments: [...data.payments, payment],
        journals,
        invoices: data.invoices.map((i) =>
          i.id === invoiceId ? { ...i, status: newStatus } : i,
        ),
      });
    },
    [data, persist],
  );

  const saveJournal = useCallback(
    async (j: {
      id?: string;
      date: string;
      description: string;
      currency: string;
      fxRate: number;
      lines: JournalLine[];
    }) => {
      const totalDr = j.lines.reduce((s, l) => s + (l.debit || 0), 0);
      const totalCr = j.lines.reduce((s, l) => s + (l.credit || 0), 0);
      if (Math.abs(totalDr - totalCr) > 0.01)
        throw new Error("Journal entry not balanced");
      const entry: JournalEntry = {
        id: j.id ?? uid(),
        date: j.date,
        refType: "manual",
        description: j.description,
        currency: j.currency,
        fxRate: j.fxRate,
        lines: j.lines.filter((l) => l.debit > 0 || l.credit > 0),
      };
      const journals = j.id
        ? data.journals.map((x) => (x.id === j.id ? entry : x))
        : [...data.journals, entry];
      await persist({ ...data, journals });
      return entry;
    },
    [data, persist],
  );

  const deleteJournal = useCallback(
    async (id: string) => {
      const target = data.journals.find((j) => j.id === id);
      if (!target || target.refType !== "manual")
        throw new Error("Only manual journal entries can be deleted");
      await persist({
        ...data,
        journals: data.journals.filter((j) => j.id !== id),
      });
    },
    [data, persist],
  );

  const updateSettings = useCallback(
    async (s: Partial<Settings>) => {
      await persist({ ...data, settings: { ...data.settings, ...s } });
    },
    [data, persist],
  );

  const resetData = useCallback(async () => {
    await persist(initialData);
  }, [persist]);

  const paid = useCallback(
    (invoiceId: string) => invoicePaidAmount(invoiceId, data.payments),
    [data.payments],
  );

  const statusOf = useCallback(
    (invoice: Invoice) => invoiceStatus(invoice, data.payments),
    [data.payments],
  );

  const value = useMemo<AppCtx>(
    () => ({
      data,
      loading,
      saveContact,
      deleteContact,
      createInvoice,
      updateInvoice,
      deleteInvoice,
      convertProforma,
      recordPayment,
      saveJournal,
      deleteJournal,
      updateSettings,
      resetData,
      paid,
      statusOf,
    }),
    [
      data,
      loading,
      saveContact,
      deleteContact,
      createInvoice,
      updateInvoice,
      deleteInvoice,
      convertProforma,
      recordPayment,
      saveJournal,
      deleteJournal,
      updateSettings,
      resetData,
      paid,
      statusOf,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

export function useLang() {
  const { data } = useApp();
  return data.settings.language;
}
