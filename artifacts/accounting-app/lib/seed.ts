import type { Account, AppData, CurrencyRate } from "./types";

export const SYS = {
  AR: "ACC_RECEIVABLE",
  AP: "ACC_PAYABLE",
  CASH: "CASH",
  BANK: "BANK",
  SALES: "SALES_REV",
  SALES_RETURN: "SALES_RETURNS",
  PURCHASES: "PURCHASES",
  PURCHASE_RETURN: "PURCHASE_RETURNS",
  TAX_OUT: "TAX_PAYABLE",
  TAX_IN: "TAX_INPUT",
  DISCOUNT_GIVEN: "DISCOUNT_GIVEN",
  DISCOUNT_RECEIVED: "DISCOUNT_RECEIVED",
} as const;

export const defaultAccounts: Account[] = [
  { id: "a-1000", code: "1000", name: "Cash", nameAr: "النقدية", type: "asset", system: SYS.CASH },
  { id: "a-1010", code: "1010", name: "Bank", nameAr: "البنك", type: "asset", system: SYS.BANK },
  { id: "a-1100", code: "1100", name: "Accounts Receivable", nameAr: "حسابات العملاء", type: "asset", isControl: true, system: SYS.AR },
  { id: "a-1200", code: "1200", name: "Inventory", nameAr: "المخزون", type: "asset" },
  { id: "a-1300", code: "1300", name: "Input VAT", nameAr: "ضريبة المدخلات", type: "asset", system: SYS.TAX_IN },
  { id: "a-2000", code: "2000", name: "Accounts Payable", nameAr: "حسابات الموردين", type: "liability", isControl: true, system: SYS.AP },
  { id: "a-2100", code: "2100", name: "Output VAT", nameAr: "ضريبة المخرجات", type: "liability", system: SYS.TAX_OUT },
  { id: "a-3000", code: "3000", name: "Owner Equity", nameAr: "رأس المال", type: "equity" },
  { id: "a-4000", code: "4000", name: "Sales Revenue", nameAr: "إيرادات المبيعات", type: "revenue", system: SYS.SALES },
  { id: "a-4100", code: "4100", name: "Sales Returns", nameAr: "مردودات المبيعات", type: "revenue", system: SYS.SALES_RETURN },
  { id: "a-5000", code: "5000", name: "Purchases / Cost of Sales", nameAr: "المشتريات", type: "expense", system: SYS.PURCHASES },
  { id: "a-5100", code: "5100", name: "Purchase Returns", nameAr: "مردودات المشتريات", type: "expense", system: SYS.PURCHASE_RETURN },
  { id: "a-6000", code: "6000", name: "Operating Expenses", nameAr: "مصاريف تشغيل", type: "expense" },
];

export const defaultCurrencies: CurrencyRate[] = [
  { code: "USD", symbol: "$", rate: 1 },
  { code: "EUR", symbol: "€", rate: 1.08 },
  { code: "SAR", symbol: "﷼", rate: 0.27 },
  { code: "AED", symbol: "د.إ", rate: 0.27 },
  { code: "EGP", symbol: "E£", rate: 0.021 },
  { code: "GBP", symbol: "£", rate: 1.27 },
];

export const initialData: AppData = {
  contacts: [
    {
      id: "c-1",
      type: "customer",
      name: "Acme Corporation",
      email: "billing@acme.com",
      phone: "+1 555 0100",
      currency: "USD",
      openingBalance: 0,
    },
    {
      id: "c-2",
      type: "customer",
      name: "Northwind Traders",
      email: "ap@northwind.com",
      phone: "+1 555 0123",
      currency: "USD",
      openingBalance: 0,
    },
    {
      id: "c-3",
      type: "supplier",
      name: "Global Supplies Co.",
      email: "orders@globalsupplies.com",
      phone: "+1 555 0202",
      currency: "USD",
      openingBalance: 0,
    },
  ],
  accounts: defaultAccounts,
  invoices: [],
  payments: [],
  journals: [],
  settings: {
    baseCurrency: "USD",
    currencies: defaultCurrencies,
    language: "en",
    companyName: "Your Company LLC",
    companyAddress: "123 Market Street",
    companyEmail: "hello@yourcompany.com",
    companyPhone: "+1 555 0001",
    taxLabel: "VAT",
  },
  counters: {
    sales: 1000,
    purchase: 1000,
    sales_return: 100,
    purchase_return: 100,
    proforma: 100,
  },
};
