import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Download,
  FileSpreadsheet,
  Plus,
  Receipt,
  Trash2,
  Wallet
} from "lucide-react";
import { formatPKR } from "../../utils/storeLogic";
import { calculateProductCosting } from "../../utils/erpLogic";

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
  onImportMaterialsCsv
}) {
  // ---- Screen 25: Supplier Bills & AP Payments State ----
  const [billPoId, setBillPoId] = useState(erp?.purchaseOrders?.[0]?.id || "");
  const [billNumber, setBillNumber] = useState(`INV-V${Date.now().toString().slice(-4)}`);
  const [billQty, setBillQty] = useState("20");
  const [billRate, setBillRate] = useState("650");
  const [billTax, setBillTax] = useState("0");
  const [billDueDate, setBillDueDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [payingInvoice, setPayingInvoice] = useState(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("Bank Transfer");
  const [payAccount, setPayAccount] = useState("Meezan Bank Main");
  const [payRef, setPayRef] = useState("IBFT-9042");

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
  const [csvFeedback, setCsvFeedback] = useState(null);

  const invById = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);

  // ==================== SCREEN 25: SUPPLIER BILLS & VENDOR PAYMENTS ====================
  if (screen === "supplier-bills") {
    const bills = erp?.invoices || [];
    const payments = erp?.payments || [];
    const totalOutstanding = bills.reduce(
      (s, b) => s + Math.max(0, b.totalPayablePkr - b.paidAmountPkr),
      0
    );
    const exceptionCount = bills.filter((b) => b.matchStatus === "Exception").length;
    const totalPaidAp = payments.reduce((s, p) => s + p.amountPkr, 0);

    return (
      <div className="space-y-5 animate-tab-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Supplier Bills &amp; Vendor Payments Ledger
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Automated Three-Way Matching (PO vs GRN Accepted vs Supplier Bill) and AP settlements that automatically post to the General Ledger.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
            <p className="text-xs font-semibold text-[#6B6359]">Total AP Outstanding</p>
            <p className="font-mono text-xl font-bold text-[#B45309] mt-1">{formatPKR(totalOutstanding)}</p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
            <p className="text-xs font-semibold text-[#6B6359]">3-Way Match Exceptions</p>
            <p className={`font-mono text-xl font-bold mt-1 ${exceptionCount > 0 ? "text-red-600" : "text-emerald-700"}`}>
              {exceptionCount}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
            <p className="text-xs font-semibold text-[#6B6359]">Vendor Payments Settled</p>
            <p className="font-mono text-xl font-bold text-[#15803D] mt-1">{formatPKR(totalPaidAp)}</p>
          </div>
        </div>

        {/* Enter Supplier Bill (3-Way Match) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!billPoId || !billNumber.trim()) return;
            onCreateInvoice({
              poId: billPoId,
              invoiceNumber: billNumber.trim(),
              invoiceQuantity: Math.max(1, Number(billQty) || 1),
              invoiceUnitPricePkr: Math.max(1, Number(billRate) || 100),
              taxPkr: Math.max(0, Number(billTax) || 0),
              dueDate: billDueDate
            });
            setBillNumber(`INV-V${Date.now().toString().slice(-4)}`);
          }}
          className="rounded-2xl bg-white border border-[#E7E0D5] p-4 grid grid-cols-2 lg:grid-cols-6 gap-2.5 items-end text-xs"
        >
          <div className="col-span-2">
            <label className="block font-bold text-[#574E42] mb-1">Link Purchase Order</label>
            <select
              value={billPoId}
              onChange={(e) => {
                setBillPoId(e.target.value);
                const po = (erp?.purchaseOrders || []).find((p) => p.id === e.target.value);
                if (po) {
                  setBillQty(String(po.receivedQuantity || po.orderedQuantity));
                  setBillRate(String(po.unitPricePkr));
                }
              }}
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-2"
            >
              {(erp?.purchaseOrders || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.poNumber} · {p.supplierName} ({p.materialName})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Bill / Inv #</label>
            <input
              type="text"
              required
              value={billNumber}
              onChange={(e) => setBillNumber(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono font-bold"
            />
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Billed Qty</label>
            <input
              type="number"
              min={1}
              value={billQty}
              onChange={(e) => setBillQty(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Billed Rate (PKR)</label>
            <input
              type="number"
              min={1}
              value={billRate}
              onChange={(e) => setBillRate(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#F59E0B] py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
          >
            + Verify 3-Way Match
          </button>
        </form>

        {/* Payment Drawer inline */}
        {payingInvoice && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = Number(payAmount) || 0;
              if (amt <= 0) return;
              onRecordSupplierPayment({
                invoiceId: payingInvoice.id,
                amountPkr: amt,
                method: payMethod,
                account: payAccount,
                reference: payRef
              });
              setPayingInvoice(null);
            }}
            className="rounded-2xl bg-[#FEF9C3]/80 border border-[#F59E0B] p-4 grid grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs"
          >
            <div>
              <p className="font-bold text-[#1E1B18]">Pay {payingInvoice.invoiceNumber}</p>
              <p className="text-[11px] text-[#574E42]">{payingInvoice.supplierName}</p>
            </div>
            <div>
              <label className="block font-bold mb-1">Amount (PKR)</label>
              <input
                type="number"
                min={1}
                max={payingInvoice.totalPayablePkr - payingInvoice.paidAmountPkr}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Account</label>
              <select
                value={payAccount}
                onChange={(e) => setPayAccount(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
              >
                <option value="Meezan Bank Main">Meezan Bank Main</option>
                <option value="Cash Drawer">Cash Drawer</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Reference</label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 font-mono"
              />
            </div>
            <div className="flex gap-1.5">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#25D366] py-2 text-xs font-bold text-white cursor-pointer"
              >
                Post Payment
              </button>
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Supplier Bills Table */}
        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF6EC] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-3">Bill # / PO</th>
                  <th className="px-4 py-3">Supplier &amp; Material</th>
                  <th className="px-4 py-3">3-Way Match</th>
                  <th className="px-4 py-3 text-right">Payable</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {bills.map((inv) => {
                  const balance = Math.max(0, inv.totalPayablePkr - inv.paidAmountPkr);
                  return (
                    <tr key={inv.id} className="hover:bg-[#FAF6EC]/50">
                      <td className="px-4 py-3 font-mono font-bold text-[#1E1B18]">
                        {inv.invoiceNumber}
                        <span className="block text-[10px] text-[#786F63]">{inv.linkedPoNumber}</span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#1E1B18]">{inv.supplierName}</p>
                        <p className="text-[11px] text-[#6B6359]">
                          {inv.materialName} · Due {inv.dueDate}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                            inv.matchStatus === "Matched"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {inv.matchStatus === "Exception" && <AlertTriangle className="h-3 w-3" />}
                          {inv.matchStatus}
                        </span>
                        {inv.exceptionReason && (
                          <p className="text-[10px] text-red-600 mt-0.5 max-w-[200px]">{inv.exceptionReason}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold">{formatPKR(inv.totalPayablePkr)}</td>
                      <td className="px-4 py-3 text-right font-mono text-[#15803D]">{formatPKR(inv.paidAmountPkr)}</td>
                      <td className="px-4 py-3 font-semibold">{inv.status}</td>
                      <td className="px-4 py-3 text-right space-x-1">
                        {inv.matchStatus === "Exception" && (
                          <button
                            type="button"
                            onClick={() => onResolveInvoiceException(inv.id)}
                            className="rounded-lg bg-[#1E1B18] px-2.5 py-1 text-[11px] font-bold text-[#FDE047] cursor-pointer"
                          >
                            Resolve
                          </button>
                        )}
                        {inv.matchStatus === "Matched" && balance > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayingInvoice(inv);
                              setPayAmount(String(balance));
                            }}
                            className="rounded-lg bg-[#25D366] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                          >
                            Pay Vendor
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteInvoice(inv.id)}
                          className="rounded-lg border border-red-200 bg-red-50 p-1 text-red-600 cursor-pointer"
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
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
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
                <select
                  value={expMethod}
                  onChange={(e) => setExpMethod(e.target.value)}
                  className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                </select>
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
                  <Wallet className="h-4 w-4 text-[#FDE047]" />
                  Live Petty Cash Box Balance
                </p>
                <p className="font-mono text-2xl font-extrabold text-[#FDE047] mt-1">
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
                <select
                  value={pcType}
                  onChange={(e) => setPcType(e.target.value)}
                  className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 font-semibold"
                >
                  <option value="Cash Out">Cash Out (Voucher)</option>
                  <option value="Cash In">Cash In (Replenish)</option>
                </select>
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
                      pc.type === "Cash In" ? "text-emerald-700" : "text-red-600"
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
  const grossSales = orders.reduce((s, o) => s + o.totalPkr + (o.discountPkr || 0), 0);
  const totalDiscounts = orders.reduce((s, o) => s + (o.discountPkr || 0), 0);
  const netSales = Math.max(0, grossSales - totalDiscounts);
  const taxRatePct = erp?.systemSettings?.taxRatePct ?? 16;
  const taxCollected = orders.reduce(
    (s, o) => s + (o.taxPkr ?? Math.round((o.totalPkr * taxRatePct) / (100 + taxRatePct))),
    0
  );

  // Theoretical Food Cost from Menu Recipes
  const menuById = new Map(menu.map((m) => [m.id, m]));
  const theoreticalFoodCost = orders.reduce((sum, o) => {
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

  const handleExportGlCsv = () => {
    const header = "EntryNumber,Date,Reference,Description,DebitAccount,CreditAccount,AmountPKR\n";
    const rows = glEntries
      .map(
        (j) =>
          `"${j.entryNumber}","${j.date}","${j.reference}","${j.description}","${j.debitAccount}","${j.creditAccount}",${j.amountPkr}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "biteflow-general-ledger.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSampleCsvImport = () => {
    if (!onImportMaterialsCsv) return;
    onImportMaterialsCsv(
      "biteflow-spices-sync.csv",
      [
        { sku: "RM-112", name: "Peri-Peri Dry Rub", stock: 12, unit: "kg", reorderLevel: 4, unitCost: 920 },
        { sku: "RM-113", name: "Brioche Mini Sliders", stock: 60, unit: "pcs", reorderLevel: 20, unitCost: 38 }
      ],
      "Update"
    );
    setCsvFeedback("Imported 2 sample SKUs cleanly into Kitchen Inventory.");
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
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSampleCsvImport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2 text-xs font-bold hover:border-[#1E1B18] cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#B45309]" />
            Import Sample SKUs CSV
          </button>
          <button
            type="button"
            onClick={handleExportGlCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-3.5 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export GL CSV
          </button>
        </div>
      </div>

      {csvFeedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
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
          <p className="font-mono text-xl font-extrabold text-red-700 mt-1">
            {formatPKR(wastageExpense + operatingExpenses)}
          </p>
          <p className="text-[11px] text-[#786F63] mt-0.5">Wastage: {formatPKR(wastageExpense)}</p>
        </div>
        <div className="rounded-2xl bg-[#1E1B18] text-[#FAF6EC] p-4">
          <p className="text-xs font-semibold text-[#D6CEC2]">Net Profit &amp; Margin</p>
          <p
            className={`font-mono text-xl font-extrabold mt-1 ${
              netProfit >= 0 ? "text-[#FDE047]" : "text-red-400"
            }`}
          >
            {formatPKR(netProfit)}
          </p>
          <p className="text-[11px] text-[#D6CEC2] mt-0.5">Net Margin: {netMarginPct}%</p>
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
                  row.tone === "danger" && row.val < 0 ? "text-red-600 font-bold" : ""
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
            type="search"
            value={glFilter}
            onChange={(e) => setGlFilter(e.target.value)}
            placeholder="Filter GL account or ref..."
            className="rounded-xl border border-[#D8CFC2] bg-white px-3 py-1.5 text-xs"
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
                  <td className="px-4 py-2.5 font-mono text-[#2563EB]">{je.creditAccount}</td>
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
