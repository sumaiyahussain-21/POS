import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  Receipt,
  Sparkles,
  Wallet,
  X
} from "lucide-react";
import { calculateSupplierInvoiceTotals } from "../../utils/erpLogic";
import { extractPoInvoiceAutofill, generateUniqueInvoiceNumber } from "../../utils/erpExtensions";
import { formatPKR } from "../../utils/storeLogic";
import { SearchableSelect } from "../ui/SearchableSelect";

function SupplierInvoiceFromPoModal({
  po,
  existingInvoice = null,
  existingInvoices = [],
  initialMode = "create", // "create" | "pay"
  onClose,
  onCreateInvoice,
  onRecordSupplierPayment,
  onOpenSupplierBills
}) {
  const poLines = useMemo(() => {
    if (!po) return [];
    if (Array.isArray(po.items) && po.items.length > 0) {
      return po.items.map((l, idx) => ({
        key: `${po.id}-l-${idx}`,
        materialName: l.materialName,
        quantity: Number(l.orderedQuantity) || 0,
        unit: l.unit || po.unit || "units",
        unitPricePkr: Number(l.unitPricePkr) || 0,
        netPricePkr: Number(l.netPricePkr ?? Math.round((Number(l.orderedQuantity) || 0) * (Number(l.unitPricePkr) || 0)))
      }));
    }
    return [
      {
        key: `${po.id}-single`,
        materialName: po.materialName,
        quantity: Number(po.orderedQuantity) || 0,
        unit: po.unit || "units",
        unitPricePkr: Number(po.unitPricePkr) || 0,
        netPricePkr: Number(po.totalPkr ?? Math.round((Number(po.orderedQuantity) || 0) * (Number(po.unitPricePkr) || 0)))
      }
    ];
  }, [po]);

  const poSubtotal = useMemo(
    () => Math.round(poLines.reduce((s, l) => s + (l.netPricePkr || 0), 0)),
    [poLines]
  );

  // Step state: "entry" -> "saved" -> "paying" -> "paid"
  const [step, setStep] = useState(() => (initialMode === "pay" && existingInvoice ? "paying" : "entry"));
  const [savedInvoice, setSavedInvoice] = useState(() => (initialMode === "pay" ? existingInvoice : null));

  const poAutofill = useMemo(() => extractPoInvoiceAutofill(po, 16), [po]);

  // Invoice Entry Form State (auto-filled from PO)
  const [invoiceNumber, setInvoiceNumber] = useState(() =>
    generateUniqueInvoiceNumber(existingInvoices, "SUP-INV-")
  );
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [discountType, setDiscountType] = useState("flat"); // "flat" | "percent"
  const [discountValue, setDiscountValue] = useState("0");
  const [taxType, setTaxType] = useState("percent"); // "percent" | "flat"
  const [taxValue, setTaxValue] = useState(String(poAutofill.taxPct ?? 16));
  const [paidPriceInput, setPaidPriceInput] = useState("");
  const [specialScheme, setSpecialScheme] = useState("");
  const [finalBillOverride, setFinalBillOverride] = useState("");
  const [formError, setFormError] = useState("");

  // Immediate Payment Form State
  const [payAmount, setPayAmount] = useState(() =>
    existingInvoice ? String(Math.max(0, existingInvoice.totalPayablePkr - existingInvoice.paidAmountPkr)) : ""
  );
  const [payMethod, setPayMethod] = useState("Bank Transfer");
  const [payAccount, setPayAccount] = useState("Meezan Bank Main");
  const [payReference, setPayReference] = useState(() => `PAY-${Date.now().toString().slice(-5)}`);
  const [recordedPayment, setRecordedPayment] = useState(null);

  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const calculatedTotals = useMemo(
    () =>
      calculateSupplierInvoiceTotals({
        subtotalPkr: poSubtotal,
        discountType,
        discountValue,
        taxType,
        taxValue
      }),
    [poSubtotal, discountType, discountValue, taxType, taxValue]
  );

  const effectiveFinalBillPkr =
    finalBillOverride !== "" && Number.isFinite(Number(finalBillOverride)) && Number(finalBillOverride) >= 0
      ? Math.round(Number(finalBillOverride))
      : calculatedTotals.finalBillPkr;

  if (!po || typeof document === "undefined") return null;

  const handleSaveInvoiceSubmit = (e) => {
    e.preventDefault();
    setFormError("");
    if (!invoiceNumber.trim()) {
      setFormError("Please enter the Supplier Invoice Number from the vendor bill.");
      return;
    }
    if (effectiveFinalBillPkr <= 0) {
      setFormError("Final Bill Amount must be greater than PKR 0.");
      return;
    }

    const manualPaid = Math.max(0, Math.round(Number(paidPriceInput) || 0));
    const created = onCreateInvoice({
      poId: po.id,
      invoiceNumber: invoiceNumber.trim(),
      invoiceQuantity: poAutofill.qty || po.orderedQuantity,
      invoiceUnitPricePkr: poAutofill.unitRatePkr || po.unitPricePkr,
      subtotalPkr: poSubtotal,
      discountType,
      discountValue: Math.max(0, Number(discountValue) || 0),
      taxType,
      taxValue: Math.max(0, Number(taxValue) || 0),
      finalBillOverridePkr: finalBillOverride !== "" ? effectiveFinalBillPkr : undefined,
      paidAmountPkr: manualPaid,
      dueDate,
      specialScheme: specialScheme.trim(),
      notes: specialScheme.trim(),
      items: poLines
    });

    if (created) {
      setSavedInvoice(created);
      const remaining = Math.max(0, created.totalPayablePkr - (created.paidAmountPkr || 0));
      setPayAmount(String(remaining));
      setPayReference(`PAY-${Date.now().toString().slice(-5)}`);
      setStep(remaining <= 0 ? "paid" : "saved");
      if (remaining <= 0) {
        setRecordedPayment({
          amountPkr: created.paidAmountPkr || 0,
          method: "Manual Entry",
          account: "Meezan Bank Main",
          reference: created.invoiceNumber
        });
      }
    }
  };

  const handleConfirmPaymentSubmit = (e) => {
    e.preventDefault();
    if (!savedInvoice) return;
    const balance = Math.max(0, savedInvoice.totalPayablePkr - (savedInvoice.paidAmountPkr || 0));
    const amt = Math.min(balance, Math.max(1, Math.round(Number(payAmount) || 0)));
    if (amt <= 0) return;

    const account = payMethod === "Cash" ? "Cash Drawer" : payAccount;
    onRecordSupplierPayment({
      invoiceId: savedInvoice.id,
      invoiceSnapshot: savedInvoice,
      amountPkr: amt,
      method: payMethod,
      account,
      reference: payReference.trim() || `PAY-${Date.now().toString().slice(-5)}`
    });

    const nextPaid = Math.min(savedInvoice.totalPayablePkr, (savedInvoice.paidAmountPkr || 0) + amt);
    setSavedInvoice({
      ...savedInvoice,
      paidAmountPkr: nextPaid,
      status: nextPaid >= savedInvoice.totalPayablePkr ? "Fully Paid" : "Partially Paid"
    });
    setRecordedPayment({
      amountPkr: amt,
      method: payMethod,
      account,
      reference: payReference.trim()
    });
    setStep("paid");
  };

  const currentBalance = savedInvoice
    ? Math.max(0, savedInvoice.totalPayablePkr - (savedInvoice.paidAmountPkr || 0))
    : effectiveFinalBillPkr;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="supplier-invoice-modal-title"
      data-testid="supplier-invoice-po-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1E1B18]/45 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl bg-[#F7F4EF] border border-[#E7E0D5] shadow-2xl">
        {/* Crisp White Sticky Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E7E0D5] flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#FEF9C3] border border-[#F59E0B]/40 px-2 py-0.5 text-[10px] font-mono font-bold text-[#B45309]">
                <FileText className="h-3 w-3" />
                {po.poNumber}
              </span>
              <span className="text-[11px] font-semibold text-[#6B6359]">
                {step === "entry" && "Step 1 of 2 · Supplier Bill Entry"}
                {step === "saved" && "Step 2 of 2 · Saved to Supplier Bills & AP"}
                {step === "paying" && "Step 2 of 2 · Record Invoice Payment"}
                {step === "paid" && "Completed · Invoice Paid & Posted"}
              </span>
            </div>
            <h2
              id="supplier-invoice-modal-title"
              className="font-display text-lg font-bold text-[#1E1B18] mt-1"
            >
              {step === "entry"
                ? "Add Supplier Bill / Invoice"
                : step === "saved"
                ? `Invoice ${savedInvoice?.invoiceNumber} Saved`
                : step === "paying"
                ? `Pay Supplier Invoice · ${savedInvoice?.invoiceNumber}`
                : `Payment Confirmed · ${savedInvoice?.invoiceNumber}`}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close supplier invoice modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6359] hover:text-[#1E1B18] hover:bg-[#F3EEE6] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* =============================================================== */}
        {/* STEP 1: SUPPLIER INVOICE ENTRY (AUTO-FILLED FROM PURCHASE ORDER) */}
        {/* =============================================================== */}
        {step === "entry" && (
          <form onSubmit={handleSaveInvoiceSubmit} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {/* Auto-Filled Purchase Order Details */}
              <div className="rounded-xl bg-white border border-[#E7E0D5] overflow-hidden">
                <div className="px-4 py-3 bg-[#FAF6EC] border-b border-[#EFE9DF] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[#B45309]" />
                    <span className="font-bold text-[#1E1B18]" data-testid="modal-po-supplier">
                      {po.supplierName}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-[#6B6359]">
                    Auto-filled from {po.poNumber} · {poLines.length} item(s)
                  </span>
                </div>
                <div className="divide-y divide-[#F3EEE6] text-xs">
                  {poLines.map((line) => (
                    <div key={line.key} className="px-4 py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-[#1E1B18]">{line.materialName}</p>
                        <p className="text-[11px] text-[#6B6359] font-mono">
                          {line.quantity} {line.unit} × {formatPKR(line.unitPricePkr)}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-[#1E1B18]">{formatPKR(line.netPricePkr)}</span>
                    </div>
                  ))}
                </div>
                <div className="px-4 py-2.5 bg-[#FAF8F4] border-t border-[#EFE9DF] flex items-center justify-between text-xs font-bold">
                  <span className="text-[#574E42]">PO Clean Subtotal (Before Supplier Discount / Tax)</span>
                  <span className="font-mono text-sm text-[#1E1B18]" data-testid="modal-po-subtotal">
                    {formatPKR(poSubtotal)}
                  </span>
                </div>
              </div>

              {/* Actual Supplier Paper / PDF Invoice Details */}
              <div className="rounded-xl bg-white border border-[#E7E0D5] p-4 space-y-3.5 text-xs">
                <div className="flex items-center justify-between border-b border-[#EFE9DF] pb-2">
                  <h3 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-1.5">
                    <Receipt className="h-4 w-4 text-[#B45309]" />
                    Enter Actual Supplier Invoice Details
                  </h3>
                  <span className="text-[11px] text-[#7A6F5D]">From vendor paper/PDF bill</span>
                </div>

                {formError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-[#B91C1C]">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="modal-inv-num" className="block font-bold text-[#574E42] mb-1">
                      Invoice Number (Auto-Generated) <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      id="modal-inv-num"
                      data-testid="modal-invoice-number"
                      type="text"
                      required
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                      placeholder="e.g. SUP-INV-1001"
                      className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF8F4] px-3 py-2 font-mono font-bold text-[#1E1B18]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#574E42] mb-1">
                      Purchase Order Number
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={po.poNumber}
                      className="w-full rounded-xl border border-[#EFE9DF] bg-[#FAF8F4] px-3 py-2 font-mono font-bold text-[#1E1B18]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#574E42] mb-1">
                      Supplier Name
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={poAutofill.supplierName}
                      className="w-full rounded-xl border border-[#EFE9DF] bg-[#FAF8F4] px-3 py-2 font-semibold text-[#1E1B18]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#574E42] mb-1">
                      Material Name
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={poAutofill.materialName}
                      className="w-full rounded-xl border border-[#EFE9DF] bg-[#FAF8F4] px-3 py-2 font-semibold text-[#1E1B18]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#574E42] mb-1">
                      Qty
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={`${poAutofill.qty} ${poAutofill.unit}`}
                      className="w-full rounded-xl border border-[#EFE9DF] bg-[#FAF8F4] px-3 py-2 font-mono font-bold text-[#1E1B18]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#574E42] mb-1">
                      Net Price (PKR)
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={formatPKR(poSubtotal)}
                      className="w-full rounded-xl border border-[#EFE9DF] bg-[#FAF8F4] px-3 py-2 font-mono font-bold text-[#1E1B18]"
                    />
                  </div>
                  <div>
                    <label htmlFor="modal-inv-due" className="block font-bold text-[#574E42] mb-1">
                      Payment Due Date
                    </label>
                    <input
                      id="modal-inv-due"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-mono text-[#1E1B18]"
                    />
                  </div>

                  <div>
                    <label htmlFor="modal-inv-disc" className="block font-bold text-[#574E42] mb-1">
                      Supplier Discount
                    </label>
                    <div className="flex gap-1.5">
                      <SearchableSelect
                        aria-label="Supplier Discount Type"
                        data-testid="modal-discount-type"
                        value={discountType}
                        onChange={(e) => {
                          setDiscountType(e.target.value);
                          setFinalBillOverride("");
                        }}
                        className="w-20 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2 py-2 font-bold"
                      >
                        <option value="flat">PKR</option>
                        <option value="percent">%</option>
                      </SearchableSelect>
                      <input
                        id="modal-inv-disc"
                        data-testid="modal-discount-value"
                        type="number"
                        min={0}
                        step="any"
                        value={discountValue}
                        onChange={(e) => {
                          setDiscountValue(e.target.value);
                          setFinalBillOverride("");
                        }}
                        className="flex-1 min-w-0 rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-mono font-bold text-[#15803D]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="modal-inv-tax" className="block font-bold text-[#574E42] mb-1">
                      Tax / GST
                    </label>
                    <div className="flex gap-1.5">
                      <SearchableSelect
                        aria-label="Supplier Tax Type"
                        data-testid="modal-tax-type"
                        value={taxType}
                        onChange={(e) => {
                          setTaxType(e.target.value);
                          setFinalBillOverride("");
                        }}
                        className="w-20 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2 py-2 font-bold"
                      >
                        <option value="percent">%</option>
                        <option value="flat">PKR</option>
                      </SearchableSelect>
                      <input
                        id="modal-inv-tax"
                        data-testid="modal-tax-value"
                        type="number"
                        min={0}
                        step="any"
                        value={taxValue}
                        onChange={(e) => {
                          setTaxValue(e.target.value);
                          setFinalBillOverride("");
                        }}
                        className="flex-1 min-w-0 rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-mono font-bold text-[#B45309]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="modal-final-bill" className="font-bold text-[#574E42]">
                        Total Price (PKR) <span className="text-[#B91C1C]">*</span>
                      </label>
                      {finalBillOverride !== "" && (
                        <button
                          type="button"
                          onClick={() => setFinalBillOverride("")}
                          className="text-[10px] font-bold text-[#B45309] hover:underline cursor-pointer"
                        >
                          Auto-calc
                        </button>
                      )}
                    </div>
                    <input
                      id="modal-final-bill"
                      data-testid="modal-final-bill-input"
                      type="number"
                      min={1}
                      value={finalBillOverride !== "" ? finalBillOverride : String(calculatedTotals.finalBillPkr)}
                      onChange={(e) => setFinalBillOverride(e.target.value)}
                      className="w-full rounded-xl border-2 border-[#F59E0B] bg-[#FEF9C3]/40 px-3 py-2 font-mono text-sm font-extrabold text-[#1E1B18]"
                    />
                  </div>

                  <div>
                    <label htmlFor="modal-paid-price" className="block font-bold text-[#574E42] mb-1">
                      Paid Price (PKR — Manual Entry)
                    </label>
                    <input
                      id="modal-paid-price"
                      data-testid="modal-paid-price-input"
                      type="number"
                      min={0}
                      max={Math.max(0, effectiveFinalBillPkr)}
                      value={paidPriceInput}
                      onChange={(e) => setPaidPriceInput(e.target.value)}
                      placeholder="Enter amount paid (0 if unpaid)"
                      className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-mono font-bold text-[#15803D]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="modal-scheme" className="block font-bold text-[#574E42] mb-1">
                      Special Scheme / Vendor Note
                    </label>
                    <input
                      id="modal-scheme"
                      data-testid="modal-special-scheme"
                      type="text"
                      value={specialScheme}
                      onChange={(e) => setSpecialScheme(e.target.value)}
                      placeholder="e.g. Bulk Cash Discount / Trade Scheme"
                      className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs text-[#1E1B18]"
                    />
                  </div>
                </div>

                {/* Live Calculation Summary Strip */}
                <div className="rounded-xl bg-[#FAF6EC] border border-[#E7E0D5] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span>
                      Subtotal: <strong className="font-mono">{formatPKR(poSubtotal)}</strong>
                    </span>
                    <span className="text-[#9E9589]">−</span>
                    <span className="text-[#15803D]">
                      Discount: <strong className="font-mono">{formatPKR(calculatedTotals.discountPkr)}</strong>
                    </span>
                    <span className="text-[#9E9589]">+</span>
                    <span className="text-[#B45309]">
                      Tax: <strong className="font-mono">{formatPKR(calculatedTotals.taxPkr)}</strong>
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase text-[#7A6F5D] block">Final Bill</span>
                    <strong className="font-mono text-base font-extrabold text-[#1E1B18]" data-testid="modal-final-bill-display">
                      {formatPKR(effectiveFinalBillPkr)}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Crisp White Sticky Footer */}
            <div className="px-6 py-4 bg-white border-t border-[#E7E0D5] flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#D8CFC2] bg-white hover:bg-[#FAF6EC] px-4 py-2 text-xs font-bold text-[#4B4338] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="modal-save-invoice-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] hover:bg-[#332E29] px-5 py-2.5 text-xs font-bold text-[#FDE047] cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Save Invoice
              </button>
            </div>
          </form>
        )}

        {/* =============================================================== */}
        {/* STEP 2A: INVOICE SAVED -> IMMEDIATE PAY NOW PROMPT              */}
        {/* =============================================================== */}
        {step === "saved" && savedInvoice && (
          <div className="flex-1 flex flex-col min-h-0" data-testid="modal-invoice-saved-view">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <div className="rounded-2xl bg-[#DCFCE7] border border-[#25D366]/25 p-4 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-[#15803D] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-display text-sm font-bold text-[#15803D]">
                    Invoice {savedInvoice.invoiceNumber} Saved to Supplier Bills &amp; AP!
                  </p>
                  <p className="text-[#15803D] mt-0.5">
                    Linked to <strong>{po.poNumber}</strong> ({savedInvoice.supplierName}). You can record payment right now or manage it anytime under{" "}
                    <strong>Finance &amp; Accounts → Supplier Bills &amp; AP</strong>.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-white border border-[#E7E0D5] p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#7A6F5D] block">PO Subtotal</span>
                  <strong className="font-mono text-sm text-[#1E1B18]">{formatPKR(savedInvoice.subtotalPkr || 0)}</strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#7A6F5D] block">Discount</span>
                  <strong className="font-mono text-sm text-[#15803D]">
                    - {formatPKR(savedInvoice.discountPkr || 0)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#7A6F5D] block">Tax / GST</span>
                  <strong className="font-mono text-sm text-[#B45309]">
                    + {formatPKR(savedInvoice.taxPkr || 0)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#7A6F5D] block">Final Bill Due</span>
                  <strong className="font-mono text-base font-extrabold text-[#1E1B18]">
                    {formatPKR(savedInvoice.totalPayablePkr)}
                  </strong>
                </div>
              </div>

              {savedInvoice.notes && (
                <div className="rounded-xl bg-white border border-[#E7E0D5] px-4 py-2.5 text-xs text-[#574E42]">
                  <strong className="text-[#1E1B18]">Special Scheme / Note:</strong> {savedInvoice.notes}
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-white border-t border-[#E7E0D5] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <button
                type="button"
                data-testid="modal-open-supplier-bills-btn"
                onClick={() => {
                  onClose();
                  if (onOpenSupplierBills) onOpenSupplierBills();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] hover:bg-white px-4 py-2 text-xs font-bold text-[#1E1B18] cursor-pointer"
              >
                <span>Open Supplier Bills &amp; AP</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#D8CFC2] px-4 py-2 text-xs font-bold text-[#574E42] cursor-pointer"
                >
                  Pay Later
                </button>
                <button
                  type="button"
                  data-testid="modal-pay-now-btn"
                  onClick={() => setStep("paying")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] px-5 py-2.5 text-xs font-bold text-[#1E1B18] cursor-pointer shadow-xs"
                >
                  <CreditCard className="h-4 w-4" />
                  Pay Now ({formatPKR(currentBalance)})
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* STEP 2B: PROCESS PAYMENT DIRECTLY AGAINST THE SAVED INVOICE     */}
        {/* =============================================================== */}
        {step === "paying" && savedInvoice && (
          <form onSubmit={handleConfirmPaymentSubmit} className="flex-1 flex flex-col min-h-0" data-testid="modal-payment-form">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 text-xs">
              <div className="rounded-xl bg-[#FEF9C3]/65 border border-[#F59E0B]/40 p-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#1E1B18]">
                    {savedInvoice.invoiceNumber} · {savedInvoice.supplierName}
                  </p>
                  <p className="text-[11px] text-[#6B6359]">
                    Final Bill {formatPKR(savedInvoice.totalPayablePkr)} · Paid so far{" "}
                    {formatPKR(savedInvoice.paidAmountPkr || 0)}
                  </p>
                </div>
                <span className="rounded-lg bg-white border border-[#E7E0D5] px-3 py-1.5 font-mono font-extrabold text-[#B45309]">
                  Balance Due: {formatPKR(currentBalance)}
                </span>
              </div>

              <div className="rounded-xl bg-white border border-[#E7E0D5] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="modal-pay-amount" className="block font-bold text-[#574E42] mb-1">
                    Payment Amount (PKR) <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="modal-pay-amount"
                    data-testid="modal-pay-amount-input"
                    type="number"
                    min={1}
                    max={Math.max(1, currentBalance)}
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-mono text-sm font-extrabold text-[#1E1B18]"
                  />
                </div>

                <div>
                  <label htmlFor="modal-pay-method" className="block font-bold text-[#574E42] mb-1">
                    Payment Method
                  </label>
                  <SearchableSelect
                    id="modal-pay-method"
                    data-testid="modal-pay-method-select"
                    value={payMethod}
                    onChange={(e) => {
                      const next = e.target.value;
                      setPayMethod(next);
                      setPayAccount(next === "Cash" ? "Cash Drawer" : "Meezan Bank Main");
                    }}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-semibold text-[#1E1B18]"
                  >
                    <option value="Bank Transfer">Bank Transfer (IBFT / Raast)</option>
                    <option value="Cash">Cash</option>
                    <option value="Cheque">Cheque</option>
                  </SearchableSelect>
                </div>

                <div>
                  <label htmlFor="modal-pay-account" className="block font-bold text-[#574E42] mb-1">
                    Paid From Account
                  </label>
                  <SearchableSelect
                    id="modal-pay-account"
                    value={payMethod === "Cash" ? "Cash Drawer" : payAccount}
                    onChange={(e) => setPayAccount(e.target.value)}
                    disabled={payMethod === "Cash"}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-semibold disabled:opacity-70"
                  >
                    <option value="Meezan Bank Main">Meezan Bank Main</option>
                    <option value="Cash Drawer">Cash Drawer</option>
                  </SearchableSelect>
                </div>

                <div>
                  <label htmlFor="modal-pay-ref" className="block font-bold text-[#574E42] mb-1">
                    Receipt / IBFT Reference #
                  </label>
                  <input
                    id="modal-pay-ref"
                    data-testid="modal-pay-ref-input"
                    type="text"
                    value={payReference}
                    onChange={(e) => setPayReference(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-mono font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-white border-t border-[#E7E0D5] flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#D8CFC2] px-4 py-2 text-xs font-bold text-[#574E42] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="modal-confirm-payment-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                <Wallet className="h-4 w-4" />
                Confirm &amp; Record Payment
              </button>
            </div>
          </form>
        )}

        {/* =============================================================== */}
        {/* STEP 2C: PAYMENT RECORDED CONFIRMATION                          */}
        {/* =============================================================== */}
        {step === "paid" && savedInvoice && recordedPayment && (
          <div className="flex-1 flex flex-col min-h-0" data-testid="modal-payment-done-view">
            <div className="flex-1 overflow-y-auto px-6 py-6 text-center space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center mx-auto">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="font-display text-lg font-extrabold text-[#1E1B18]">
                Payment of {formatPKR(recordedPayment.amountPkr)} Recorded!
              </h3>
              <p className="text-xs text-[#574E42] max-w-md mx-auto">
                Invoice <strong>{savedInvoice.invoiceNumber}</strong> ({savedInvoice.supplierName}) is now marked{" "}
                <strong className="text-[#15803D]">{savedInvoice.status}</strong> via {recordedPayment.method} (
                {recordedPayment.account}) and posted to Accounts Payable &amp; General Ledger.
              </p>
            </div>
            <div className="px-6 py-4 bg-white border-t border-[#E7E0D5] flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenSupplierBills) onOpenSupplierBills();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-4 py-2 text-xs font-bold text-[#1E1B18] cursor-pointer"
              >
                View in Supplier Bills &amp; AP
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                data-testid="modal-done-btn"
                onClick={onClose}
                className="rounded-xl bg-[#1E1B18] px-5 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export { SupplierInvoiceFromPoModal };
