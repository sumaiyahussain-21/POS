import { useMemo, useRef, useState } from "react";
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Printer,
  CreditCard,
  Banknote,
  Split,
  Tag,
  Search,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Wifi,
  WifiOff,
  RefreshCw,
  FileText,
  Lock,
  Receipt,
  X,
  SlidersHorizontal,
  Boxes
} from "lucide-react";
import {
  formatPKR,
  getAllowedOrderStatuses,
  getMenuItemAvailability,
  isOrderStatusLocked
} from "../../utils/storeLogic";
import {
  calculatePosTotals,
  computeShiftClosingSummary,
  generateNextTokenNumber,
  validateAndApplyPromoCode,
  validateSplitPayment
} from "../../utils/erpExtensions";
import { getPaymentDestinationForMethod } from "../../utils/erpAdvancedLogic";
import { downloadSalesInvoicePdf } from "../../utils/invoicePdf";
import { downloadStyledExcelSheet, readSpreadsheetFileAsRows } from "../../utils/excelExport";
import { SearchableSelect } from "../ui/SearchableSelect";

const POS_CATEGORIES = [
  "All",
  "Everyday Value",
  "Signature Burgers",
  "Crispy Box Deals",
  "Fries & Sides",
  "Beverages"
];

function PosSalesModule({
  screen, // 'pos-terminal' | 'sales-ledger' | 'sales-invoices' | 'shift-zreport'
  menu,
  inventory,
  orders,
  erp,
  adminUser,
  isOffline,
  offlineQueueCount,
  onSyncOfflineQueue,
  onCreatePosCheckoutOrder,
  onChangeOrderStatus,
  onDeleteOrder,
  onRecordInvoicePayment,
  onCreateSalesInvoiceFromOrder,
  onImportSalesOrdersRows,
  onInspectOrderDeduction,
  onNavigateToInvoices,
  onCloseShiftZReport,
  onOpenNewShift
}) {
  const salesCsvInputRef = useRef(null);
  const [invoiceCreateBusyId, setInvoiceCreateBusyId] = useState(null);
  const [ledgerInvoiceNotice, setLedgerInvoiceNotice] = useState(null);
  // ---- Screen 3: POS Checkout Terminal State ----
  const [posType, setPosType] = useState("POS Takeaway"); // 'POS Dine-In' | 'POS Takeaway'
  const [posCategory, setPosCategory] = useState("All");
  const [posSearch, setPosSearch] = useState("");
  const [posCart, setPosCart] = useState([]);
  const [posCustomerName, setPosCustomerName] = useState("Walk-in Guest");
  const [posPhone, setPosPhone] = useState("");
  const [posPromoCode, setPosPromoCode] = useState("");
  const [posAppliedPromo, setPosAppliedPromo] = useState(null);
  const [posManualDiscount, setPosManualDiscount] = useState(0);
  const [paymentMode, setPaymentMode] = useState("Cash"); // 'Cash' | 'Card' | 'Split'
  const [splitCash, setSplitCash] = useState("");
  const [splitCard, setSplitCard] = useState("");
  const [modPickerItem, setModPickerItem] = useState(null);
  const [pickedModIds, setPickedModIds] = useState([]);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [posError, setPosError] = useState(null);

  // ---- Screen 5: Sales Orders Ledger State ----
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerChannel, setLedgerChannel] = useState("All");
  const [ledgerStatus, setLedgerStatus] = useState("All");
  const [ledgerSort, setLedgerSort] = useState("newest");
  const [ledgerPage, setLedgerPage] = useState(1);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState(null);

  // ---- Screen 6: Sales Invoices State ----
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("All");
  const [previewInvoice, setPreviewInvoice] = useState(null);

  // ---- Screen 7: Shift Closing & Z-Report State ----
  const [countedCashInput, setCountedCashInput] = useState("");
  const [shiftNotes, setShiftNotes] = useState("");
  const [confirmCloseShift, setConfirmCloseShift] = useState(false);
  const [newShiftFloat, setNewShiftFloat] = useState("15000");

  const activeModifiers = useMemo(
    () => (erp?.modifiers || []).filter((m) => m.active !== false),
    [erp?.modifiers]
  );
  const taxRatePct = erp?.systemSettings?.taxRatePct ?? 16;
  const taxInclusive = erp?.systemSettings?.taxInclusive ?? true;
  const nextToken = useMemo(() => generateNextTokenNumber(orders), [orders]);

  // Filtered POS grid
  const filteredPosMenu = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return menu.filter((item) => {
      if (posCategory !== "All" && item.category !== posCategory) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
    });
  }, [menu, posCategory, posSearch]);

  const posTotals = useMemo(() => {
    const discountPkr = (posAppliedPromo?.discountPkr || 0) + Math.max(0, Number(posManualDiscount) || 0);
    return calculatePosTotals(posCart, {
      discountPkr,
      taxRatePct,
      taxInclusive
    });
  }, [posCart, posAppliedPromo, posManualDiscount, taxRatePct, taxInclusive]);

  const addPosCartLine = (item, modifiers = []) => {
    const modKey = modifiers.map((m) => m.id).sort().join(",");
    const lineKey = `${item.id}::${modKey}`;
    const modExtra = modifiers.reduce((s, m) => s + m.pricePkr, 0);
    const unitPrice = item.pricePkr + modExtra;
    setPosCart((prev) => {
      const existing = prev.find((l) => l.lineKey === lineKey);
      if (existing) {
        return prev.map((l) => (l.lineKey === lineKey ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        {
          lineKey,
          menuItemId: item.id,
          name: modifiers.length > 0 ? `${item.name} (+${modifiers.map((m) => m.name).join(", ")})` : item.name,
          baseName: item.name,
          pricePkr: unitPrice,
          quantity: 1,
          modifiers
        }
      ];
    });
    setPosError(null);
  };

  const handlePosApplyPromo = () => {
    const res = validateAndApplyPromoCode(posPromoCode, posTotals.subtotal, erp?.promoCodes || []);
    if (!res.valid) {
      setPosAppliedPromo(null);
      setPosError(res.reason);
      return;
    }
    setPosAppliedPromo(res);
    setPosError(null);
  };

  const handleCompletePosSale = () => {
    if (posCart.length === 0) {
      setPosError("Add at least one item to complete checkout.");
      return;
    }
    let paymentBreakdown = {
      cashPkr: paymentMode === "Cash" ? posTotals.grandTotal : 0,
      cardPkr: paymentMode === "Card" ? posTotals.grandTotal : 0
    };
    if (paymentMode === "Split") {
      const cashNum = Number(splitCash) || 0;
      const cardNum = Number(splitCard) || 0;
      const check = validateSplitPayment(posTotals.grandTotal, cashNum, cardNum);
      if (!check.valid) {
        setPosError(check.reason);
        return;
      }
      paymentBreakdown = { cashPkr: cashNum, cardPkr: cardNum };
    }

    const created = onCreatePosCheckoutOrder({
      source: posType,
      fulfillmentType: posType === "POS Dine-In" ? "Dine-In" : "Pickup",
      customerName: posCustomerName.trim() || "Walk-in Guest",
      whatsappNumber: posPhone.trim() || "Walk-in Counter",
      tokenNumber: nextToken,
      items: posCart.map((l) => ({
        menuItemId: l.menuItemId,
        name: l.name,
        pricePkr: l.pricePkr,
        quantity: l.quantity,
        modifiers: l.modifiers || []
      })),
      subtotalPkr: posTotals.subtotal,
      discountPkr: posTotals.discount,
      promoCode: posAppliedPromo?.promo?.code,
      taxPkr: posTotals.tax,
      totalPkr: posTotals.grandTotal,
      paymentMethod: paymentMode,
      paymentBreakdown,
      cashierName: adminUser?.name || "Cashier"
    });

    setReceiptOrder(created);
    setPosCart([]);
    setPosAppliedPromo(null);
    setPosPromoCode("");
    setPosManualDiscount(0);
    setSplitCash("");
    setSplitCard("");
    setPosCustomerName("Walk-in Guest");
    setPosPhone("");
    setPosError(null);
  };

  // ==================== SCREEN 3: POS CHECKOUT TERMINAL ====================
  if (screen === "pos-terminal") {
    return (
      <div className="space-y-4">
        {/* Top Bar: Mode Switcher + Token Badge + Offline Sync */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-[#E7E0D5] px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-xl bg-[#EFE9DF] p-1 border border-[#E7E0D5]">
              {["POS Takeaway", "POS Dine-In"].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPosType(mode)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    posType === mode
                      ? "bg-[#1E1B18] text-[#FDE047] shadow-xs"
                      : "text-[#574E42] hover:text-[#1E1B18]"
                  }`}
                >
                  {mode === "POS Dine-In" ? "Dine-In Counter" : "Takeaway Counter"}
                </button>
              ))}
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#FEF9C3] border border-[#F59E0B]/40 px-3 py-1.5 text-xs font-mono font-bold text-[#B45309]">
              Next Token: {nextToken}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                isOffline
                  ? "bg-[#FEF9C3] border-[#F59E0B]/40 text-[#B45309]"
                  : "bg-[#DCFCE7] border-emerald-200 text-[#15803D]"
              }`}
            >
              {isOffline ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
              {isOffline ? "Offline Cache Active" : "Online Synced"}
              {offlineQueueCount > 0 && ` (${offlineQueueCount} queued)`}
            </span>
            {offlineQueueCount > 0 && (
              <button
                type="button"
                onClick={onSyncOfflineQueue}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-3 py-1.5 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sync Now
              </button>
            )}
          </div>
        </div>

        {/* Main 2-Column POS Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Touch Product Grid */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-4">
            <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#786F63]" />
                  <input
                    type="search"
                    value={posSearch}
                    onChange={(e) => setPosSearch(e.target.value)}
                    placeholder="Quick search POS menu item..."
                    className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] pl-9 pr-3 py-2 text-sm text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POS_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPosCategory(cat)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                      posCategory === cat
                        ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                        : "bg-[#FAF6EC] text-[#574E42] border-[#E7E0D5] hover:border-[#1E1B18]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {filteredPosMenu.map((item) => {
                const avail = getMenuItemAvailability(item, inventory);
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl bg-white border border-[#E7E0D5] p-3.5 flex flex-col justify-between gap-2.5 transition-all ${
                      avail.available ? "hover:border-[#F59E0B] hover:shadow-sm" : "opacity-60"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#786F63]">{item.category}</span>
                        {!avail.available && (
                          <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                            Out
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-sm font-bold text-[#1E1B18] mt-1 leading-snug">
                        {item.name}
                      </h3>
                      <p className="font-mono text-sm font-bold text-[#B45309] mt-1">
                        {formatPKR(item.pricePkr)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 pt-2 border-t border-[#F3EEE6]">
                      <button
                        type="button"
                        disabled={!avail.available}
                        onClick={() => addPosCartLine(item)}
                        data-testid={`pos-add-${item.id}`}
                        className={`flex-1 inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition-colors ${
                          avail.available
                            ? "bg-[#F59E0B] text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
                            : "bg-[#EFE9DF] text-[#8C8275] cursor-not-allowed"
                        }`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add
                      </button>
                      {avail.available && activeModifiers.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setModPickerItem(item);
                            setPickedModIds([]);
                          }}
                          title="Add with modifiers"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] text-[#574E42] hover:border-[#1E1B18] cursor-pointer"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Active Ticket & Payment Panel */}
          <div className="lg:col-span-5 xl:col-span-4 rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-4 sticky top-20">
            <div className="flex items-center justify-between border-b border-[#EFE9DF] pb-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#1E1B18] flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-[#B45309]" />
                  Current POS Ticket
                </h2>
                <p className="text-xs text-[#6B6359]">
                  {posType} · Token <strong className="font-mono text-[#1E1B18]">{nextToken}</strong>
                </p>
              </div>
              {posCart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPosCart([])}
                  className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Guest Name & Phone */}
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={posCustomerName}
                onChange={(e) => setPosCustomerName(e.target.value)}
                placeholder="Customer name"
                className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none"
              />
              <input
                type="tel"
                value={posPhone}
                onChange={(e) => setPosPhone(e.target.value)}
                placeholder="Phone (optional)"
                className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none"
              />
            </div>

            {/* Ticket Lines */}
            {posCart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D8CFC2] bg-[#FAF6EC]/60 py-8 text-center text-xs text-[#786F63]">
                Tap any menu item on the left to build a POS ticket.
              </div>
            ) : (
              <ul className="divide-y divide-[#F3EEE6] max-h-56 overflow-y-auto pr-1">
                {posCart.map((line) => (
                  <li key={line.lineKey} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#1E1B18] truncate">{line.name}</p>
                      <p className="font-mono text-[11px] text-[#6B6359]">
                        {formatPKR(line.pricePkr)} × {line.quantity} ={" "}
                        <strong className="text-[#1E1B18]">{formatPKR(line.pricePkr * line.quantity)}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPosCart((prev) =>
                            prev
                              .map((l) => (l.lineKey === line.lineKey ? { ...l, quantity: l.quantity - 1 } : l))
                              .filter((l) => l.quantity > 0)
                          )
                        }
                        className="h-6 w-6 rounded-md border border-[#E7E0D5] flex items-center justify-center hover:bg-[#FAF6EC] cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-mono text-xs font-bold">{line.quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPosCart((prev) =>
                            prev.map((l) => (l.lineKey === line.lineKey ? { ...l, quantity: l.quantity + 1 } : l))
                          )
                        }
                        className="h-6 w-6 rounded-md bg-[#1E1B18] text-[#FDE047] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* Promo & Discount */}
            <div className="space-y-2 pt-2 border-t border-[#EFE9DF]">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={posPromoCode}
                  onChange={(e) => setPosPromoCode(e.target.value.toUpperCase())}
                  placeholder="Promo code (e.g. ZINGER15)"
                  className="flex-1 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-1.5 text-xs font-mono uppercase text-[#1E1B18]"
                />
                <button
                  type="button"
                  onClick={handlePosApplyPromo}
                  className="rounded-xl bg-[#EFE9DF] border border-[#D8CFC2] px-3 py-1.5 text-xs font-bold text-[#1E1B18] hover:bg-[#1E1B18] hover:text-[#FDE047] cursor-pointer"
                >
                  Apply
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#6B6359]">Extra Discount (PKR)</span>
                <input
                  type="number"
                  min={0}
                  value={posManualDiscount}
                  onChange={(e) => setPosManualDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-24 rounded-lg border border-[#D8CFC2] bg-[#FAF6EC] px-2 py-1 text-right font-mono text-xs"
                />
              </div>
            </div>

            {/* Totals */}
            <div className="rounded-xl bg-[#FAF6EC] border border-[#E7E0D5] p-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#574E42]">
                <span>Subtotal</span>
                <span className="font-mono font-semibold">{formatPKR(posTotals.subtotal)}</span>
              </div>
              {posTotals.discount > 0 && (
                <div className="flex justify-between text-[#15803D]">
                  <span>Discount</span>
                  <span className="font-mono font-bold">-{formatPKR(posTotals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#6B6359]">
                <span>Tax ({taxRatePct}% {taxInclusive ? "incl." : "excl."})</span>
                <span className="font-mono">{formatPKR(posTotals.tax)}</span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-[#E7E0D5] text-sm font-bold text-[#1E1B18]">
                <span>Grand Total</span>
                <span className="font-mono text-base text-[#B45309]">{formatPKR(posTotals.grandTotal)}</span>
              </div>
            </div>

            {/* Payment Method: Cash / Card / Split */}
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "Cash", icon: Banknote },
                  { id: "Card", icon: CreditCard },
                  { id: "Split", icon: Split }
                ].map(({ id, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setPaymentMode(id);
                      if (id === "Split" && posTotals.grandTotal > 0) {
                        const half = Math.round(posTotals.grandTotal / 2);
                        setSplitCash(String(half));
                        setSplitCard(String(posTotals.grandTotal - half));
                      }
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold cursor-pointer ${
                      paymentMode === id
                        ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                        : "bg-white text-[#574E42] border-[#E7E0D5]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {id}
                  </button>
                ))}
              </div>

              {paymentMode === "Split" && (
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#FEF9C3]/60 border border-[#F59E0B]/40 p-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-[#574E42] mb-1">Cash (PKR)</label>
                    <input
                      type="number"
                      min={0}
                      value={splitCash}
                      onChange={(e) => setSplitCash(e.target.value)}
                      className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#574E42] mb-1">Card (PKR)</label>
                    <input
                      type="number"
                      min={0}
                      value={splitCard}
                      onChange={(e) => setSplitCard(e.target.value)}
                      className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>
              )}
            </div>

            {posError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-[#B91C1C]">
                {posError}
              </div>
            )}

            <button
              type="button"
              onClick={handleCompletePosSale}
              data-testid="pos-complete-sale-btn"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white hover:bg-[#1EBE5D] cursor-pointer shadow-xs"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Charge &amp; Send to KDS ({formatPKR(posTotals.grandTotal)})</span>
            </button>
          </div>
        </div>

        {/* Modifier Picker Modal */}
        {modPickerItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setModPickerItem(null)} />
            <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-[#E7E0D5] shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 bg-[#FAF6EC] border-b border-[#EFE9DF]">
                <h3 className="font-display text-sm font-bold text-[#1E1B18]">
                  Modifiers for {modPickerItem.name}
                </h3>
                <button type="button" onClick={() => setModPickerItem(null)} className="cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-4 space-y-2 max-h-64 overflow-y-auto">
                {activeModifiers.map((mod) => {
                  const checked = pickedModIds.includes(mod.id);
                  return (
                    <label
                      key={mod.id}
                      className={`flex items-center justify-between rounded-xl border p-2.5 cursor-pointer text-xs ${
                        checked ? "bg-[#FEF9C3]/70 border-[#F59E0B]" : "border-[#E7E0D5]"
                      }`}
                    >
                      <span className="flex items-center gap-2 font-semibold text-[#1E1B18]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setPickedModIds((prev) =>
                              prev.includes(mod.id) ? prev.filter((x) => x !== mod.id) : [...prev, mod.id]
                            )
                          }
                        />
                        {mod.name}
                      </span>
                      <span className="font-mono font-bold text-[#B45309]">+{formatPKR(mod.pricePkr)}</span>
                    </label>
                  );
                })}
              </div>
              <div className="px-4 py-3 border-t border-[#EFE9DF] flex justify-end gap-2 bg-[#FAF6EC]">
                <button
                  type="button"
                  onClick={() => setModPickerItem(null)}
                  className="rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const mods = activeModifiers.filter((m) => pickedModIds.includes(m.id));
                    addPosCartLine(modPickerItem, mods);
                    setModPickerItem(null);
                  }}
                  className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
                >
                  Add to Ticket
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Printable Thermal Receipt Modal */}
        {receiptOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="fixed inset-0 bg-[#1E1B18]/50" onClick={() => setReceiptOrder(null)} />
            <div className="relative z-10 w-full max-w-sm rounded-2xl bg-white border border-[#E7E0D5] shadow-2xl p-5 space-y-3">
              <div className="text-center border-b border-dashed border-[#D8CFC2] pb-3">
                <p className="font-display text-base font-extrabold text-[#1E1B18]">BITEFLOW BURGERS</p>
                <p className="text-[11px] text-[#6B6359]">MM Alam Rd, Gulberg III, Lahore</p>
                <p className="mt-2 inline-block rounded-lg bg-[#1E1B18] px-3 py-1 font-mono text-sm font-bold text-[#FDE047]">
                  TOKEN {receiptOrder.tokenNumber || "T-101"}
                </p>
                <p className="text-[11px] font-mono text-[#574E42] mt-1">
                  Order #{receiptOrder.orderNumber} · {receiptOrder.source}
                </p>
              </div>
              <div className="space-y-1.5 text-xs font-mono">
                {receiptOrder.items.map((it, i) => (
                  <div key={i} className="flex justify-between gap-2">
                    <span className="truncate">
                      {it.quantity}x {it.name}
                    </span>
                    <span className="shrink-0">{formatPKR(it.pricePkr * it.quantity)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-dashed border-[#D8CFC2] pt-2.5 space-y-1 text-xs font-mono">
                {receiptOrder.discountPkr > 0 && (
                  <div className="flex justify-between text-[#15803D]">
                    <span>Discount</span>
                    <span>-{formatPKR(receiptOrder.discountPkr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#6B6359]">
                  <span>Sales Tax</span>
                  <span>{formatPKR(receiptOrder.taxPkr || 0)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#1E1B18] pt-1">
                  <span>TOTAL ({receiptOrder.paymentMethod || "Cash"})</span>
                  <span>{formatPKR(receiptOrder.totalPkr)}</span>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E1B18] py-2.5 text-xs font-bold text-[#FDE047] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptOrder(null)}
                  className="rounded-xl border border-[#D8CFC2] px-4 py-2.5 text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== SCREEN 5: ALL SALES ORDERS LEDGER ====================
  if (screen === "sales-ledger") {
    const filtered = orders
      .filter((o) => {
        if (ledgerChannel !== "All" && o.source !== ledgerChannel) return false;
        if (ledgerStatus !== "All" && o.status !== ledgerStatus) return false;
        if (ledgerSearch.trim()) {
          const q = ledgerSearch.toLowerCase();
          return (
            o.orderNumber.toLowerCase().includes(q) ||
            o.customerName.toLowerCase().includes(q) ||
            (o.tokenNumber || "").toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (ledgerSort === "highest") return b.totalPkr - a.totalPkr;
        if (ledgerSort === "lowest") return a.totalPkr - b.totalPkr;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    const pageSize = 8;
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const safePage = Math.min(ledgerPage, totalPages);
    const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

    const exportExcel = () => {
      downloadStyledExcelSheet({
        filename: "biteflow-sales-orders.xlsx",
        sheetName: "All Sales Orders",
        reportTitle: "BiteFlow Burgers — All Sales Orders Ledger",
        headers: [
          "Order #",
          "Token",
          "Date",
          "Customer",
          "Channel",
          "Fulfillment",
          "Items Ordered",
          "Payment",
          "Status",
          "Total (PKR)"
        ],
        rows: filtered.map((o) => [
          o.orderNumber,
          o.tokenNumber || "-",
          String(o.createdAt || "").slice(0, 16).replace("T", " "),
          o.customerName,
          o.source,
          o.fulfillmentType,
          (o.items || []).map((it) => `${it.quantity}x ${it.name}`).join(", "),
          o.paymentMethod || "Cash",
          o.status,
          Number(o.totalPkr) || 0
        ]),
        numericColumnIndices: [9]
      });
    };

    const invoiceByOrderKey = new Map();
    for (const inv of erp?.salesInvoices || []) {
      if (inv.orderId) invoiceByOrderKey.set(inv.orderId, inv);
      if (inv.orderNumber) invoiceByOrderKey.set(inv.orderNumber, inv);
    }

    const handleCreateInvoiceClick = async (order) => {
      if (!onCreateSalesInvoiceFromOrder) return;
      setInvoiceCreateBusyId(order.id);
      setLedgerInvoiceNotice(null);
      try {
        const res = await onCreateSalesInvoiceFromOrder(order);
        if (res?.ok && res.invoice) {
          setLedgerInvoiceNotice({
            tone: "success",
            text: `Invoice ${res.invoice.invoiceNumber} created for #${order.orderNumber} and synced to Sales Invoices & Pay.`,
            invoiceNumber: res.invoice.invoiceNumber
          });
        } else {
          setLedgerInvoiceNotice({
            tone: "error",
            text: res?.error || "Unable to create invoice for this order."
          });
        }
      } finally {
        setInvoiceCreateBusyId(null);
      }
    };

    return (
      <div className="space-y-4">
        {ledgerInvoiceNotice && (
          <div
            role="status"
            data-testid="ledger-invoice-notice"
            className={`rounded-2xl border px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
              ledgerInvoiceNotice.tone === "error"
                ? "bg-red-50 border-red-200 text-[#B91C1C]"
                : "bg-[#DCFCE7] border-emerald-200 text-[#15803D]"
            }`}
          >
            <span className="font-semibold">{ledgerInvoiceNotice.text}</span>
            <div className="flex items-center gap-2">
              {ledgerInvoiceNotice.tone === "success" && onNavigateToInvoices && (
                <button
                  type="button"
                  data-testid="goto-sales-invoices-btn"
                  onClick={onNavigateToInvoices}
                  className="rounded-lg bg-[#1E1B18] px-3 py-1 text-[11px] font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
                >
                  Open Sales Invoices &amp; Pay
                </button>
              )}
              <button
                type="button"
                onClick={() => setLedgerInvoiceNotice(null)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#786F63]" />
              <input
                type="search"
                value={ledgerSearch}
                onChange={(e) => {
                  setLedgerSearch(e.target.value);
                  setLedgerPage(1);
                }}
                placeholder="Search order #, token, customer..."
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] pl-9 pr-3 py-2 text-xs text-[#1E1B18]"
              />
            </div>
            <SearchableSelect
              aria-label="Filter orders by channel"
              searchPlaceholder="Search channel..."
              value={ledgerChannel}
              onChange={(e) => {
                setLedgerChannel(e.target.value);
                setLedgerPage(1);
              }}
              className="rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-semibold min-w-[140px]"
            >
              <option value="All">All Channels</option>
              <option value="Website">Website</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="POS (Dine-In)">POS (Dine-In)</option>
              <option value="POS (Takeaway)">POS (Takeaway)</option>
              <option value="POS Dine-In">POS Dine-In</option>
              <option value="POS Takeaway">POS Takeaway</option>
            </SearchableSelect>
            <SearchableSelect
              aria-label="Filter orders by status"
              searchPlaceholder="Search status..."
              value={ledgerStatus}
              onChange={(e) => {
                setLedgerStatus(e.target.value);
                setLedgerPage(1);
              }}
              className="rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-semibold min-w-[130px]"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Preparing">Preparing</option>
              <option value="Ready">Ready</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </SearchableSelect>
            <SearchableSelect
              aria-label="Sort orders"
              searchPlaceholder="Sort by..."
              value={ledgerSort}
              onChange={(e) => setLedgerSort(e.target.value)}
              className="rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-semibold min-w-[135px]"
            >
              <option value="newest">Newest First</option>
              <option value="highest">Highest Value</option>
              <option value="lowest">Lowest Value</option>
            </SearchableSelect>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={salesCsvInputRef}
              type="file"
              accept=".csv,.xlsx,.xls,text/csv"
              data-testid="sales-csv-file-input"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  const rows = await readSpreadsheetFileAsRows(file);
                  const res = onImportSalesOrdersRows
                    ? onImportSalesOrdersRows(rows, file.name)
                    : { ok: false, errors: ["Import handler not connected."] };
                  if (res?.ok) {
                    setLedgerInvoiceNotice({
                      tone: "success",
                      text: res.summary
                    });
                  } else {
                    setLedgerInvoiceNotice({
                      tone: "error",
                      text: res?.errors?.join(" · ") || "Failed to import sales orders CSV."
                    });
                  }
                } catch (err) {
                  setLedgerInvoiceNotice({
                    tone: "error",
                    text: err?.message || "Unexpected error while reading uploaded CSV file."
                  });
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              data-testid="import-sales-csv-btn"
              onClick={() => salesCsvInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E1B18]/20 bg-[#FEF9C3] px-3.5 py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import CSV
            </button>
            <button
              type="button"
              data-testid="export-sales-excel-btn"
              onClick={exportExcel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-3.5 py-2 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export Excel (.xlsx)
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF6EC] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-3">Order / Token</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Invoice &amp; Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {paged.map((o) => {
                  const linkedInvoice =
                    invoiceByOrderKey.get(o.id) || invoiceByOrderKey.get(o.orderNumber);
                  return (
                    <tr key={o.id} className="hover:bg-[#FAF6EC]/60">
                      <td className="px-4 py-3 font-mono font-bold text-[#1E1B18]">
                        #{o.orderNumber}
                        {o.tokenNumber && (
                          <span className="ml-1.5 rounded bg-[#FEF9C3] px-1.5 py-0.5 text-[10px] text-[#B45309]">
                            {o.tokenNumber}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1E1B18]">{o.customerName}</p>
                        <p className="text-[11px] text-[#786F63]">{o.fulfillmentType}</p>
                      </td>
                      <td className="px-4 py-3">{o.source}</td>
                      <td className="px-4 py-3 text-[#574E42]">
                        <p>{o.items.map((it) => `${it.quantity}× ${it.name}`).join(", ")}</p>
                        {o.status === "Cancelled" && (
                          <p className="text-[11px] font-semibold text-[#B91C1C] mt-0.5">
                            Cancelled by {o.cancelledBy || "Customer"}
                            {o.cancelReason ? ` · ${o.cancelReason}` : ""}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold">{o.paymentMethod || "Cash"}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isOrderStatusLocked(o.status) ? (
                          <span
                            data-testid={`locked-status-${o.orderNumber}`}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                              o.status === "Delivered"
                                ? "border-[#25D366]/45 bg-[#DCFCE7] text-[#15803D]"
                                : "border-red-200 bg-red-50 text-[#B91C1C]"
                            }`}
                            title={
                              o.status === "Delivered"
                                ? "Order Delivered — final status locked"
                                : "Order Cancelled — final status locked"
                            }
                          >
                            {o.status === "Delivered" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>{o.status}</span>
                          </span>
                        ) : (
                          <SearchableSelect
                            aria-label={`Status for ${o.orderNumber}`}
                            data-testid={`order-status-select-${o.orderNumber}`}
                            searchPlaceholder="Search status..."
                            value={o.status}
                            onChange={(e) => onChangeOrderStatus(o.id, e.target.value)}
                            className="rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1 text-xs font-semibold min-w-[118px]"
                          >
                            {getAllowedOrderStatuses(o.status).map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </SearchableSelect>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-bold ${
                          o.status === "Cancelled" ? "line-through text-[#B91C1C]" : "text-[#1E1B18]"
                        }`}
                      >
                        {formatPKR(o.totalPkr)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {o.status !== "Delivered" && o.status !== "Cancelled" && (
                            <button
                              type="button"
                              data-testid={`deliver-order-btn-${o.orderNumber}`}
                              onClick={() => onChangeOrderStatus(o.id, "Delivered")}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FEF9C3] border border-[#F59E0B]/60 px-2.5 py-1 text-[11px] font-bold text-[#B45309] hover:bg-[#FAF6EC] whitespace-nowrap cursor-pointer"
                              title="Mark Delivered & check deducted inventory backup"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Deliver</span>
                            </button>
                          )}
                          {o.status === "Delivered" && onInspectOrderDeduction && (
                            <button
                              type="button"
                              data-testid={`stock-impact-btn-${o.orderNumber}`}
                              onClick={() => onInspectOrderDeduction(o)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FEF9C3] border border-[#F59E0B]/40 px-2.5 py-1 text-[11px] font-bold text-[#B45309] hover:bg-[#FEF9C3] whitespace-nowrap cursor-pointer"
                              title="View deducted raw materials, remaining backup stock & supplier contacts"
                            >
                              <Boxes className="h-3 w-3" />
                              <span>Stock Alert</span>
                            </button>
                          )}
                          {o.status !== "Cancelled" &&
                            (linkedInvoice ? (
                              <button
                                type="button"
                                data-testid={`view-invoice-btn-${o.orderNumber}`}
                                onClick={() => onNavigateToInvoices?.()}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                                  linkedInvoice.status === "Paid"
                                    ? "bg-[#DCFCE7] border-emerald-200 text-[#15803D] hover:bg-[#DCFCE7]"
                                    : "bg-[#FEF9C3] border-[#F59E0B] text-[#B45309] hover:bg-[#FAF6EC]"
                                }`}
                                title={`Open ${linkedInvoice.invoiceNumber} in Sales Invoices & Pay`}
                              >
                                <Receipt className="h-3 w-3" />
                                <span>
                                  {linkedInvoice.invoiceNumber} ·{" "}
                                  {linkedInvoice.status === "Paid" ? "Paid" : "Pay Now"}
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={invoiceCreateBusyId === o.id}
                                data-testid={`create-invoice-btn-${o.orderNumber}`}
                                onClick={() => handleCreateInvoiceClick(o)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#1E1B18] px-2.5 py-1 text-[11px] font-bold text-[#FDE047] hover:bg-[#332E29] whitespace-nowrap cursor-pointer disabled:opacity-50"
                              >
                                <Receipt className="h-3 w-3" />
                                <span>{invoiceCreateBusyId === o.id ? "Creating..." : "Create Invoice"}</span>
                              </button>
                            ))}
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(o.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#786F63] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
                            title="Delete order"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {paged.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-[#786F63]">
                      No sales orders match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-4 py-3 border-t border-[#EFE9DF] bg-[#FAF6EC]/60 text-xs text-[#6B6359]">
            <span>
              Showing {paged.length} of {filtered.length} orders · Net Active Total{" "}
              <strong className="font-mono text-[#1E1B18]">
                {formatPKR(
                  filtered.filter((o) => o.status !== "Cancelled").reduce((s, o) => s + o.totalPkr, 0)
                )}
              </strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1 font-semibold disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <span className="font-mono font-bold">
                {safePage}/{totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setLedgerPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1 font-semibold disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {confirmDeleteOrderId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setConfirmDeleteOrderId(null)} />
            <div className="relative z-10 max-w-sm w-full rounded-2xl bg-white p-5 border border-[#E7E0D5] shadow-xl space-y-4">
              <h3 className="font-display text-base font-bold text-[#1E1B18]">Delete Sales Order?</h3>
              <p className="text-xs text-[#574E42]">
                This removes the order from the Sales Ledger permanently. Are you sure you want to continue?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOrderId(null)}
                  className="rounded-xl border border-[#D8CFC2] px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteOrder(confirmDeleteOrderId);
                    setConfirmDeleteOrderId(null);
                  }}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Delete Order
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== SCREEN 6: SALES INVOICES & CUSTOMER PAYMENTS ====================
  if (screen === "sales-invoices") {
    const ordersByRef = new Map();
    for (const o of orders || []) {
      ordersByRef.set(o.id, o);
      ordersByRef.set(o.orderNumber, o);
    }

    const enrichInvoice = (inv) => {
      const srcOrder = ordersByRef.get(inv.orderId) || ordersByRef.get(inv.orderNumber);
      const dest = getPaymentDestinationForMethod(inv.paymentMethod || srcOrder?.paymentMethod || "Cash");
      const paidAmt = Number(inv.paidPkr) || 0;
      const totalAmt = Number(inv.totalPkr) || 0;
      const balanceAmt = inv.status === "Cancelled" ? 0 : Math.max(0, totalAmt - paidAmt);
      return {
        ...inv,
        orderStatus: srcOrder?.status || inv.orderStatus || "Delivered",
        invoiceDate: inv.invoiceDate || String(inv.issuedAt || srcOrder?.createdAt || "").slice(0, 10),
        customerContact: inv.customerContact || srcOrder?.whatsappNumber || srcOrder?.phoneNumber || "N/A",
        deliveryAddress: inv.deliveryAddress || srcOrder?.deliveryAddress || "Counter / Dine-In",
        items: Array.isArray(inv.items) && inv.items.length > 0 ? inv.items : srcOrder?.items || [],
        paidPkr: paidAmt,
        balancePkr: balanceAmt,
        paymentDestination:
          inv.paymentDestination ||
          (inv.status === "Paid" ? dest.label : `Pending → ${dest.label}`)
      };
    };

    const invoices = (erp?.salesInvoices || [])
      .map(enrichInvoice)
      .filter((inv) => {
        if (invoiceStatusFilter === "Paid" && inv.status !== "Paid") return false;
        if (invoiceStatusFilter === "Unpaid" && (inv.status === "Paid" || inv.status === "Cancelled")) return false;
        if (invoiceSearch.trim()) {
          const q = invoiceSearch.toLowerCase();
          return (
            inv.invoiceNumber.toLowerCase().includes(q) ||
            inv.orderNumber.toLowerCase().includes(q) ||
            inv.customerName.toLowerCase().includes(q)
          );
        }
        return true;
      });

    const totalInvoiced = invoices.filter((i) => i.status !== "Cancelled").reduce((s, i) => s + i.totalPkr, 0);
    const totalCollected = invoices.filter((i) => i.status !== "Cancelled").reduce((s, i) => s + i.paidPkr, 0);
    const pendingCod = Math.max(0, totalInvoiced - totalCollected);

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
            <p className="text-xs font-semibold text-[#6B6359]">Total Invoiced Sales</p>
            <p className="font-mono text-xl font-bold text-[#1E1B18] mt-1 tabular-nums">{formatPKR(totalInvoiced)}</p>
            <p className="text-[11px] text-[#7A6F5D] mt-0.5">
              Auto-synced from Delivered Sales Orders &amp; POS
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
            <p className="text-xs font-semibold text-[#6B6359]">Collected Payments (GL Synced)</p>
            <p className="font-mono text-xl font-bold text-[#15803D] mt-1 tabular-nums">{formatPKR(totalCollected)}</p>
            <p className="text-[11px] text-[#7A6F5D] mt-0.5">
              Posted to POS Cash Drawer &amp; Meezan Bank GL
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
            <p className="text-xs font-semibold text-[#6B6359]">Uncollected COD / Balance</p>
            <p className="font-mono text-xl font-bold text-[#B45309] mt-1 tabular-nums">{formatPKR(pendingCod)}</p>
            <p className="text-[11px] text-[#7A6F5D] mt-0.5">
              Click Collect Payment below to record Cash / Card / Bank
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4 flex flex-wrap gap-3 items-center justify-between">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#786F63]" />
            <input
              type="search"
              value={invoiceSearch}
              onChange={(e) => setInvoiceSearch(e.target.value)}
              placeholder="Search invoice #, order #, customer..."
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <div className="flex gap-1.5">
            {["All", "Paid", "Unpaid"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setInvoiceStatusFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                  invoiceStatusFilter === st
                    ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                    : "bg-white text-[#574E42] border-[#E7E0D5]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs" data-testid="sales-invoices-table">
              <thead className="bg-[#FAF6EC] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-3">Invoice # &amp; Date</th>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Method &amp; Account</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Total</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Paid / Balance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#FAF6EC]/50" data-testid={`invoice-row-${inv.invoiceNumber}`}>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-mono font-bold text-[#1E1B18]">{inv.invoiceNumber}</p>
                      <p className="font-mono text-[10px] text-[#7A6F5D]">{inv.invoiceDate}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-mono font-semibold text-[#1E1B18]">#{inv.orderNumber}</p>
                      <p className="text-[10px] text-[#15803D] font-semibold">{inv.orderStatus}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#1E1B18]">{inv.customerName}</p>
                      <p className="text-[10px] text-[#7A6F5D] font-mono">{inv.customerContact}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#1E1B18]">{inv.paymentMethod}</p>
                      <p className="text-[10px] text-[#6B6359]">{inv.paymentDestination}</p>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        inv.status === "Cancelled" ? "line-through text-[#B91C1C]" : ""
                      }`}
                    >
                      {formatPKR(inv.totalPkr)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <p className="font-bold text-[#15803D]">{formatPKR(inv.paidPkr)}</p>
                      {inv.balancePkr > 0 && (
                        <p className="text-[10px] font-bold text-[#B45309]">
                          Due: {formatPKR(inv.balancePkr)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                          inv.status === "Cancelled"
                            ? "bg-red-50 text-[#B91C1C]"
                            : inv.status === "Paid"
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-[#FEF9C3] text-[#B45309]"
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {inv.status !== "Paid" && inv.status !== "Cancelled" && (
                          <button
                            type="button"
                            data-testid={`collect-payment-btn-${inv.invoiceNumber}`}
                            onClick={() => onRecordInvoicePayment(inv.id)}
                            className="rounded-lg bg-[#25D366] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#1EBE5D] whitespace-nowrap cursor-pointer"
                          >
                            Collect Payment
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid={`download-invoice-btn-${inv.invoiceNumber}`}
                          onClick={() => downloadSalesInvoicePdf(inv, erp?.systemSettings)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#1E1B18] px-2.5 py-1 text-[11px] font-bold text-[#FDE047] hover:bg-[#332E29] whitespace-nowrap cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(inv)}
                          title="Preview Invoice"
                          className="rounded-lg border border-[#D8CFC2] bg-white px-2 py-1 text-[11px] font-semibold hover:border-[#1E1B18] cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5 inline" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {invoices.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-[#786F63]">
                      No sales invoices match your filter. Generate one from All Sales Orders or POS Checkout.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {previewInvoice && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setPreviewInvoice(null)} />
            <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-[#E7E0D5] p-6 space-y-4 shadow-2xl">
              <div className="flex justify-between items-start border-b border-[#EFE9DF] pb-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#1E1B18]">Tax Sales Invoice</h3>
                  <p className="font-mono text-xs text-[#6B6359]">
                    {previewInvoice.invoiceNumber} · Date {previewInvoice.invoiceDate} · Order #{previewInvoice.orderNumber}
                  </p>
                </div>
                <button type="button" onClick={() => setPreviewInvoice(null)} className="cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] p-3 text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase text-[#7A6F5D]">Billed To</p>
                  <p className="font-bold text-[#1E1B18] mt-0.5">{previewInvoice.customerName}</p>
                  <p className="font-mono text-[11px] text-[#574E42]">{previewInvoice.customerContact}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase text-[#7A6F5D]">Payment</p>
                  <p className="font-bold text-[#1E1B18] mt-0.5">{previewInvoice.status}</p>
                  <p className="text-[11px] text-[#574E42]">{previewInvoice.paymentMethod} ({previewInvoice.channel})</p>
                </div>
              </div>

              {previewInvoice.items?.length > 0 && (
                <div className="rounded-xl border border-[#E7E0D5] overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF6EC] text-[10px] uppercase font-bold text-[#574E42]">
                      <tr>
                        <th className="px-3 py-2">Item</th>
                        <th className="px-2 py-2 text-right">Qty</th>
                        <th className="px-2 py-2 text-right">Unit</th>
                        <th className="px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3EEE6]">
                      {previewInvoice.items.map((it, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-semibold text-[#1E1B18]">{it.name}</td>
                          <td className="px-2 py-2 text-right font-mono">{it.quantity}</td>
                          <td className="px-2 py-2 text-right font-mono">{formatPKR(it.pricePkr)}</td>
                          <td className="px-3 py-2 text-right font-mono font-bold">
                            {formatPKR((Number(it.pricePkr) || 0) * (Number(it.quantity) || 1))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#6B6359]">Subtotal</span>
                  <span className="font-mono tabular-nums">{formatPKR(previewInvoice.subtotalPkr)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B6359]">Discounts</span>
                  <span className="font-mono tabular-nums">-{formatPKR(previewInvoice.discountPkr || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B6359]">Taxes</span>
                  <span className="font-mono tabular-nums">{formatPKR(previewInvoice.taxPkr)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#E7E0D5] text-sm font-bold">
                  <span>Grand Total</span>
                  <span className="font-mono text-[#B45309] tabular-nums">{formatPKR(previewInvoice.totalPkr)}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => downloadSalesInvoicePdf(previewInvoice, erp?.systemSettings)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] px-4 py-2 text-xs font-bold text-[#1E1B18] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Invoice (PDF)
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-4 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== SCREEN 7: SHIFT CLOSING & Z-REPORT ====================
  const shifts = erp?.shifts || [];
  const openShift = shifts.find((s) => s.status === "Open");
  const closedShifts = shifts.filter((s) => s.status === "Closed");
  const liveSummary = openShift
    ? computeShiftClosingSummary(openShift, orders, countedCashInput === "" ? null : Number(countedCashInput))
    : null;

  return (
    <div className="space-y-5">
      {openShift && liveSummary ? (
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE9DF] pb-4">
            <div>
              <span className="inline-block rounded-lg bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D] mb-1">
                Active Shift Open
              </span>
              <h2 className="font-display text-lg font-bold text-[#1E1B18]">
                {openShift.shiftNumber} · Cashier: {openShift.cashierName}
              </h2>
              <p className="text-xs text-[#6B6359]">
                Opened {new Date(openShift.openedAt).toLocaleString()} · Opening Float:{" "}
                <strong className="font-mono text-[#1E1B18]">{formatPKR(openShift.openingFloatPkr)}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2 text-xs font-bold hover:border-[#1E1B18] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print X-Read
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-xl bg-[#FAF6EC] border border-[#E7E0D5] p-3.5">
              <p className="text-[11px] font-semibold text-[#6B6359]">Gross Shift Sales</p>
              <p className="font-mono text-lg font-bold text-[#1E1B18] mt-1">
                {formatPKR(liveSummary.grossSalesPkr)}
              </p>
              <p className="text-[11px] text-[#786F63] mt-0.5">{liveSummary.orderCount} orders</p>
            </div>
            <div className="rounded-xl bg-[#FAF6EC] border border-[#E7E0D5] p-3.5">
              <p className="text-[11px] font-semibold text-[#6B6359]">Cash Collected</p>
              <p className="font-mono text-lg font-bold text-[#15803D] mt-1">
                {formatPKR(liveSummary.cashSalesPkr)}
              </p>
            </div>
            <div className="rounded-xl bg-[#FAF6EC] border border-[#E7E0D5] p-3.5">
              <p className="text-[11px] font-semibold text-[#6B6359]">Card / Digital</p>
              <p className="font-mono text-lg font-bold text-[#1E1B18] mt-1">
                {formatPKR(liveSummary.cardSalesPkr)}
              </p>
            </div>
            <div className="rounded-xl bg-[#FEF9C3]/75 border border-[#F59E0B]/40 p-3.5">
              <p className="text-[11px] font-bold text-[#B45309]">Expected Cash in Drawer</p>
              <p className="font-mono text-lg font-extrabold text-[#1E1B18] mt-1">
                {formatPKR(liveSummary.expectedCashInDrawerPkr)}
              </p>
              <p className="text-[11px] text-[#786F63] mt-0.5">Opening float + cash sales</p>
            </div>
          </div>

          {/* Drawer Count Reconciliation */}
          <div className="rounded-2xl border border-[#E7E0D5] bg-[#FAF6EC]/60 p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label htmlFor="zreport-cash" className="block text-xs font-bold text-[#1E1B18] mb-1.5">
                Actual Counted Drawer Cash (PKR)
              </label>
              <input
                id="zreport-cash"
                type="number"
                min={0}
                value={countedCashInput}
                onChange={(e) => setCountedCashInput(e.target.value)}
                placeholder={String(liveSummary.expectedCashInDrawerPkr)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2.5 text-sm font-mono font-bold text-[#1E1B18]"
              />
            </div>
            <div>
              <label htmlFor="zreport-notes" className="block text-xs font-bold text-[#1E1B18] mb-1.5">
                Handover / Variance Note
              </label>
              <input
                id="zreport-notes"
                type="text"
                value={shiftNotes}
                onChange={(e) => setShiftNotes(e.target.value)}
                placeholder="e.g. Safe drop completed, coins verified"
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2.5 text-xs text-[#1E1B18]"
              />
            </div>
            <button
              type="button"
              onClick={() => setConfirmCloseShift(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E1B18] px-5 py-2.5 text-sm font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              Close Shift &amp; Generate Z-Report
            </button>
          </div>

          {countedCashInput !== "" && liveSummary.variancePkr !== 0 && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
                Math.abs(liveSummary.variancePkr) >= 100
                  ? "bg-red-50 border-red-200 text-[#B91C1C]"
                  : "bg-[#FEF9C3] border-[#F59E0B]/40 text-[#B45309]"
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Cash Drawer Variance: {liveSummary.variancePkr > 0 ? "+" : ""}
                {formatPKR(liveSummary.variancePkr)}
                {Math.abs(liveSummary.variancePkr) >= 100
                  ? " — Will trigger a Shift Cash Variance alert in Notification Center."
                  : ""}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1E1B18]">No Active POS Shift Open</h2>
            <p className="text-xs text-[#6B6359] mt-1">
              Enter your opening cash drawer float to open a new shift for {adminUser?.name || "Cashier"}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={newShiftFloat}
              onChange={(e) => setNewShiftFloat(e.target.value)}
              className="w-36 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-sm font-mono font-bold"
            />
            <button
              type="button"
              onClick={() => onOpenNewShift(Number(newShiftFloat) || 15000)}
              className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
            >
              Open New Shift
            </button>
          </div>
        </div>
      )}

      {/* Historical Z-Reports */}
      <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC]">
          <h3 className="font-display text-sm font-bold text-[#1E1B18]">
            Completed Z-Report History ({closedShifts.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EFE9DF] text-[#6B6359]">
              <tr>
                <th className="px-4 py-2.5">Shift #</th>
                <th className="px-4 py-2.5">Cashier</th>
                <th className="px-4 py-2.5">Closed At</th>
                <th className="px-4 py-2.5 text-right">Gross Sales</th>
                <th className="px-4 py-2.5 text-right">Expected Cash</th>
                <th className="px-4 py-2.5 text-right">Counted Cash</th>
                <th className="px-4 py-2.5 text-right">Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EEE6]">
              {closedShifts.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono font-bold">{s.shiftNumber}</td>
                  <td className="px-4 py-3">{s.cashierName}</td>
                  <td className="px-4 py-3 text-[#6B6359]">
                    {s.closedAt ? new Date(s.closedAt).toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold">{formatPKR(s.grossSalesPkr || 0)}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatPKR(s.expectedCashPkr || 0)}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatPKR(s.countedCashPkr || 0)}</td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-bold ${
                      (s.variancePkr || 0) < 0
                        ? "text-[#B91C1C]"
                        : (s.variancePkr || 0) > 0
                        ? "text-[#15803D]"
                        : "text-[#1E1B18]"
                    }`}
                  >
                    {(s.variancePkr || 0) > 0 ? "+" : ""}
                    {formatPKR(s.variancePkr || 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {confirmCloseShift && openShift && liveSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setConfirmCloseShift(false)} />
          <div className="relative z-10 max-w-md w-full rounded-2xl bg-white p-5 border border-[#E7E0D5] shadow-2xl space-y-4">
            <h3 className="font-display text-base font-bold text-[#1E1B18]">Confirm Shift Closing &amp; Z-Report</h3>
            <p className="text-xs text-[#574E42] leading-relaxed">
              Closing <strong>{openShift.shiftNumber}</strong> will lock cash totals, post a reconciliation entry to the General Ledger, and record a drawer variance of{" "}
              <strong className="font-mono">{formatPKR(liveSummary.variancePkr)}</strong>.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmCloseShift(false)}
                className="rounded-xl border border-[#D8CFC2] px-4 py-2 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const counted =
                    countedCashInput === ""
                      ? liveSummary.expectedCashInDrawerPkr
                      : Number(countedCashInput);
                  onCloseShiftZReport(openShift.id, counted, shiftNotes);
                  setConfirmCloseShift(false);
                  setCountedCashInput("");
                  setShiftNotes("");
                }}
                className="rounded-xl bg-[#1E1B18] px-4 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
              >
                Confirm &amp; Close Shift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { PosSalesModule };
