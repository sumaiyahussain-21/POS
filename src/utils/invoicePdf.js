// Pure-JS PDF 1.4 generator for formatted restaurant Sales Invoices (zero external dependencies)

function escapePdfText(str) {
  return String(str ?? "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function fmtMoney(val) {
  const num = Math.round(Number(val) || 0);
  return `PKR ${num.toLocaleString("en-US")}`;
}

export function buildSalesInvoicePdfBytes(invoice, settings = {}) {
  const restaurantName = settings.restaurantName || "BiteFlow Burgers";
  const restaurantAddress = settings.address || "42-B MM Alam Road, Gulberg III, Lahore";
  const restaurantPhone = settings.phone || "+92 300 8899441";
  const restaurantEmail = settings.email || "billing@biteflow.pk";
  const ntnNumber = settings.ntnNumber || "PK-4298104-7";
  const footerNote = settings.receiptFooter || "Thank you for dining with BiteFlow Burgers!";

  const items = Array.isArray(invoice?.items) && invoice.items.length > 0
    ? invoice.items
    : [{ name: `Order ${invoice?.orderNumber || ""}`, quantity: 1, pricePkr: invoice?.subtotalPkr || invoice?.totalPkr || 0 }];

  const ops = [];
  const text = (x, y, size, str, bold = false, rgb = [0.12, 0.11, 0.09]) => {
    ops.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg`);
    ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${x} ${y} Td (${escapePdfText(str)}) Tj ET`);
  };
  const rectFill = (x, y, w, h, rgb) => {
    ops.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x} ${y} ${w} ${h} re f`);
  };
  const line = (x1, y1, x2, y2, rgb = [0.85, 0.81, 0.75], width = 0.75) => {
    ops.push(`${width} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  // Header Banner (Warm Charcoal)
  rectFill(36, 730, 523, 76, [0.12, 0.11, 0.09]);
  text(52, 778, 19, restaurantName, true, [0.99, 0.88, 0.28]);
  text(52, 761, 9, restaurantAddress, false, [0.92, 0.89, 0.84]);
  text(52, 747, 9, `Phone: ${restaurantPhone}  |  Email: ${restaurantEmail}  |  NTN: ${ntnNumber}`, false, [0.82, 0.78, 0.72]);

  text(430, 778, 17, "SALES INVOICE", true, [1, 1, 1]);
  text(430, 761, 10, `Invoice #: ${invoice?.invoiceNumber || "INV-0000"}`, true, [0.99, 0.88, 0.28]);
  text(430, 747, 9, `Status: ${invoice?.status || "Paid"}`, false, [0.92, 0.89, 0.84]);

  // Invoice & Customer Metadata Box
  rectFill(36, 636, 523, 82, [0.97, 0.96, 0.94]);
  line(36, 636, 559, 636);
  line(36, 718, 559, 718);

  text(52, 700, 9, "BILLED TO", true, [0.47, 0.44, 0.4]);
  text(52, 684, 12, invoice?.customerName || "Walk-in Customer", true);
  text(52, 668, 9.5, `Contact: ${invoice?.customerContact || "N/A"}`);
  text(52, 653, 9, `Address: ${(invoice?.deliveryAddress || "Counter / Dine-In").slice(0, 58)}`);

  text(340, 700, 9, "INVOICE DETAILS", true, [0.47, 0.44, 0.4]);
  text(340, 684, 9.5, `Invoice Date: ${invoice?.invoiceDate || String(invoice?.issuedAt || "").slice(0, 10) || "N/A"}`, true);
  text(340, 668, 9.5, `Order Number: ${invoice?.orderNumber || "N/A"}`);
  text(340, 653, 9.5, `Payment Method: ${invoice?.paymentMethod || "Cash"} (${invoice?.channel || "POS"})`);

  // Items Table Header
  let y = 602;
  rectFill(36, y, 523, 24, [0.94, 0.91, 0.87]);
  text(48, y + 8, 9, "ITEM / PRODUCT DESCRIPTION", true);
  text(320, y + 8, 9, "QTY", true);
  text(385, y + 8, 9, "UNIT PRICE", true);
  text(472, y + 8, 9, "LINE TOTAL", true);
  line(36, y, 559, y, [0.75, 0.7, 0.64], 1);

  y -= 20;
  for (const item of items.slice(0, 18)) {
    const qty = Number(item.quantity) || 1;
    const unitPrice = Number(item.pricePkr) || 0;
    const lineTotal = qty * unitPrice;

    text(48, y, 9.5, String(item.name || "Menu Item").slice(0, 44));
    text(322, y, 9.5, String(qty));
    text(385, y, 9.5, fmtMoney(unitPrice));
    text(472, y, 9.5, fmtMoney(lineTotal), true);
    line(36, y - 6, 559, y - 6, [0.91, 0.89, 0.85], 0.5);
    y -= 20;
  }

  // Totals Summary Block
  const subtotalPkr = Number(invoice?.subtotalPkr) || items.reduce((s, i) => s + (Number(i.pricePkr) || 0) * (Number(i.quantity) || 1), 0);
  const discountPkr = Number(invoice?.discountPkr) || 0;
  const taxPkr = Number(invoice?.taxPkr) || 0;
  const deliveryFeePkr = Number(invoice?.deliveryFeePkr) || 0;
  const totalPkr = Number(invoice?.totalPkr) || Math.max(0, subtotalPkr - discountPkr + taxPkr + deliveryFeePkr);
  const paidPkr = Number(invoice?.paidPkr) || 0;
  const balanceDuePkr = Math.max(0, totalPkr - paidPkr);

  y = Math.min(y - 12, 340);
  const boxX = 330;
  const boxW = 229;
  rectFill(boxX, y - 118, boxW, 132, [0.98, 0.97, 0.95]);
  line(boxX, y + 14, boxX + boxW, y + 14);
  line(boxX, y - 118, boxX + boxW, y - 118);

  text(boxX + 12, y - 4, 9.5, "Subtotal:");
  text(boxX + 132, y - 4, 9.5, fmtMoney(subtotalPkr));

  text(boxX + 12, y - 22, 9.5, "Discounts:");
  text(boxX + 132, y - 22, 9.5, `- ${fmtMoney(discountPkr)}`);

  text(boxX + 12, y - 40, 9.5, "Taxes:");
  text(boxX + 132, y - 40, 9.5, fmtMoney(taxPkr));

  if (deliveryFeePkr > 0) {
    text(boxX + 12, y - 58, 9.5, "Delivery Fee:");
    text(boxX + 132, y - 58, 9.5, fmtMoney(deliveryFeePkr));
  }

  line(boxX + 10, y - 68, boxX + boxW - 10, y - 68, [0.7, 0.65, 0.6], 0.9);
  text(boxX + 12, y - 84, 11, "GRAND TOTAL:", true);
  text(boxX + 126, y - 84, 11, fmtMoney(totalPkr), true);

  text(boxX + 12, y - 102, 9, `Paid: ${fmtMoney(paidPkr)}  |  Balance: ${fmtMoney(balanceDuePkr)}`, false, [0.35, 0.33, 0.3]);

  // Payment Confirmation Box on Left
  text(48, y - 4, 9.5, "PAYMENT & AUDIT SUMMARY", true, [0.45, 0.41, 0.37]);
  text(48, y - 22, 9, `Payment Status: ${invoice?.status || "Paid"}`);
  text(48, y - 38, 9, `Payment Method: ${invoice?.paymentMethod || "Cash"}`);
  text(48, y - 54, 9, `Sales Channel: ${invoice?.channel || "POS"}`);
  text(48, y - 70, 9, `Reference Order: ${invoice?.orderNumber || "N/A"}`);

  // Footer
  line(36, 72, 559, 72, [0.85, 0.81, 0.75], 0.75);
  text(48, 54, 9, footerNote, false, [0.42, 0.39, 0.35]);
  text(48, 40, 8, `Generated by ${restaurantName} Management System`, false, [0.55, 0.52, 0.48]);

  const contentStream = ops.join("\n");
  const objects = [];
  objects.push("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj");
  objects.push("2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj");
  objects.push(
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj"
  );
  objects.push("4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj");
  objects.push("5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj");
  objects.push(
    `6 0 obj << /Length ${contentStream.length} >> stream\n${contentStream}\nendstream endobj`
  );

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  return new TextEncoder().encode(pdf);
}

export function createSalesInvoicePdfBlob(invoice, settings = {}) {
  const bytes = buildSalesInvoicePdfBytes(invoice, settings);
  return new Blob([bytes], { type: "application/pdf" });
}

export function downloadSalesInvoicePdf(invoice, settings = {}) {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  const blob = createSalesInvoicePdfBlob(invoice, settings);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeNum = String(invoice?.invoiceNumber || invoice?.orderNumber || "invoice").replace(/[^a-zA-Z0-9_-]/g, "");
  link.href = url;
  link.download = `Invoice-${safeNum}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}
