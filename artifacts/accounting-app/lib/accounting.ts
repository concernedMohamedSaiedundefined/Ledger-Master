import { SYS } from "./seed";
import type {
  Account,
  AppData,
  Contact,
  Invoice,
  InvoiceItem,
  JournalEntry,
  Payment,
} from "./types";
import { uid } from "./format";

export interface Totals {
  subtotal: number;
  taxTotal: number;
  discountTotal: number;
  total: number;
}

export function computeItemTotals(item: InvoiceItem): {
  net: number;
  tax: number;
  total: number;
} {
  const gross = item.qty * item.price;
  const afterDiscount = gross - (item.discount || 0);
  const net = Math.max(0, afterDiscount);
  const tax = net * ((item.taxRate || 0) / 100);
  return { net, tax, total: net + tax };
}

export function computeInvoiceTotals(
  items: InvoiceItem[],
  invoiceDiscount = 0,
): Totals {
  let subtotal = 0;
  let taxTotal = 0;
  let lineDiscount = 0;
  for (const it of items) {
    const { net, tax } = computeItemTotals(it);
    subtotal += net;
    taxTotal += tax;
    lineDiscount += it.discount || 0;
  }
  const total = Math.max(0, subtotal + taxTotal - invoiceDiscount);
  return {
    subtotal,
    taxTotal,
    discountTotal: lineDiscount + invoiceDiscount,
    total,
  };
}

function findSystem(accounts: Account[], system: string): string {
  const a = accounts.find((x) => x.system === system);
  if (!a) throw new Error(`Missing system account ${system}`);
  return a.id;
}

export function buildJournalForInvoice(
  invoice: Invoice,
  accounts: Account[],
): JournalEntry | null {
  if (invoice.type === "proforma") return null;
  const lines: JournalEntry["lines"] = [];
  const arId = findSystem(accounts, SYS.AR);
  const apId = findSystem(accounts, SYS.AP);
  const salesId = findSystem(accounts, SYS.SALES);
  const salesReturnId = findSystem(accounts, SYS.SALES_RETURN);
  const purchasesId = findSystem(accounts, SYS.PURCHASES);
  const purchaseReturnId = findSystem(accounts, SYS.PURCHASE_RETURN);
  const taxOutId = findSystem(accounts, SYS.TAX_OUT);
  const taxInId = findSystem(accounts, SYS.TAX_IN);

  const sub = invoice.subtotal;
  const tax = invoice.taxTotal;
  const total = invoice.total;

  if (invoice.type === "sales") {
    lines.push({ accountId: arId, debit: total, credit: 0 });
    lines.push({ accountId: salesId, debit: 0, credit: sub });
    if (tax) lines.push({ accountId: taxOutId, debit: 0, credit: tax });
  } else if (invoice.type === "purchase") {
    lines.push({ accountId: purchasesId, debit: sub, credit: 0 });
    if (tax) lines.push({ accountId: taxInId, debit: tax, credit: 0 });
    lines.push({ accountId: apId, debit: 0, credit: total });
  } else if (invoice.type === "sales_return") {
    lines.push({ accountId: salesReturnId, debit: sub, credit: 0 });
    if (tax) lines.push({ accountId: taxOutId, debit: tax, credit: 0 });
    lines.push({ accountId: arId, debit: 0, credit: total });
  } else if (invoice.type === "purchase_return") {
    lines.push({ accountId: apId, debit: total, credit: 0 });
    lines.push({ accountId: purchaseReturnId, debit: 0, credit: sub });
    if (tax) lines.push({ accountId: taxInId, debit: 0, credit: tax });
  }

  return {
    id: uid(),
    date: invoice.date,
    refType: "invoice",
    refId: invoice.id,
    description: `${invoice.type.toUpperCase()} ${invoice.number}`,
    currency: invoice.currency,
    fxRate: invoice.fxRate,
    lines,
  };
}

