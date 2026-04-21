import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Linking, Platform } from "react-native";

import { fmtMoney, fmtDate } from "./format";
import type { Account, Contact, Invoice, Settings } from "./types";

const TYPE_TITLES: Record<Invoice["type"], string> = {
  sales: "INVOICE",
  purchase: "BILL",
  sales_return: "CREDIT NOTE",
  purchase_return: "DEBIT NOTE",
  proforma: "PROFORMA INVOICE",
};

export function invoiceHTML(
  inv: Invoice,
  contact: Contact | undefined,
  settings: Settings,
): string {
  const sym = settings.currencies.find((c) => c.code === inv.currency)?.symbol ?? "";
  const fmt = (v: number) => fmtMoney(v, inv.currency, settings.currencies);
  const itemsRows = inv.items
    .map(
      (it) => `
      <tr>
        <td>${escapeHtml(it.name)}</td>
        <td style="text-align:right">${it.qty}</td>
        <td style="text-align:right">${fmt(it.price)}</td>
        <td style="text-align:right">${it.taxRate}%</td>
        <td style="text-align:right">${fmt(
          Math.max(0, it.qty * it.price - (it.discount || 0)) *
            (1 + (it.taxRate || 0) / 100),
        )}</td>
      </tr>
    `,
    )
    .join("");

  return `
  <!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        * { box-sizing: border-box; }
        body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #0b1220; padding: 32px; }
        .head { display: flex; justify-content: space-between; align-items: flex-start; }
        .brand { font-size: 20px; font-weight: 800; color: #0EA47A; letter-spacing: 0.5px; }
        .muted { color: #6B7280; font-size: 12px; }
        h1 { margin: 0; font-size: 28px; letter-spacing: 1px; }
        .badge { display:inline-block; padding: 4px 10px; border-radius: 999px; background: #EEF6F0; color:#0b6149; font-size:11px; font-weight:700; letter-spacing: 1px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 28px; }
        table { width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 13px; }
        th { text-align: left; background: #F6F7FB; color: #6B7280; font-weight: 600; padding: 10px; }
        td { padding: 10px; border-bottom: 1px solid #EEE; }
        .totals { margin-top: 18px; width: 280px; margin-left: auto; font-size: 13px; }
        .totals .row { display:flex; justify-content: space-between; padding: 6px 0; }
        .totals .grand { border-top: 2px solid #0b1220; margin-top: 8px; padding-top: 10px; font-weight: 800; font-size: 16px; }
        .notes { margin-top: 32px; font-size: 12px; color: #6B7280; }
      </style>
    </head>
    <body>
      <div class="head">
        <div>
          <div class="brand">${escapeHtml(settings.companyName)}</div>
          <div class="muted">${escapeHtml(settings.companyAddress)}</div>
          <div class="muted">${escapeHtml(settings.companyEmail)} · ${escapeHtml(
    settings.companyPhone,
  )}</div>
        </div>
        <div style="text-align:right">
          <span class="badge">${TYPE_TITLES[inv.type]}</span>
          <h1 style="margin-top:8px">${escapeHtml(inv.number)}</h1>
          <div class="muted">Date: ${fmtDate(inv.date)}</div>
          <div class="muted">Due: ${fmtDate(inv.dueDate)}</div>
        </div>
      </div>

      <div class="grid">
        <div>
          <div class="muted" style="margin-bottom:6px">${
            inv.type === "purchase" || inv.type === "purchase_return"
              ? "Supplier"
              : "Bill To"
          }</div>
          <div style="font-weight:700">${escapeHtml(contact?.name ?? "—")}</div>
          <div class="muted">${escapeHtml(contact?.email ?? "")}</div>
          <div class="muted">${escapeHtml(contact?.phone ?? "")}</div>
        </div>
        <div style="text-align:right">
          <div class="muted">Currency</div>
          <div style="font-weight:700">${inv.currency} ${sym}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th style="text-align:right">Qty</th>
            <th style="text-align:right">Price</th>
            <th style="text-align:right">Tax</th>
            <th style="text-align:right">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows}
        </tbody>
      </table>

      <div class="totals">
        <div class="row"><span>Subtotal</span><span>${fmt(inv.subtotal)}</span></div>
        <div class="row"><span>${escapeHtml(settings.taxLabel)}</span><span>${fmt(
    inv.taxTotal,
  )}</span></div>
        <div class="row"><span>Discount</span><span>-${fmt(
          inv.discount,
        )}</span></div>
        <div class="row grand"><span>Total</span><span>${fmt(inv.total)}</span></div>
      </div>

      ${
        inv.notes
          ? `<div class="notes"><strong>Notes:</strong> ${escapeHtml(
              inv.notes,
            )}</div>`
          : ""
      }
    </body>
  </html>
  `;
}

function escapeHtml(s: string | undefined): string {
  if (!s) return "";
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function printInvoice(html: string) {
  await Print.printAsync({ html });
}

export async function shareInvoice(html: string, fileName: string) {
  if (Platform.OS === "web") {
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      dialogTitle: fileName,
      UTI: "com.adobe.pdf",
    });
  }
}

export async function sendWhatsApp(phone: string | undefined, text: string) {
  const cleaned = (phone || "").replace(/[^\d]/g, "");
  const url = cleaned
    ? `https://wa.me/${cleaned}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
  await Linking.openURL(url);
}

export async function sendEmail(
  to: string | undefined,
  subject: string,
  body: string,
) {
  const url = `mailto:${to ?? ""}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(body)}`;
  await Linking.openURL(url);
}
