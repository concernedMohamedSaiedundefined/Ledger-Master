export type ContactType = "customer" | "supplier";

export interface Contact {
  id: string;
  type: ContactType;
  name: string;
  email?: string;
  phone?: string;
  taxId?: string;
  address?: string;
  currency: string;
  openingBalance?: number;
}

export type AccountType =
  | "asset"
  | "liability"
  | "equity"
  | "revenue"
  | "expense";

export interface Account {
  id: string;
  code: string;
  name: string;
  nameAr?: string;
  type: AccountType;
  isControl?: boolean;
  system?: string;
}

export type InvoiceType =
  | "sales"
  | "purchase"
  | "sales_return"
  | "purchase_return"
  | "proforma";

export type InvoiceStatus = "draft" | "unpaid" | "partial" | "paid" | "void";

export interface InvoiceItem {
  id: string;
  name: string;
  qty: number;
  price: number;
  taxRate: number;
  discount: number;
}

export interface Payment {
  id: string;
  invoiceId: string;
  date: string;
  amount: number;
  method: "cash" | "bank" | "card" | "transfer";
  note?: string;
}

export interface Invoice {
  id: string;
  number: string;
  type: InvoiceType;
  date: string;
  dueDate: string;
  contactId: string;
  currency: string;
  fxRate: number;
  items: InvoiceItem[];
  notes?: string;
  discount: number;
  subtotal: number;
  taxTotal: number;
  total: number;
  status: InvoiceStatus;
  linkedInvoiceId?: string;
  convertedFromId?: string;
}

export interface JournalLine {
  accountId: string;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  date: string;
  refType: "invoice" | "payment" | "manual";
  refId?: string;
  description: string;
  currency: string;
  fxRate: number;
  lines: JournalLine[];
}

export interface CurrencyRate {
  code: string;
  symbol: string;
  rate: number; // rate to base currency: 1 unit of code = rate * base
}

export interface Settings {
  baseCurrency: string;
  currencies: CurrencyRate[];
  language: "en" | "ar";
  companyName: string;
  companyAddress: string;
  companyEmail: string;
  companyPhone: string;
  taxLabel: string;
}

export interface AppData {
  contacts: Contact[];
  accounts: Account[];
  invoices: Invoice[];
  payments: Payment[];
  journals: JournalEntry[];
  settings: Settings;
  counters: Record<InvoiceType, number>;
}