export function buildJournalForPayment(
  payment: Payment,
  invoice: Invoice,
  accounts: Account[],
): JournalEntry {
  const arId = findSystem(accounts, SYS.AR);
  const apId = findSystem(accounts, SYS.AP);
  const cashId = findSystem(accounts, SYS.CASH);
  const bankId = findSystem(accounts, SYS.BANK);
  const cashAcct =
    payment.method === "cash" ? cashId : bankId;
  const lines: JournalEntry["lines"] = [];

  if (invoice.type === "sales" || invoice.type === "sales_return") {
    if (invoice.type === "sales") {
      lines.push({ accountId: cashAcct, debit: payment.amount, credit: 0 });
      lines.push({ accountId: arId, debit: 0, credit: payment.amount });
    } else {
      // refund customer
      lines.push({ accountId: arId, debit: payment.amount, credit: 0 });
      lines.push({ accountId: cashAcct, debit: 0, credit: payment.amount });
    }
  } else {
    if (invoice.type === "purchase") {
      lines.push({ accountId: apId, debit: payment.amount, credit: 0 });
      lines.push({ accountId: cashAcct, debit: 0, credit: payment.amount });
    } else {
      // purchase_return: receive cash from supplier
      lines.push({ accountId: cashAcct, debit: payment.amount, credit: 0 });
      lines.push({ accountId: apId, debit: 0, credit: payment.amount });
    }
  }

  return {
    id: uid(),
    date: payment.date,
    refType: "payment",
    refId: payment.id,
    description: `Payment for ${invoice.number}`,
    currency: invoice.currency,
    fxRate: invoice.fxRate,
    lines,
  };
}

export function invoicePaidAmount(
  invoiceId: string,
  payments: Payment[],
): number {
  return payments
    .filter((p) => p.invoiceId === invoiceId)
    .reduce((s, p) => s + p.amount, 0);
}

export function invoiceStatus(
  invoice: Invoice,
  payments: Payment[],
): Invoice["status"] {
  if (invoice.type === "proforma") return "draft";
  const paid = invoicePaidAmount(invoice.id, payments);
  if (paid <= 0) return "unpaid";
  if (paid + 0.001 >= invoice.total) return "paid";
  return "partial";
}

export function contactBalance(
  contact: Contact,
  data: AppData,
): number {
  // Positive = they owe us (customer), or we owe them (supplier)
  const sign =
    contact.type === "customer" ? 1 : 1; // we just compute outstanding amount magnitude
  let bal = contact.openingBalance || 0;
  for (const inv of data.invoices) {
    if (inv.contactId !== contact.id) continue;
    if (inv.type === "proforma") continue;
    const paid = invoicePaidAmount(inv.id, data.payments);
    const outstanding = inv.total - paid;
    if (contact.type === "customer") {
      if (inv.type === "sales") bal += outstanding;
      if (inv.type === "sales_return") bal -= outstanding;
    } else {
      if (inv.type === "purchase") bal += outstanding;
      if (inv.type === "purchase_return") bal -= outstanding;
    }
  }
  return bal * sign;
}

export interface AgingBuckets {
  current: number;
  d30: number;
  d60: number;
  d90: number;
  d90plus: number;
  total: number;
}

export function agingFor(
  contactType: "customer" | "supplier",
  data: AppData,
): { contact: Contact; buckets: AgingBuckets }[] {
  const today = new Date();
  const result: { contact: Contact; buckets: AgingBuckets }[] = [];
  const contacts = data.contacts.filter((c) => c.type === contactType);
  for (const c of contacts) {
    const buckets: AgingBuckets = {
      current: 0,
      d30: 0,
      d60: 0,
      d90: 0,
      d90plus: 0,
      total: 0,
    };
    const relevant = data.invoices.filter(
      (i) =>
        i.contactId === c.id &&
        i.type === (contactType === "customer" ? "sales" : "purchase"),
    );
    for (const inv of relevant) {
      const paid = invoicePaidAmount(inv.id, data.payments);
      const outstanding = inv.total - paid;
      if (outstanding <= 0.001) continue;
      const due = new Date(inv.dueDate);
      const overdue = Math.floor(
        (today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24),
      );
      if (overdue <= 0) buckets.current += outstanding;
      else if (overdue <= 30) buckets.d30 += outstanding;
      else if (overdue <= 60) buckets.d60 += outstanding;
      else if (overdue <= 90) buckets.d90 += outstanding;
      else buckets.d90plus += outstanding;
      buckets.total += outstanding;
    }
    if (buckets.total > 0.001) result.push({ contact: c, buckets });
  }
  return result;
}

