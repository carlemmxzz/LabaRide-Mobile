export type Invoice = {
  number: string; orderId: number; orderReference?: string; createdAt: string; updatedAt: string; status: string; currency: string;
  customer: { name: string }; shop: { name: string; address: string | null; phone: string | null };
  serviceName: string; kilos: string; items: { itemName: string; quantity: number }[];
  subtotal: string; deliveryFee: string; discount: string; total: string; paymentMethod: string;
};
export const invoiceMoney = (value: string) => `PHP ${Number(value).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const invoiceDate = (value: string) => new Date(value).toLocaleString('en-PH', { timeZone: 'Asia/Manila', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' (PHT)';
export function invoiceText(invoice: Invoice) {
  return [
    'LabaRide · Invoice', invoice.number, `Order ${invoice.orderReference || `#${invoice.orderId}`}`, `Order date: ${invoiceDate(invoice.createdAt)}`,
    `Status: ${invoice.status.replace(/([a-z])([A-Z])/g, '$1 $2')}`, `Shop: ${invoice.shop.name}`, invoice.shop.address, invoice.shop.phone,
    `Customer: ${invoice.customer.name}`, `Service: ${invoice.serviceName} · ${invoice.kilos} kg`,
    ...invoice.items.map(item => `${item.itemName} × ${item.quantity}`),
    `Service subtotal: ${invoiceMoney(invoice.subtotal)}`, `Delivery fee: ${invoiceMoney(invoice.deliveryFee)}`,
    `Discount: -${invoiceMoney(invoice.discount)}`, `Total: ${invoiceMoney(invoice.total)}`, `Payment method: ${invoice.paymentMethod}`,
    `Amounts as of: ${invoiceDate(invoice.updatedAt)}`, 'Charges may change after measured weight is confirmed. Order status does not confirm payment.',
  ].filter(Boolean).join('\n');
}
export function invoiceHtml(invoice: Invoice, logoSrc?: string) {
  const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
  const status = invoice.status.replace(/([a-z])([A-Z])/g, '$1 $2');
  const logo = logoSrc ? `<img class="logo" src="${escape(logoSrc)}" alt="LabaRide logo">` : `<div class="brand">LABARIDE</div>`;
  const lineItems = [
    `<tr><td><strong>${escape(invoice.serviceName)}</strong><small> Laundry service</small></td><td>${escape(invoice.kilos)} kg</td><td class="amount">${escape(invoiceMoney(invoice.subtotal))}</td></tr>`,
    ...invoice.items.map(item => `<tr><td>${escape(item.itemName)}<small> Additional item</small></td><td>${escape(String(item.quantity))}</td><td class="amount">—</td></tr>`),
  ].join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Invoice ${escape(invoice.number)}</title>
<style>
:root{color-scheme:light;--ink:#182230;--muted:#667085;--line:#e4e9f0;--soft:#f5f8fb;--brand:#124d67;--brand-soft:#edf5f7;--green:#16724b}
*{box-sizing:border-box}body{margin:0;background:#f3f6fa;color:var(--ink);font:15px/1.55 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:40px 20px}
.sheet{max-width:860px;margin:0 auto;background:white;border:1px solid var(--line);border-radius:20px;padding:48px 56px;box-shadow:0 12px 40px #1822300d}
.top{display:flex;justify-content:space-between;align-items:center;gap:24px;padding-bottom:28px;border-bottom:2px solid var(--brand)}.brand{font-size:14px;font-weight:800;letter-spacing:.12em;color:var(--brand)}.logo{display:block;width:156px;height:54px;object-fit:contain;object-position:left center}.eyebrow{margin-top:8px;color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.09em}
.invoice-meta{display:flex;justify-content:flex-end;align-items:center;gap:22px;min-width:0}.stamp{width:78px;height:78px;border:2px solid #2a7588;border-radius:50%;color:#2a7588;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;transform:rotate(-10deg);font-weight:800;line-height:1.1;flex:0 0 auto}.stamp span:first-child{font-size:9px;letter-spacing:.11em}.stamp span:last-child{font-size:12px;letter-spacing:.06em;margin-top:3px}.number{text-align:right;overflow-wrap:anywhere}.number h1{font-size:32px;line-height:1.15;margin:4px 0;color:var(--brand)}.number strong{font-size:16px}.number div{color:var(--muted);font-size:13px;margin-top:4px}
.summary{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:20px 0}.summary p{margin:0;color:var(--muted)}.badge{display:inline-flex;padding:6px 12px;border-radius:99px;background:#eaf6ef;color:var(--green);font-size:12px;font-weight:700;white-space:nowrap}
.parties{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:0 0 30px}.party{padding:18px;border:1px solid var(--line);border-radius:14px;min-width:0}.party h2,.section-title{margin:0 0 8px;color:var(--muted);font-size:11px;letter-spacing:.08em;text-transform:uppercase}.party strong{display:block;font-size:16px}.party p{margin:4px 0 0;color:var(--muted);overflow-wrap:anywhere}
.section-title{margin-bottom:10px}table{width:100%;border-collapse:collapse}th{text-align:left;padding:10px 12px;background:var(--soft);color:var(--muted);font-size:11px;letter-spacing:.06em;text-transform:uppercase}th:first-child{border-radius:9px 0 0 9px}th:last-child{border-radius:0 9px 9px 0}td{padding:14px 12px;border-bottom:1px solid var(--line);vertical-align:top}td small{display:block;color:var(--muted);font-size:12px}.amount{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.totals{width:min(100%,380px);margin:20px 0 0 auto}.total-row{display:flex;justify-content:space-between;gap:16px;padding:7px 0;color:var(--muted)}.total-row strong{color:var(--ink);font-weight:600}.grand{margin-top:8px;padding:15px 0;border-top:2px solid var(--brand);font-size:20px;color:var(--ink)}.grand strong{font-size:24px;color:var(--brand)}
.payment{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:28px;padding:16px 18px;border-radius:12px;background:var(--brand-soft)}.payment span{color:var(--muted);font-size:13px}.payment strong{text-align:right;overflow-wrap:anywhere}.note{margin:18px 0 0;color:var(--muted);font-size:12px}.actions{display:flex;justify-content:flex-end;margin-top:28px}button{min-height:46px;padding:0 20px;border:0;border-radius:10px;background:var(--brand);color:white;font-weight:600;font-size:14px;font-family:inherit;cursor:pointer}button:hover{filter:brightness(.92)}
@media(max-width:640px){body{padding:0;background:white}.sheet{border:0;border-radius:0;box-shadow:none;padding:24px 18px 32px}.top{gap:12px;padding-bottom:20px}.logo{width:112px;height:42px}.invoice-meta{gap:10px}.stamp{width:58px;height:58px}.stamp span:first-child{font-size:7px}.stamp span:last-child{font-size:9px}.number h1{font-size:23px}.number strong{font-size:12px}.number div{font-size:11px}.summary{align-items:flex-start;padding:16px 0}.parties{grid-template-columns:1fr;gap:10px;margin-bottom:24px}.party{padding:14px}.party h2,.section-title{font-size:10px}td{padding:12px 8px}th{padding:9px 8px;font-size:10px}.totals{width:100%}.grand{font-size:18px}.grand strong{font-size:22px}.actions button{width:100%}}
@media print{@page{size:auto;margin:14mm}body{padding:0;background:white;font-size:12px}.sheet{max-width:none;padding:0;border:0;border-radius:0;box-shadow:none}.actions{display:none}.party,td,th{break-inside:avoid}.top{padding-bottom:18px}}
</style></head><body><main class="sheet">
<header class="top"><div>${logo}<div class="eyebrow">Laundry service invoice</div></div><div class="invoice-meta"><div class="stamp" aria-label="Official LabaRide invoice"><span>OFFICIAL</span><span>INVOICE</span></div><div class="number"><h1>Invoice</h1><strong>${escape(invoice.number)}</strong><div>Order ${escape(invoice.orderReference || `#${invoice.orderId}`)}</div></div></div></header>
<section class="summary"><p>Issued ${escape(invoiceDate(invoice.createdAt))}</p><span class="badge">${escape(status)}</span></section>
<section class="parties"><div class="party"><h2>From</h2><strong>${escape(invoice.shop.name)}</strong>${invoice.shop.address ? `<p>${escape(invoice.shop.address)}</p>` : ''}${invoice.shop.phone ? `<p>${escape(invoice.shop.phone)}</p>` : ''}</div><div class="party"><h2>Billed to</h2><strong>${escape(invoice.customer.name)}</strong><p>Laundry order ${escape(invoice.orderReference || `#${invoice.orderId}`)}</p></div></section>
<section><h2 class="section-title">Order details</h2><table><thead><tr><th>Description</th><th>Quantity</th><th class="amount">Amount</th></tr></thead><tbody>${lineItems}</tbody></table></section>
<section class="totals"><div class="total-row"><span>Service subtotal</span><strong>${escape(invoiceMoney(invoice.subtotal))}</strong></div><div class="total-row"><span>Delivery fee</span><strong>${escape(invoiceMoney(invoice.deliveryFee))}</strong></div><div class="total-row"><span>Discount</span><strong>−${escape(invoiceMoney(invoice.discount))}</strong></div><div class="total-row grand"><span>Total</span><strong>${escape(invoiceMoney(invoice.total))}</strong></div></section>
<section class="payment"><div><span>Payment method</span><br><strong>${escape(invoice.paymentMethod)}</strong></div><div><span>Amounts as of</span><br><strong>${escape(invoiceDate(invoice.updatedAt))}</strong></div></section>
<p class="note">Charges may change after the shop confirms the measured weight. Order status does not confirm payment.</p><div class="actions"><button type="button" onclick="window.print()">Print / Save PDF</button></div>
</main></body></html>`;
}
