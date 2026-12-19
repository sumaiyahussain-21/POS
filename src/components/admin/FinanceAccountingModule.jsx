import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Download,
  FileSpreadsheet,
  Plus,
  Receipt,
  Search,
  Trash2,
  Upload,
  Wallet,
  X
} from "lucide-react";
import { formatPKR } from "../../utils/storeLogic";
import { calculateProductCosting, calculateSupplierInvoiceTotals, parseAndValidateCsv } from "../../utils/erpLogic";
import { extractPoInvoiceAutofill, generateUniqueInvoiceNumber } from "../../utils/erpExtensions";
import { downloadStyledExcelSheet, readSpreadsheetFileAsRows, rowsToCsvText } from "../../utils/excelExport";
import { SearchableSelect } from "../ui/SearchableSelect";

const EXPENSE_CATEGORIES = [
  "Rent",
  "Utilities",
  "Staff Payroll",
  "Delivery Fuel",
  "Kitchen Maintenance",
  "Marketing"
];

function FinanceAccountingModule({
  screen, // 'supplier-bills' | 'expenses-petty-cash' | 'pnl-food-cost'
  orders,
  menu,
  inventory,
  purchases,
  wastageLogs,
  erp,
  onCreateInvoice,
  onDeleteInvoice,
  onResolveInvoiceException,
  onRecordSupplierPayment,
  onAddExpense,
  onAddPettyCashEntry,
  onImportMaterialsCsv,
  onImportJournalEntries
}) {
  const glCsvInputRef = useRef(null);
  // ---- Screen 25: Supplier Invoice Entry (Discounts & Taxes) & Immediate Payment Processing State ----
  const initialPo = erp?.purchaseOrders?.[0] || null;
  const initialAutofill = extractPoInvoiceAutofill(initialPo, 16);
  const [billPoId, setBillPoId] = useState(initialPo?.id || "");
  const [billNumber, setBillNumber] = useState(() =>
    generateUniqueInvoiceNumber(erp?.invoices || [], "INV-V")
  );
  const [billQty, setBillQty] = useState(String(initialAutofill.qty || ""));
  const [billRate, setBillRate] = useState(String(initialAutofill.unitRatePkr || ""));
  const [billSubtotalOverride, setBillSubtotalOverride] = useState(
    initialPo ? String(initialAutofill.netPricePkr) : ""
  );
  const [billDiscountType, setBillDiscountType] = useState("flat"); // "flat" | "percent"
  const [billDiscountValue, setBillDiscountValue] = useState("0");
  const [billTaxType, setBillTaxType] = useState("percent"); // "percent" | "flat"
  const [billTaxValue, setBillTaxValue] = useState(String(initialAutofill.taxPct ?? 16));
  const [billPaidPrice, setBillPaidPrice] = useState("");
  const [billDueDate, setBillDueDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [billNotes, setBillNotes] = useState("");
  const [payingInvoice, setPayingInvoice] = useState(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("Bank Transfer");
  const [payAccount, setPayAccount] = useState("Meezan Bank Main");
  const [payRef, setPayRef] = useState("IBFT-9042");
  const [billStatusFilter, setBillStatusFilter] = useState("All");
  const [billSearchQuery, setBillSearchQuery] = useState("");

  useEffect(() => {
    const pos = erp?.purchaseOrders || [];
    if (pos.length === 0) return;
    if (!billPoId || !pos.some((p) => p.id === billPoId)) {
      const nextPo = pos[0];
      const af = extractPoInvoiceAutofill(nextPo, 16);
      setBillPoId(nextPo.id);
      setBillQty(String(af.qty || 1));
      setBillRate(String(af.unitRatePkr || 1));
      setBillSubtotalOverride(String(af.netPricePkr));
      setBillTaxType("percent");
      setBillTaxValue(String(af.taxPct ?? 16));
    }
  }, [erp?.purchaseOrders, billPoId]);

  // ---- Screen 26: Operating Expenses & Petty Cash State ----
  const [expCategory, setExpCategory] = useState("Utilities");
  const [expVendor, setExpVendor] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expMethod, setExpMethod] = useState("Bank Transfer");
  const [expNotes, setExpNotes] = useState("");
  const [pcType, setPcType] = useState("Cash Out");
  const [pcDesc, setPcDesc] = useState("");
  const [pcAmount, setPcAmount] = useState("");

  // ---- Screen 27: P&L & Automated GL State ----
  const [glFilter, setGlFilter] = useState("");
  const [pnlStartDate, setPnlStartDate] = useState("");
  const [pnlEndDate, setPnlEndDate] = useState("");
  const [csvFeedback, setCsvFeedback] = useState(null);

  const invById = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);

  // ==================== SCREEN 25: SUPPLIER BILLS & VENDOR PAYMENTS ====================
  if (screen === "supplier-bills") {
    const allBills = erp?.invoices || [];
    const todayIso = new Date().toISOString().slice(0, 10);
    const billSearchNorm = billSearchQuery.trim().toLowerCase();
    const bills = allBills.filter((b) => {
      const bal = Math.max(0, b.totalPayablePkr - b.paidAmountPkr);
      if (billStatusFilter === "Pending 3-Way Match" && b.matchStatus !== "Exception") return false;
      if (billStatusFilter === "Unpaid/Due" && !(bal > 0 && b.dueDate >= todayIso)) return false;
      if (billStatusFilter === "Overdue" && !(bal > 0 && b.dueDate < todayIso)) return false;
      if (billStatusFilter === "Paid/Completed" && bal > 0) return false;
      if (billSearchNorm) {
        const hay = [
          b.invoiceNumber,
          b.linkedPoNumber,
          b.poNumber,
          b.supplierName,
          b.materialName,
          b.status,
          b.notes,
          b.specialScheme
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(billSearchNorm)) return false;
      }
      return true;
    });
    const payments = erp?.payments || [];
    const totalOutstanding = allBills.reduce(
      (s, b) => s + Math.max(0, b.totalPayablePkr - b.paidAmountPkr),
      0
    );
    const exceptionCount = allBills.filter((b) => b.matchStatus === "Exception").length;
    const totalPaidAp = payments.reduce((s, p) => s + p.amountPkr, 0);

    const selectedPoForBill = (erp?.purchaseOrders || []).find((p) => p.id === billPoId) || erp?.purchaseOrders?.[0] || null;
    const poAutofill = extractPoInvoiceAutofill(selectedPoForBill, 16);
    const computedSubtotal = Math.max(
      0,
      Math.round(
        billSubtotalOverride !== ""
          ? Number(billSubtotalOverride) || 0
          : (Number(billQty) || 0) * (Number(billRate) || 0)
      )
    );
    const liveInvoiceTotals = calculateSupplierInvoiceTotals({
      subtotalPkr: computedSubtotal,
      discountType: billDiscountType,
      discountValue: billDiscountValue,
      taxType: billTaxType,
      taxValue: billTaxValue
    });

    const handleSelectBillPo = (nextPoId) => {
      setBillPoId(nextPoId);
      const po = (erp?.purchaseOrders || []).find((p) => p.id === nextPoId);
      if (po) {
        const af = extractPoInvoiceAutofill(po, 16);
        setBillQty(String(af.qty || 1));
        setBillRate(String(af.unitRatePkr || 1));
        setBillSubtotalOverride(String(af.netPricePkr));
        setBillTaxType("percent");
        setBillTaxValue(String(af.taxPct ?? 16));
      }
    };

    const handleSyncQtyOrRate = (nextQty, nextRate) => {
      setBillQty(nextQty);
      setBillRate(nextRate);
      const sub = Math.round((Number(nextQty) || 0) * (Number(nextRate) || 0));
      setBillSubtotalOverride(String(sub));
    };

    return (
      <div className="space-y-5 animate-tab-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Supplier Invoice &amp; Vendor Payments
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Record supplier invoice details including Discounts, Taxes, and Final Bill. Saving an invoice immediately unlocks Cash, Bank Transfer, or Cheque payment processing.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
            <p className="text-xs font-semibold text-[#6B6359]">Total AP Outstanding</p>
            <p className="font-mono text-xl font-bold text-[#B45309] mt-1">{formatPKR(totalOutstanding)}</p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
            <p className="text-xs font-semibold text-[#6B6359]">3-Way Match Exceptions</p>
            <p className={`font-mono text-xl font-bold mt-1 ${exceptionCount > 0 ? "text-[#B91C1C]" : "text-[#15803D]"}`}>
              {exceptionCount}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
            <p className="text-xs font-semibold text-[#6B6359]">Vendor Payments Settled</p>
            <p className="font-mono text-xl font-bold text-[#15803D] mt-1" data-testid="ap-total-paid">
              {formatPKR(totalPaidAp)}
            </p>
          </div>
        </div>

        {/* Supplier Invoice / Purchasing Invoice Entry Form (Auto-Fetched from PO) */}
        <form
          data-testid="supplier-invoice-form"
          onSubmit={(e) => {
            e.preventDefault();
            const targetPoId = selectedPoForBill?.id || billPoId;
            if (!targetPoId) return;
            const resolvedInvNumber =
              billNumber.trim() && !allBills.some((b) => String(b.invoiceNumber || "").toUpperCase() === billNumber.trim().toUpperCase())
                ? billNumber.trim()
                : generateUniqueInvoiceNumber(allBills, "INV-V");
            const manualPaid = Math.max(0, Math.round(Number(billPaidPrice) || 0));
            const createdInvoice = onCreateInvoice({
              poId: targetPoId,
              invoiceNumber: resolvedInvNumber,
              invoiceQuantity: Math.max(1, Number(billQty) || poAutofill.qty || 1),
              invoiceUnitPricePkr: Math.max(1, Number(billRate) || poAutofill.unitRatePkr || 1),
              subtotalPkr: liveInvoiceTotals.subtotalPkr,
              discountType: billDiscountType,
              discountValue: Math.max(0, Number(billDiscountValue) || 0),
              taxType: billTaxType,
              taxValue: Math.max(0, Number(billTaxValue) || 0),
              paidAmountPkr: manualPaid,
              dueDate: billDueDate,
              notes: billNotes,
              items: poAutofill.items
            });
            const nextBillsForSeq = createdInvoice ? [createdInvoice, ...allBills] : allBills;
            setBillNumber(generateUniqueInvoiceNumber(nextBillsForSeq, "INV-V"));
            setBillDiscountValue("0");
            setBillPaidPrice("");
            setBillNotes("");
            // Only prompt secondary payment panel if an unpaid balance remains
            if (createdInvoice) {
              const remaining = Math.max(0, createdInvoice.totalPayablePkr - (createdInvoice.paidAmountPkr || 0));
              if (remaining > 0) {
                setPayingInvoice(createdInvoice);
                setPayAmount(String(remaining));
                setPayMethod("Bank Transfer");
                setPayAccount("Meezan Bank Main");
                setPayRef(`PAY-${Date.now().toString().slice(-5)}`);
              } else {
                setPayingInvoice(null);
              }
            }
          }}
          className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9DF] pb-3">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[#B45309]" />
              <h2 className="font-display text-sm font-bold text-[#1E1B18]">
                Purchasing Invoice / Supplier Bill (Auto-Fetched from PO)
              </h2>
            </div>
            <span className="text-[11px] text-[#6B6359]">
              Select PO Number to auto-fill Supplier, Material, Qty, Rate, Net Price, Tax &amp; Total Price · Enter Paid Price manually
            </span>
          </div>

          {/* Row 1: Invoice Number (Auto Generate), Purchase Order Number, Supplier Name, Due Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Invoice Number (Auto-Generated)</label>
              <input
                type="text"
                required
                data-testid="invoice-number-input"
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF8F4] px-3 py-2 font-mono font-bold text-[#1E1B18]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Purchase Order Number</label>
              <SearchableSelect
                data-testid="invoice-po-select"
                value={selectedPoForBill?.id || billPoId}
                onChange={(e) => handleSelectBillPo(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 font-semibold"
              >
                {(erp?.purchaseOrders || []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.poNumber} · {p.supplierName} — {p.materialName} ({formatPKR(p.totalPkr)})
                  </option>
                ))}
              </SearchableSelect>
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Supplier Name</label>
              <input
                type="text"
                readOnly
                data-testid="invoice-supplier-name"
                value={poAutofill.supplierName}
                placeholder="Auto-filled from PO"
                className="w-full rounded-xl border border-[#EFE9DF] bg-[#FAF8F4] px-3 py-2 font-semibold text-[#1E1B18]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Payment Due Date</label>
              <input
                type="date"
                value={billDueDate}
                onChange={(e) => setBillDueDate(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] px-3 py-2 font-mono"
              />
            </div>
          </div>

          {/* Row 2: Material Name, Qty, Rate, Net Price */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block font-bold text-[#574E42] mb-1">Material Name</label>
              <input
                type="text"
                readOnly
                data-testid="invoice-material-name"
                value={poAutofill.materialName}
                placeholder="Auto-filled from PO"
                className="w-full rounded-xl border border-[#EFE9DF] bg-[#FAF8F4] px-3 py-2 font-semibold text-[#1E1B18]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Qty ({poAutofill.unit})</label>
              <input
                type="number"
                min={1}
                step="any"
                data-testid="invoice-qty-input"
                value={billQty}
                onChange={(e) => handleSyncQtyOrRate(e.target.value, billRate)}
                className="w-full rounded-xl border border-[#D8CFC2] px-3 py-2 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Unit Rate (PKR)</label>
              <input
                type="number"
                min={1}
                data-testid="invoice-rate-input"
                value={billRate}
                onChange={(e) => handleSyncQtyOrRate(billQty, e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] px-3 py-2 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Net Price (PKR)</label>
              <input
                type="number"
                min={0}
                data-testid="invoice-subtotal-input"
                value={billSubtotalOverride}
                onChange={(e) => setBillSubtotalOverride(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF8F4] px-3 py-2 font-mono font-bold"
              />
            </div>
          </div>

          {/* Row 3: Supplier Discount, Tax, Total Price (Auto), Paid Price (Manual) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Supplier Discount</label>
              <div className="flex gap-1.5">
                <SearchableSelect
                  aria-label="Discount Type"
                  data-testid="invoice-discount-type"
                  value={billDiscountType}
                  onChange={(e) => setBillDiscountType(e.target.value)}
                  className="w-20 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2 py-2 font-bold"
                >
                  <option value="flat">PKR</option>
                  <option value="percent">%</option>
                </SearchableSelect>
                <input
                  type="number"
                  min={0}
                  step="any"
                  aria-label="Discount Value"
                  data-testid="invoice-discount-input"
                  value={billDiscountValue}
                  onChange={(e) => setBillDiscountValue(e.target.value)}
                  className="flex-1 min-w-0 rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono font-bold text-[#15803D]"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Tax (GST / VAT)</label>
              <div className="flex gap-1.5">
                <SearchableSelect
                  aria-label="Tax Type"
                  data-testid="invoice-tax-type"
                  value={billTaxType}
                  onChange={(e) => setBillTaxType(e.target.value)}
                  className="w-20 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2 py-2 font-bold"
                >
                  <option value="percent">%</option>
                  <option value="flat">PKR</option>
                </SearchableSelect>
                <input
                  type="number"
                  min={0}
                  step="any"
                  aria-label="Tax Value"
                  data-testid="invoice-tax-input"
                  value={billTaxValue}
                  onChange={(e) => setBillTaxValue(e.target.value)}
                  className="flex-1 min-w-0 rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono font-bold text-[#B45309]"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Total Price (PKR)</label>
              <input
                type="text"
                readOnly
                data-testid="invoice-total-price-input"
                value={formatPKR(liveInvoiceTotals.finalBillPkr)}
                className="w-full rounded-xl border-2 border-[#F59E0B] bg-[#FEF9C3]/40 px-3 py-2 font-mono font-extrabold text-[#1E1B18]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Paid Price (PKR — Manual)</label>
              <input
                type="number"
                min={0}
                max={Math.max(0, liveInvoiceTotals.finalBillPkr)}
                data-testid="invoice-paid-price-input"
                value={billPaidPrice}
                onChange={(e) => setBillPaidPrice(e.target.value)}
                placeholder="Enter paid amount"
                className="w-full rounded-xl border border-[#25D366]/60 bg-white px-3 py-2 font-mono font-bold text-[#15803D]"
              />
            </div>
          </div>

          {/* Auto-Fetched PO Line Items Breakdown */}
          {poAutofill.items.length > 0 && (
            <div className="rounded-xl border border-[#EFE9DF] bg-[#FAF8F4] overflow-hidden" data-testid="po-autofill-items-preview">
              <div className="px-3.5 py-2 border-b border-[#EFE9DF] flex items-center justify-between text-[11px] font-bold text-[#574E42]">
                <span>Fetched Purchase Order Items · {poAutofill.poNumber} ({poAutofill.supplierName})</span>
                <span className="font-mono">{poAutofill.items.length} item(s)</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-white/70 text-[#6B6359]">
                    <tr>
                      <th className="px-3.5 py-1.5">Material</th>
                      <th className="px-3 py-1.5 text-right">Quantity</th>
                      <th className="px-3 py-1.5 text-right">Rate</th>
                      <th className="px-3.5 py-1.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9DF]">
                    {poAutofill.items.map((line) => (
                      <tr key={line.key}>
                        <td className="px-3.5 py-1.5 font-semibold text-[#1E1B18]">{line.materialName}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{line.quantity} {line.unit}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{formatPKR(line.unitPricePkr)}</td>
                        <td className="px-3.5 py-1.5 text-right font-mono font-bold text-[#1E1B18]">{formatPKR(line.netPricePkr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Live Invoice Summary Bar + Save Action */}
          <div
            data-testid="invoice-live-summary"
            className="rounded-xl bg-[#FAF6EC] border border-[#E7E0D5] px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span className="text-[#6B6359] block">Net Price</span>
                <strong className="font-mono text-sm text-[#1E1B18]">
                  {formatPKR(liveInvoiceTotals.subtotalPkr)}
                </strong>
              </div>
              <span className="text-[#9E9589] font-bold">−</span>
              <div>
                <span className="text-[#6B6359] block">Discount</span>
                <strong className="font-mono text-sm text-[#15803D]">
                  {formatPKR(liveInvoiceTotals.discountPkr)}
                </strong>
              </div>
              <span className="text-[#9E9589] font-bold">+</span>
              <div>
                <span className="text-[#6B6359] block">Tax</span>
                <strong className="font-mono text-sm text-[#B45309]">
                  {formatPKR(liveInvoiceTotals.taxPkr)}
                </strong>
              </div>
              <span className="text-[#9E9589] font-bold">=</span>
              <div>
                <span className="text-[#574E42] font-bold block">Total Price</span>
                <strong
                  className="font-mono text-base font-extrabold text-[#1E1B18]"
                  data-testid="invoice-final-bill-preview"
                >
                  {formatPKR(liveInvoiceTotals.finalBillPkr)}
                </strong>
              </div>
              <div>
                <span className="text-[#15803D] font-bold block">Paid / Balance</span>
                <strong className="font-mono text-sm text-[#15803D]">
                  {formatPKR(Math.max(0, Math.round(Number(billPaidPrice) || 0)))} /{" "}
                  <span className="text-[#B45309]">
                    {formatPKR(Math.max(0, liveInvoiceTotals.finalBillPkr - Math.max(0, Math.round(Number(billPaidPrice) || 0))))}
                  </span>
                </strong>
              </div>
            </div>
            <button
              type="submit"
              data-testid="save-invoice-btn"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4" />
              Save Invoice &amp; Process Payment
            </button>
          </div>
        </form>

        {/* Immediate Payment Processing Panel (Cash / Bank Transfer / Cheque) */}
        {payingInvoice && (
          <form
            data-testid="supplier-payment-panel"
            onSubmit={(e) => {
              e.preventDefault();
              const amt = Number(payAmount) || 0;
              if (amt <= 0) return;
              onRecordSupplierPayment({
                invoiceId: payingInvoice.id,
                invoiceSnapshot: payingInvoice,
                amountPkr: amt,
                method: payMethod,
                account: payMethod === "Cash" ? "Cash Drawer" : payAccount,
                reference: payRef
              });
              setPayingInvoice(null);
            }}
            className="rounded-2xl bg-[#FEF9C3]/85 border-2 border-[#F59E0B] p-5 space-y-3 text-xs shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                  Process Supplier Payment
                </p>
                <p className="font-display text-base font-extrabold text-[#1E1B18]">
                  {payingInvoice.invoiceNumber} · {payingInvoice.supplierName}
                </p>
                <p className="text-[11px] text-[#574E42]">
                  Subtotal {formatPKR(payingInvoice.subtotalPkr || 0)} − Discount{" "}
                  {formatPKR(payingInvoice.discountPkr || 0)} + Tax {formatPKR(payingInvoice.taxPkr || 0)} ={" "}
                  <strong>Final Bill {formatPKR(payingInvoice.totalPayablePkr)}</strong>
                </p>
              </div>
              <span className="rounded-lg bg-white border border-[#E7E0D5] px-3 py-1.5 font-mono font-bold text-[#B45309]">
                Balance Due: {formatPKR(Math.max(0, payingInvoice.totalPayablePkr - payingInvoice.paidAmountPkr))}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block font-bold mb-1">Payment Amount (PKR)</label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, payingInvoice.totalPayablePkr - payingInvoice.paidAmountPkr)}
                  data-testid="pay-amount-input"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Payment Method</label>
                <SearchableSelect
                  data-testid="pay-method-select"
                  value={payMethod}
                  onChange={(e) => {
                    const nextMethod = e.target.value;
                    setPayMethod(nextMethod);
                    setPayAccount(nextMethod === "Cash" ? "Cash Drawer" : "Meezan Bank Main");
                  }}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-semibold"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="Cheque">Cheque</option>
                </SearchableSelect>
              </div>
              <div>
                <label className="block font-bold mb-1">Paid From Account</label>
                <SearchableSelect
                  value={payAccount}
                  onChange={(e) => setPayAccount(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-semibold"
                >
                  <option value="Meezan Bank Main">Meezan Bank Main</option>
                  <option value="Cash Drawer">Cash Drawer</option>
                </SearchableSelect>
              </div>
              <div>
                <label className="block font-bold mb-1">Payment Ref / Slip #</label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-mono"
                />
              </div>
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  data-testid="confirm-supplier-payment-btn"
                  className="flex-1 rounded-xl bg-[#25D366] py-2.5 text-xs font-bold text-white hover:bg-[#1EBE5D] cursor-pointer"
                >
                  Post Payment
                </button>
                <button
                  type="button"
                  onClick={() => setPayingInvoice(null)}
                  className="rounded-xl border border-[#D8CFC2] bg-white px-3 py-2.5 text-xs font-bold cursor-pointer"
                >
                  Later
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Status Filter Chips + Plain Live Search Bar (No Auto Dropdown on Click) */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {["All", "Pending 3-Way Match", "Unpaid/Due", "Overdue", "Paid/Completed"].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setBillStatusFilter(tab)}
                className={`rounded-full px-3.5 py-1.5 font-bold border transition-colors cursor-pointer ${
                  billStatusFilter === tab
                    ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                    : "bg-white text-[#574E42] border-[#E7E0D5] hover:border-[#1E1B18]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#786F63]"
              aria-hidden="true"
            />
            <input
              type="text"
              autoComplete="off"
              data-testid="supplier-bills-search-input"
              value={billSearchQuery}
              onChange={(e) => setBillSearchQuery(e.target.value)}
              placeholder="Search Invoice #, PO #, Supplier, Material..."
              aria-label="Search supplier bills"
              className="w-full rounded-xl border border-[#D8CFC2] bg-white pl-8 pr-7 py-2 text-xs text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none"
            />
            {billSearchQuery && (
              <button
                type="button"
                aria-label="Clear supplier bill search"
                onClick={() => setBillSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#786F63] hover:text-[#1E1B18] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Supplier Bills Ledger Table */}
        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs" data-testid="supplier-bills-table">
              <thead className="bg-[#FAF6EC] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-3">Invoice # / PO</th>
                  <th className="px-4 py-3">Supplier &amp; Material</th>
                  <th className="px-4 py-3 text-right">Subtotal</th>
                  <th className="px-4 py-3 text-right">Discount</th>
                  <th className="px-4 py-3 text-right">Tax</th>
                  <th className="px-4 py-3 text-right">Final Bill</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Payment &amp; Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {bills.map((inv) => {
                  const balance = Math.max(0, inv.totalPayablePkr - inv.paidAmountPkr);
                  const discountVal = Number(inv.discountPkr) || 0;
                  const taxVal = Number(inv.taxPkr) || 0;
                  return (
                    <tr key={inv.id} className="hover:bg-[#FAF6EC]/50">
                      <td className="px-4 py-3 font-mono font-bold text-[#1E1B18] whitespace-nowrap">
                        {inv.invoiceNumber}
                        <span className="block text-[10px] text-[#786F63]">
                          {inv.linkedPoNumber || inv.poNumber}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#1E1B18]">{inv.supplierName}</p>
                        <p className="text-[11px] text-[#6B6359]">
                          {inv.materialName} · Due {inv.dueDate}
                        </p>
                        {(inv.specialScheme || inv.notes) && (
                          <p className="text-[10px] text-[#B45309] font-medium mt-0.5">
                            Scheme/Note: {inv.specialScheme || inv.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono whitespace-nowrap">
                        {formatPKR(inv.subtotalPkr ?? inv.totalPayablePkr)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#15803D] whitespace-nowrap">
                        {discountVal > 0 ? `−${formatPKR(discountVal)}` : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#B45309] whitespace-nowrap">
                        {taxVal > 0 ? `+${formatPKR(taxVal)}` : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-extrabold text-[#1E1B18] whitespace-nowrap">
                        {formatPKR(inv.totalPayablePkr)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#15803D] whitespace-nowrap">
                        {formatPKR(inv.paidAmountPkr)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                            balance <= 0
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : inv.matchStatus === "Exception"
                              ? "bg-red-50 text-[#B91C1C]"
                              : "bg-[#FEF9C3] text-[#B45309]"
                          }`}
                        >
                          {inv.matchStatus === "Exception" && balance > 0 && <AlertTriangle className="h-3 w-3" />}
                          {balance <= 0 ? "Fully Paid" : inv.status}
                        </span>
                        {inv.exceptionReason && balance > 0 && (
                          <p className="text-[10px] text-[#B91C1C] mt-0.5 max-w-[180px]">{inv.exceptionReason}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        {inv.matchStatus === "Exception" && balance > 0 && (
                          <button
                            type="button"
                            onClick={() => onResolveInvoiceException(inv.id)}
                            className="rounded-lg bg-[#1E1B18] px-2.5 py-1 text-[11px] font-bold text-[#FDE047] cursor-pointer"
                          >
                            Resolve
                          </button>
                        )}
                        {balance > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayingInvoice(inv);
                              setPayAmount(String(balance));
                            }}
                            className="rounded-lg bg-[#25D366] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#1EBE5D] cursor-pointer"
                          >
                            Pay Now
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteInvoice(inv.id)}
                          title="Delete Invoice"
                          className="rounded-lg border border-red-200 bg-red-50 p-1 text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Processed Vendor Payments History */}
        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC] flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#15803D]" />
              Processed Vendor Payments ({payments.length})
            </h3>
            <span className="text-xs font-mono font-bold text-[#15803D]">
              Total Settled: {formatPKR(totalPaidAp)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs" data-testid="vendor-payments-table">
              <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-2.5">Payment #</th>
                  <th className="px-4 py-2.5">Invoice #</th>
                  <th className="px-4 py-2.5">Supplier</th>
                  <th className="px-4 py-2.5">Method &amp; Account</th>
                  <th className="px-4 py-2.5">Reference</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5 text-right">Amount Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-mono font-bold text-[#1E1B18] whitespace-nowrap">
                      {p.paymentNumber}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#574E42] whitespace-nowrap">
                      {p.invoiceNumber}
                    </td>
                    <td className="px-4 py-2.5 font-semibold">{p.supplierName}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span className="rounded-md bg-[#FAF6EC] border border-[#E7E0D5] px-2 py-0.5 text-[10px] font-bold">
                        {p.method}
                      </span>{" "}
                      <span className="text-[#6B6359] text-[11px]">· {p.account}</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#6B6359] whitespace-nowrap">{p.reference}</td>
                    <td className="px-4 py-2.5 font-mono text-[#6B6359] whitespace-nowrap">{p.paymentDate}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-[#15803D] whitespace-nowrap">
                      {formatPKR(p.amountPkr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ==================== SCREEN 26: OPERATING EXPENSES & PETTY CASH ====================
  if (screen === "expenses-petty-cash") {
    const expenses = erp?.expenses || [];
    const pettyCash = erp?.pettyCashEntries || [];
    const totalExpenses = expenses.reduce((s, e) => s + e.amountPkr, 0);
    const pettyCashBalance = pettyCash.reduce(
      (bal, entry) => (entry.type === "Cash In" ? bal + entry.amountPkr : bal - entry.amountPkr),
      0
    );

    return (
      <div className="space-y-5 animate-tab-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Operating Expenses &amp; Petty Cash Reconciliation
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Record utility bills, rent, salaries, and daily petty cash payouts. Double-entry GL postings are generated automatically in the background.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Operating Expenses */}
          <div className="lg:col-span-7 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(expAmount) || 0;
                if (!expVendor.trim() || amt <= 0) return;
                onAddExpense({
                  category: expCategory,
                  vendor: expVendor.trim(),
                  amountPkr: amt,
                  paymentMethod: expMethod,
                  notes: expNotes.trim()
                });
                setExpVendor("");
                setExpAmount("");
                setExpNotes("");
              }}
              className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-1.5">
                  <Receipt className="h-4 w-4 text-[#B45309]" />
                  Record Operating Expense
                </h2>
                <span className="font-mono font-bold text-[#B45309]">Total: {formatPKR(totalExpenses)}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <SearchableSelect
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </SearchableSelect>
                <input
                  type="text"
                  required
                  value={expVendor}
                  onChange={(e) => setExpVendor(e.target.value)}
                  placeholder="Payee / Vendor"
                  className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-2"
                />
                <input
                  type="number"
                  required
                  min={1}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="Amount (PKR)"
                  className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-2 font-mono font-bold"
                />
                <SearchableSelect
                  value={expMethod}
                  onChange={(e) => setExpMethod(e.target.value)}
                  className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                </SearchableSelect>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                  placeholder="Reference note (optional)..."
                  className="flex-1 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#F59E0B] px-4 py-2 font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
                >
                  Record Expense
                </button>
              </div>
            </form>

            <div className="rounded-2xl bg-white border border-[#E7E0D5] divide-y divide-[#F3EEE6] text-xs">
              {expenses.map((ex) => (
                <div key={ex.id} className="px-4 py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#1E1B18]">
                      {ex.vendor}{" "}
                      <span className="ml-1 rounded bg-[#EFE9DF] px-1.5 py-0.5 text-[10px] font-semibold">
                        {ex.category}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#6B6359]">
                      {ex.expenseNumber} · {ex.date} · {ex.paymentMethod} {ex.notes ? `· ${ex.notes}` : ""}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-[#1E1B18]">{formatPKR(ex.amountPkr)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Petty Cash Drawer */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-[#1E1B18] text-[#FAF6EC] p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-[#D6CEC2] flex items-center gap-1.5">
                  <Wallet className="h-4 w-4 text-[#D97706]" />
                  Live Petty Cash Box Balance
                </p>
                <p className="font-mono text-2xl font-extrabold text-[#D97706] mt-1">
                  {formatPKR(pettyCashBalance)}
                </p>
              </div>
              <span className="rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold">
                {pettyCash.length} entries
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(pcAmount) || 0;
                if (!pcDesc.trim() || amt <= 0) return;
                onAddPettyCashEntry({
                  type: pcType,
                  description: pcDesc.trim(),
                  amountPkr: amt
                });
                setPcDesc("");
                setPcAmount("");
              }}
              className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-2.5 text-xs"
            >
              <h3 className="font-display text-sm font-bold text-[#1E1B18]">Log Petty Cash Movement</h3>
              <div className="grid grid-cols-2 gap-2">
                <SearchableSelect
                  value={pcType}
                  onChange={(e) => setPcType(e.target.value)}
                  className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 font-semibold"
                >
                  <option value="Cash Out">Cash Out (Voucher)</option>
                  <option value="Cash In">Cash In (Replenish)</option>
                </SearchableSelect>
                <input
                  type="number"
                  required
                  min={1}
                  value={pcAmount}
                  onChange={(e) => setPcAmount(e.target.value)}
                  placeholder="Amount (PKR)"
                  className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-2 font-mono font-bold"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={pcDesc}
                  onChange={(e) => setPcDesc(e.target.value)}
                  placeholder="e.g. Emergency ice bags / cleaner supplies"
                  className="flex-1 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#1E1B18] px-4 py-2 font-bold text-[#FDE047] cursor-pointer"
                >
                  Log
                </button>
              </div>
            </form>

            <div className="rounded-2xl bg-white border border-[#E7E0D5] divide-y divide-[#F3EEE6] text-xs max-h-72 overflow-y-auto">
              {pettyCash.map((pc) => (
                <div key={pc.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#1E1B18]">{pc.description}</p>
                    <p className="text-[11px] text-[#6B6359]">
                      {pc.date} · {pc.recordedBy}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-bold ${
                      pc.type === "Cash In" ? "text-[#15803D]" : "text-[#B91C1C]"
                    }`}
                  >
                    {pc.type === "Cash In" ? "+" : "-"}
                    {formatPKR(pc.amountPkr)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== SCREEN 27: RESTAURANT P&L & FOOD COST REPORT ====================
  const activePnlOrders = orders.filter((o) => {
    if (o.status === "Cancelled") return false;
    const d = (o.createdAt || "").slice(0, 10);
    if (pnlStartDate && d && d < pnlStartDate) return false;
    if (pnlEndDate && d && d > pnlEndDate) return false;
    return true;
  });

  const grossSales = activePnlOrders.reduce((s, o) => s + o.totalPkr + (o.discountPkr || 0), 0);
  const totalDiscounts = activePnlOrders.reduce((s, o) => s + (o.discountPkr || 0), 0);
  const netSales = Math.max(0, grossSales - totalDiscounts);
  const taxRatePct = erp?.systemSettings?.taxRatePct ?? 16;
  const taxCollected = activePnlOrders.reduce(
    (s, o) => s + (o.taxPkr ?? Math.round((o.totalPkr * taxRatePct) / (100 + taxRatePct))),
    0
  );

  // Channel-wise Revenue Breakdown (SRS Page 11: Dine-In vs Takeaway vs Online)
  const channelRevenue = { "Dine-In": 0, Takeaway: 0, Online: 0 };
  for (const o of activePnlOrders) {
    if (o.source === "Website") channelRevenue.Online += o.totalPkr;
    else if ((o.source || "").toLowerCase().includes("dine") || o.fulfillmentType === "Dine-In")
      channelRevenue["Dine-In"] += o.totalPkr;
    else channelRevenue.Takeaway += o.totalPkr;
  }

  // Theoretical Food Cost from Menu Recipes
  const menuById = new Map(menu.map((m) => [m.id, m]));
  const theoreticalFoodCost = activePnlOrders.reduce((sum, o) => {
    return (
      sum +
      o.items.reduce((itemSum, it) => {
        const dish = menuById.get(it.menuItemId);
        if (!dish) return itemSum;
        const c = calculateProductCosting(dish, inventory, erp?.planningMeta || {});
        return itemSum + c.totalRecipeCostPkr * it.quantity;
      }, 0)
    );
  }, 0);

  const wastageExpense = wastageLogs.reduce((sum, w) => {
    const inv = invById.get(w.inventoryItemId);
    const rate = erp?.planningMeta?.[w.inventoryItemId]?.avgUnitCostPkr ?? inv?.unitCostEstimatePkr ?? 0;
    return sum + Math.round(w.quantityLost * rate);
  }, 0);

  const actualFoodCost = theoreticalFoodCost + wastageExpense;
  const foodCostPct = netSales > 0 ? Number(((actualFoodCost / netSales) * 100).toFixed(1)) : 0;
  const foodCostVariancePct =
    theoreticalFoodCost > 0 ? Number(((wastageExpense / theoreticalFoodCost) * 100).toFixed(1)) : 0;

  const operatingExpenses = (erp?.expenses || []).reduce((s, e) => s + e.amountPkr, 0);
  const grossProfit = netSales - actualFoodCost;
  const netProfit = grossProfit - operatingExpenses;
  const netMarginPct = netSales > 0 ? Number(((netProfit / netSales) * 100).toFixed(1)) : 0;

  const glEntries = (erp?.journalEntries || []).filter((je) => {
    if (!glFilter.trim()) return true;
    const q = glFilter.toLowerCase();
    return (
      je.entryNumber.toLowerCase().includes(q) ||
      je.description.toLowerCase().includes(q) ||
      je.debitAccount.toLowerCase().includes(q) ||
      je.creditAccount.toLowerCase().includes(q)
    );
  });

  const handleExportGlExcel = () => {
    downloadStyledExcelSheet({
      filename: "biteflow-general-ledger.xlsx",
      sheetName: "General Ledger",
      reportTitle: "BiteFlow Burgers — Automated General Ledger (Double-Entry)",
      headers: [
        "Entry #",
        "Date",
        "Reference",
        "Description",
        "Debit Account",
        "Credit Account",
        "Amount (PKR)"
      ],
      rows: glEntries.map((j) => [
        j.entryNumber,
        j.date,
        j.reference,
        j.description,
        j.debitAccount,
        j.creditAccount,
        Number(j.amountPkr) || 0
      ]),
      numericColumnIndices: [6]
    });
  };

  const handleImportGlCsvFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const rows = await readSpreadsheetFileAsRows(file);
      if (rows.length < 2) {
        setCsvFeedback("Uploaded file has no data rows.");
        return;
      }
      const lowerHeaders = rows[0].map((h) => String(h || "").toLowerCase());
      const looksLikeSkuCsv = lowerHeaders.includes("sku") && lowerHeaders.includes("stock");
      if (looksLikeSkuCsv && onImportMaterialsCsv) {
        const parsed = parseAndValidateCsv(rowsToCsvText(rows), ["sku", "name", "stock", "unit"]);
        if (parsed.validRows.length > 0) {
          onImportMaterialsCsv(file.name, parsed.validRows, "Update");
          setCsvFeedback(`Imported ${parsed.validRows.length} SKU row(s) from ${file.name}.`);
        } else {
          setCsvFeedback(parsed.errors.join(" · ") || "No valid SKU rows found.");
        }
        return;
      }
      if (onImportJournalEntries) {
        const res = onImportJournalEntries(rows, file.name);
        setCsvFeedback(res?.ok ? res.summary : res?.errors?.join(" · ") || "Could not import CSV.");
      }
    } catch (err) {
      setCsvFeedback(err?.message || "Failed to read uploaded CSV file.");
    }
  };

  return (
    <div className="space-y-5 animate-tab-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Restaurant P&amp;L, Food Cost &amp; Automated General Ledger
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Real-time Profit &amp; Loss, Theoretical vs Actual Food Cost Variance, Tax Summary, and fully automated Double-Entry Accounting (zero manual journal entries needed).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={glCsvInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv"
            data-testid="gl-csv-file-input"
            onChange={handleImportGlCsvFile}
            className="hidden"
          />
          <button
            type="button"
            data-testid="import-gl-csv-btn"
            onClick={() => glCsvInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E1B18]/20 bg-[#FEF9C3] hover:bg-[#FDE047] px-3.5 py-2 text-xs font-bold text-[#1E1B18] transition-colors cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import CSV
          </button>
          <button
            type="button"
            data-testid="export-gl-excel-btn"
            onClick={handleExportGlExcel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-3.5 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export GL Excel (.xlsx)
          </button>
        </div>
      </div>

      {csvFeedback && (
        <div className="rounded-xl bg-[#DCFCE7] border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-[#15803D] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          {csvFeedback}
        </div>
      )}

      {/* Top Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
          <p className="text-xs font-semibold text-[#6B6359]">Net Sales Revenue</p>
          <p className="font-mono text-xl font-extrabold text-[#1E1B18] mt-1">{formatPKR(netSales)}</p>
          <p className="text-[11px] text-[#786F63] mt-0.5">Tax Summary: {formatPKR(taxCollected)}</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
          <p className="text-xs font-semibold text-[#6B6359]">Actual Food Cost (COGS)</p>
          <p className="font-mono text-xl font-extrabold text-[#B45309] mt-1">{foodCostPct}%</p>
          <p className="text-[11px] text-[#786F63] mt-0.5">
            {formatPKR(actualFoodCost)} (Variance +{foodCostVariancePct}%)
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
          <p className="text-xs font-semibold text-[#6B6359]">Wastage + OpEx</p>
          <p className="font-mono text-xl font-extrabold text-[#B91C1C] mt-1">
            {formatPKR(wastageExpense + operatingExpenses)}
          </p>
          <p className="text-[11px] text-[#786F63] mt-0.5">Wastage: {formatPKR(wastageExpense)}</p>
        </div>
        <div className="rounded-2xl bg-[#1E1B18] text-[#FAF6EC] p-4">
          <p className="text-xs font-semibold text-[#D6CEC2]">Net Profit &amp; Margin</p>
          <p
            className={`font-mono text-xl font-extrabold mt-1 ${
              netProfit >= 0 ? "text-[#D97706]" : "text-red-400"
            }`}
          >
            {formatPKR(netProfit)}
          </p>
          <p className="text-[11px] text-[#D6CEC2] mt-0.5">Net Margin: {netMarginPct}%</p>
        </div>
      </div>

      {/* Date Range Filter + Channel Revenue Breakdown (SRS Page 11) */}
      <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-bold text-[#1E1B18]">P&amp;L Date Range:</span>
          <input
            type="date"
            value={pnlStartDate}
            onChange={(e) => setPnlStartDate(e.target.value)}
            aria-label="P&L Start Date"
            className="rounded-lg border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-1.5 font-mono"
          />
          <span className="text-[#786F63]">to</span>
          <input
            type="date"
            value={pnlEndDate}
            onChange={(e) => setPnlEndDate(e.target.value)}
            aria-label="P&L End Date"
            className="rounded-lg border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-1.5 font-mono"
          />
          {(pnlStartDate || pnlEndDate) && (
            <button
              type="button"
              onClick={() => {
                setPnlStartDate("");
                setPnlEndDate("");
              }}
              className="text-[11px] font-bold text-[#B45309] hover:underline cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span>
            <strong className="text-[#786F63]">Dine-In:</strong>{" "}
            <strong className="font-mono text-[#1E1B18]">{formatPKR(channelRevenue["Dine-In"])}</strong>
          </span>
          <span>
            <strong className="text-[#786F63]">Takeaway:</strong>{" "}
            <strong className="font-mono text-[#B45309]">{formatPKR(channelRevenue.Takeaway)}</strong>
          </span>
          <span>
            <strong className="text-[#786F63]">Online:</strong>{" "}
            <strong className="font-mono text-[#15803D]">{formatPKR(channelRevenue.Online)}</strong>
          </span>
        </div>
      </div>

      {/* Structured Income Statement (P&L) */}
      <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC]">
          <h2 className="font-display text-sm font-bold text-[#1E1B18]">
            Automated Income Statement (P&amp;L) &amp; Food Cost Variance
          </h2>
        </div>
        <div className="divide-y divide-[#F3EEE6] text-xs sm:text-sm">
          {[
            { label: "Gross Sales Revenue (All Channels)", val: grossSales, tone: "bold" },
            { label: "Less: Promo Codes & Loyalty Discounts", val: -totalDiscounts, tone: "muted" },
            { label: "Net Sales Revenue", val: netSales, tone: "highlight" },
            { label: "Theoretical Recipe Food Cost (BoM MWAC)", val: -theoreticalFoodCost, tone: "normal" },
            { label: "Kitchen Wastage & Spoilage Expense", val: -wastageExpense, tone: "danger" },
            { label: "Gross Profit (After COGS & Wastage)", val: grossProfit, tone: "highlight" },
            { label: "Operating Expenses (Rent, Utilities, Payroll, Fuel)", val: -operatingExpenses, tone: "normal" },
            { label: `Net Operating Profit (${netMarginPct}% Margin)`, val: netProfit, tone: "total" },
            { label: `Sales Tax / GST Summary (${taxRatePct}%)`, val: taxCollected, tone: "muted" }
          ].map((row, idx) => (
            <div
              key={idx}
              className={`px-5 py-3 flex items-center justify-between ${
                row.tone === "total"
                  ? "bg-[#1E1B18] text-[#FDE047] font-extrabold"
                  : row.tone === "highlight"
                  ? "bg-[#FAF6EC] font-bold text-[#1E1B18]"
                  : "text-[#3B3630]"
              }`}
            >
              <span>{row.label}</span>
              <span
                className={`font-mono ${
                  row.tone === "danger" && row.val < 0 ? "text-[#B91C1C] font-bold" : ""
                }`}
              >
                {row.val < 0 ? `(${formatPKR(Math.abs(row.val))})` : formatPKR(row.val)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Automated Read-Only Double-Entry General Ledger */}
      <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#B45309]" />
              Automated Double-Entry General Ledger ({glEntries.length} postings)
            </h2>
            <p className="text-[11px] text-[#6B6359]">
              Auto-generated by POS sales, GRN receipts, Wastage, Stock-Takes, Expenses, and Vendor Payments.
            </p>
          </div>
          <input
            type="text"
            autoComplete="off"
            value={glFilter}
            onChange={(e) => setGlFilter(e.target.value)}
            placeholder="Filter GL account or ref..."
            className="rounded-xl border border-[#D8CFC2] bg-white px-3 py-1.5 text-xs focus:border-[#F59E0B] focus:outline-none"
          />
        </div>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold sticky top-0">
              <tr>
                <th className="px-4 py-2.5">JE # / Date</th>
                <th className="px-4 py-2.5">Description</th>
                <th className="px-4 py-2.5">Debit Account</th>
                <th className="px-4 py-2.5">Credit Account</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EEE6]">
              {glEntries.map((je) => (
                <tr key={je.id} className="hover:bg-[#FAF6EC]/50">
                  <td className="px-4 py-2.5 font-mono">
                    <strong className="text-[#1E1B18]">{je.entryNumber}</strong>
                    <span className="block text-[10px] text-[#786F63]">{je.date}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[#1E1B18]">{je.description}</p>
                    <span className="text-[10px] font-mono text-[#786F63]">Ref: {je.reference}</span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#15803D]">{je.debitAccount}</td>
                  <td className="px-4 py-2.5 font-mono text-[#1E1B18]">{je.creditAccount}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-[#1E1B18]">
                    {formatPKR(je.amountPkr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export { FinanceAccountingModule };