export interface LedgerRow {
  date: string;
  description: string;
  refType: JournalEntry["refType"];
  refId?: string;
  journalId: string;
  debit: number;
  credit: number;
  balance: number;
}

export function ledgerFor(
  accountId: string,
  data: AppData,
  opts?: { from?: string; to?: string },
): { rows: LedgerRow[]; totals: { debit: number; credit: number; balance: number } } {
  const account = data.accounts.find((a) => a.id === accountId);
  const rows: LedgerRow[] = [];
  const sorted = [...data.journals].sort((a, b) =>
    a.date === b.date ? a.id.localeCompare(b.id) : a.date < b.date ? -1 : 1,
  );
  let balance = 0;
  // For asset/expense, debit increases balance. For liability/equity/revenue, credit increases.
  const debitNature =
    account?.type === "asset" || account?.type === "expense";
  let totalDebit = 0;
  let totalCredit = 0;
  for (const j of sorted) {
    if (opts?.from && j.date < opts.from) continue;
    if (opts?.to && j.date > opts.to) continue;
    for (const l of j.lines) {
      if (l.accountId !== accountId) continue;
      const delta = debitNature ? l.debit - l.credit : l.credit - l.debit;
      balance += delta;
      totalDebit += l.debit;
      totalCredit += l.credit;
      rows.push({
        date: j.date,
        description: j.description,
        refType: j.refType,
        refId: j.refId,
        journalId: j.id,
        debit: l.debit,
        credit: l.credit,
        balance,
      });
    }
  }
  return { rows, totals: { debit: totalDebit, credit: totalCredit, balance } };
}

export function trialBalance(data: AppData): {
  account: Account;
  debit: number;
  credit: number;
}[] {
  const map = new Map<string, { debit: number; credit: number }>();
  for (const j of data.journals) {
    for (const l of j.lines) {
      const cur = map.get(l.accountId) || { debit: 0, credit: 0 };
      cur.debit += l.debit;
      cur.credit += l.credit;
      map.set(l.accountId, cur);
    }
  }
  return data.accounts
    .map((acc) => {
      const v = map.get(acc.id) || { debit: 0, credit: 0 };
      return { account: acc, debit: v.debit, credit: v.credit };
    })
    .filter((r) => r.debit > 0.001 || r.credit > 0.001);
}

export function nextInvoiceNumber(
  type: Invoice["type"],
  counter: number,
): string {
  const prefix: Record<Invoice["type"], string> = {
    sales: "INV",
    purchase: "BILL",
    sales_return: "CN",
    purchase_return: "DN",
    proforma: "PRO",
  };
  return `${prefix[type]}-${(counter + 1).toString().padStart(5, "0")}`;
}

export function summary(data: AppData) {
  let receivable = 0;
  let payable = 0;
  let revenue = 0;
  let expenses = 0;

  for (const inv of data.invoices) {
    if (inv.type === "proforma") continue;
    const paid = invoicePaidAmount(inv.id, data.payments);
    const outstanding = Math.max(0, inv.total - paid);
    if (inv.type === "sales") {
      receivable += outstanding;
      revenue += inv.subtotal;
    } else if (inv.type === "sales_return") {
      receivable -= outstanding;
      revenue -= inv.subtotal;
    } else if (inv.type === "purchase") {
      payable += outstanding;
      expenses += inv.subtotal;
    } else if (inv.type === "purchase_return") {
      payable -= outstanding;
      expenses -= inv.subtotal;
    }
  }
  return {
    receivable: Math.max(0, receivable),
    payable: Math.max(0, payable),
    revenue,
    expenses,
    net: revenue - expenses,
  };
}
