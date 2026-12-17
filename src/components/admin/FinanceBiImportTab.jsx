import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Clock,
  Download,
  FileSpreadsheet,
  HeartHandshake,
  Receipt,
  Upload,
  Users,
  Wallet
} from "lucide-react";
import { computeFinancialPnl, parseAndValidateCsv } from "../../utils/erpLogic";
import { formatPKR } from "../../utils/storeLogic";
import { downloadStyledExcelSheet, readSpreadsheetFileAsRows, rowsToCsvText } from "../../utils/excelExport";
import { SearchableSelect } from "../ui/SearchableSelect";
const SAMPLE_CSV = `sku,name,stock,unit,reorderLevel,unitCost
RM-008,Spicy Crispy Wings,24,kg,10,690
RM-009,Smoky Garlic Mayo,16,bottles,6,430
RM-010,Jalapeno Pickle Slices,12,kg,5,540`;
function FinanceBiImportTab({
  orders,
  menu,
  inventory,
  erp,
  initialSubTab = "pnl-gl",
  onAddExpense,
  onToggleEmployeeClock,
  onImportMaterialsCsv
}) {
  const [subTab, setSubTab] = useState(initialSubTab);
  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [expCategory, setExpCategory] = useState("Electricity");
  const [expVendor, setExpVendor] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expMethod, setExpMethod] = useState("Bank Transfer");
  const [expNotes, setExpNotes] = useState("");
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [csvFilename, setCsvFilename] = useState("biteflow_new_materials.csv");
  const [dupPolicy, setDupPolicy] = useState("Update");
  const [importFeedback, setImportFeedback] = useState(null);
  const biFileInputRef = useRef(null);
  const pnl = computeFinancialPnl(orders, menu, inventory, erp);
  const handleExpenseSubmit = (e) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expVendor.trim() || !Number.isFinite(amt) || amt <= 0) return;
    onAddExpense({
      category: expCategory,
      vendor: expVendor.trim(),
      amountPkr: amt,
      paymentMethod: expMethod,
      notes: expNotes.trim() || "Operational expense"
    });
    setExpVendor("");
    setExpAmount("");
    setExpNotes("");
  };
  const handleValidateAndImport = () => {
    const parsed = parseAndValidateCsv(csvText, ["sku", "name", "stock", "unit"]);
    if (parsed.errors.length > 0 && parsed.validRows.length === 0) {
      setImportFeedback({ tone: "err", message: parsed.errors.join(" \xB7 ") });
      return;
    }
    onImportMaterialsCsv(csvFilename, parsed.validRows, dupPolicy);
    setImportFeedback({
      tone: "ok",
      message: `Imported ${parsed.validRows.length} validated material row(s) (${parsed.errors.length} skipped).`
    });
  };
  const handleExportSalesCsv = () => {
    downloadStyledExcelSheet({
      filename: "biteflow_sales_report.xlsx",
      sheetName: "Sales & Orders",
      reportTitle: "BiteFlow Burgers — Sales & Orders BI Ledger",
      headers: ["Order #", "Date", "Channel", "Customer", "Status", "Total (PKR)"],
      rows: orders.map((o) => [
        o.orderNumber,
        String(o.createdAt || "").slice(0, 16).replace("T", " "),
        o.source,
        o.customerName,
        o.status,
        Number(o.totalPkr) || 0
      ]),
      numericColumnIndices: [5]
    });
  };
  const handleExportInventoryCsv = () => {
    downloadStyledExcelSheet({
      filename: "biteflow_inventory_valuation.xlsx",
      sheetName: "MWAC Valuation",
      reportTitle: "BiteFlow Burgers — MWAC Inventory Valuation Report",
      headers: ["SKU", "Material Name", "Stock", "Unit", "Reorder Level", "MWAC (PKR)", "Valuation (PKR)"],
      rows: inventory.map((i) => {
        const mwac = erp.planningMeta[i.id]?.avgUnitCostPkr ?? i.unitCostEstimatePkr;
        return [
          i.sku,
          i.name,
          Number(i.currentStock) || 0,
          i.unit,
          Number(i.reorderLevel) || 0,
          Number(mwac) || 0,
          Math.round((Number(i.currentStock) || 0) * (Number(mwac) || 0))
        ];
      }),
      numericColumnIndices: [2, 4, 5, 6]
    });
  };
  const handleExportApAgingCsv = () => {
    downloadStyledExcelSheet({
      filename: "biteflow_ap_aging.xlsx",
      sheetName: "AP & 3-Way Match",
      reportTitle: "BiteFlow Burgers — Accounts Payable & 3-Way Match Report",
      headers: ["Invoice #", "Supplier", "Due Date", "Total Payable (PKR)", "Paid (PKR)", "Balance (PKR)", "Match Status"],
      rows: erp.invoices.map((i) => [
        i.invoiceNumber,
        i.supplierName,
        i.dueDate,
        Number(i.totalPayablePkr) || 0,
        Number(i.paidAmountPkr) || 0,
        Math.max(0, (Number(i.totalPayablePkr) || 0) - (Number(i.paidAmountPkr) || 0)),
        i.matchStatus
      ]),
      numericColumnIndices: [3, 4, 5]
    });
  };
  return <div className="space-y-6 animate-tab-enter">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
          Finance, Staff CRM &amp; Data Import Center
        </h1>
        <p className="text-sm text-[#574E42] mt-1">
          Live P&amp;L &amp; double-entry General Ledger, Cash &amp; Bank balances, operating expenses, employee attendance, loyalty CRM, and Excel/CSV bulk import &amp; BI exports.
        </p>
      </div>

      {
    /* Sub-tabs */
  }
      <div role="tablist" aria-label="Finance and BI sections" className="flex flex-wrap gap-2">
        {[
    { id: "pnl-gl", label: "P&L & General Ledger", icon: BookOpen },
    { id: "expenses", label: `Cash, Bank & Expenses (${erp.expenses.length})`, icon: Wallet },
    { id: "staff-crm", label: `Staff Attendance & CRM`, icon: Users },
    { id: "import-export", label: `Excel / CSV Import & BI Export`, icon: FileSpreadsheet }
  ].map((tab) => {
    const Icon = tab.icon;
    const active = subTab === tab.id;
    return <button
      key={tab.id}
      type="button"
      role="tab"
      aria-selected={active}
      onClick={() => setSubTab(tab.id)}
      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${active ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]" : "bg-white text-[#4B4338] border-[#E7E0D5] hover:border-[#1E1B18]"}`}
    >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>;
  })}
      </div>

      {
    /* SUB-TAB 1: P&L & Double-Entry Journal */
  }
      {subTab === "pnl-gl" && <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            {[
    { label: "Sales Revenue", value: pnl.totalRevenuePkr, tone: "default" },
    { label: "Estimated COGS", value: pnl.estimatedCogsPkr, tone: "muted" },
    { label: "Gross Profit", value: pnl.grossProfitPkr, tone: "green" },
    { label: "Operating Expenses", value: pnl.operatingExpensesPkr, tone: "amber" },
    {
      label: "Net Operating Result",
      value: pnl.netOperatingResultPkr,
      tone: pnl.netOperatingResultPkr >= 0 ? "dark" : "red"
    }
  ].map((card) => <div
    key={card.label}
    className={`rounded-2xl border p-4 ${card.tone === "dark" ? "bg-[#1E1B18] border-[#1E1B18] text-[#FDE047]" : card.tone === "red" ? "bg-red-50 border-red-200 text-[#B91C1C]" : card.tone === "green" ? "bg-[#DCFCE7] border-[#25D366]/40 text-[#15803D]" : card.tone === "amber" ? "bg-[#FEF9C3] border-[#E8CB7D] text-[#1E1B18]" : "bg-white border-[#E7E0D5] text-[#1E1B18]"}`}
  >
                <p className="text-[11px] font-semibold opacity-80">{card.label}</p>
                <p className="mt-1.5 font-mono tabular-nums text-lg font-extrabold">
                  {formatPKR(card.value)}
                </p>
              </div>)}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
              <p className="text-xs font-semibold text-[#6B6359]">Cash Drawer Balance</p>
              <p className="mt-1 font-mono text-xl font-extrabold text-[#1E1B18]">
                {formatPKR(pnl.cashBalancePkr)}
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
              <p className="text-xs font-semibold text-[#6B6359]">Meezan Bank Main Account</p>
              <p className="mt-1 font-mono text-xl font-extrabold text-[#1E1B18]">
                {formatPKR(pnl.bankBalancePkr)}
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
              <p className="text-xs font-semibold text-[#6B6359]">Kitchen Inventory Valuation (MWAC)</p>
              <p className="mt-1 font-mono text-xl font-extrabold text-[#15803D]">
                {formatPKR(pnl.inventoryValuePkr)}
              </p>
            </div>
          </div>

          {
    /* Double-Entry Journal Entries */
  }
          <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF]">
              <h2 className="font-display text-base font-bold text-[#1E1B18]">
                Automated Double-Entry General Ledger
              </h2>
              <p className="text-xs text-[#6B6359]">
                Every GRN, Supplier Invoice, AP Payment, and Operating Expense automatically posts a balanced Debit/Credit entry.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                    <th className="py-3 pl-5 pr-3">Entry # &amp; Date</th>
                    <th className="py-3 px-3">Ref &amp; Narration</th>
                    <th className="py-3 px-3">Debit Account (Dr)</th>
                    <th className="py-3 px-3">Credit Account (Cr)</th>
                    <th className="py-3 pl-3 pr-5 text-right">Amount (PKR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6]">
                  {erp.journalEntries.map((je) => <tr key={je.id} className="hover:bg-[#FAF8F4]/70">
                      <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                        <p className="font-mono font-bold text-[#1E1B18]">{je.entryNumber}</p>
                        <p className="text-[11px] text-[#786F63]">{je.date}</p>
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-semibold text-[#1E1B18]">{je.description}</p>
                        <p className="text-[11px] font-mono text-[#786F63]">{je.reference}</p>
                      </td>
                      <td className="py-3.5 px-3 font-medium text-[#15803D]">{je.debitAccount}</td>
                      <td className="py-3.5 px-3 font-medium text-[#B45309]">{je.creditAccount}</td>
                      <td className="py-3.5 pl-3 pr-5 text-right font-mono tabular-nums font-bold">
                        {formatPKR(je.amountPkr)}
                      </td>
                    </tr>)}
                </tbody>
              </table>
            </div>
          </section>
        </div>}

      {
    /* SUB-TAB 2: Operating Expenses */
  }
      {subTab === "expenses" && <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <section className="xl:col-span-8 rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF]">
              <h2 className="font-display text-base font-bold text-[#1E1B18]">
                Operating Expenses Ledger
              </h2>
            </div>
            <div className="divide-y divide-[#F3EEE6]">
              {erp.expenses.map((exp) => <div
    key={exp.id}
    className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm"
  >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#785A28]">
                        {exp.expenseNumber}
                      </span>
                      <span className="rounded-full bg-[#FEF9C3] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                        {exp.category}
                      </span>
                      <span className="font-bold text-[#1E1B18]">{exp.vendor}</span>
                    </div>
                    <p className="text-xs text-[#6B6359] mt-0.5">
                      {exp.notes} · {exp.paymentMethod} · {exp.date}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-[#1E1B18]">
                    {formatPKR(exp.amountPkr)}
                  </span>
                </div>)}
            </div>
          </section>

          <form
    onSubmit={handleExpenseSubmit}
    className="xl:col-span-4 rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3.5 h-fit"
  >
            <h3 className="font-display text-base font-bold text-[#1E1B18] flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
              <span>Log Operating Expense</span>
            </h3>
            <div>
              <label className="block text-xs font-semibold text-[#574E42] mb-1">Category</label>
              <SearchableSelect
    value={expCategory}
    onChange={(e) => setExpCategory(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm"
  >
                {[
    "Electricity",
    "Gas",
    "Rent",
    "Salaries",
    "Maintenance",
    "Packaging",
    "Marketing",
    "Delivery Charges"
  ].map((cat) => <option key={cat} value={cat}>
                    {cat}
                  </option>)}
              </SearchableSelect>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#574E42] mb-1">
                Vendor / Payee
              </label>
              <input
    type="text"
    value={expVendor}
    onChange={(e) => setExpVendor(e.target.value)}
    placeholder="e.g. LESCO Commercial"
    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm"
  />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#574E42] mb-1">
                  Amount (PKR)
                </label>
                <input
    type="number"
    min="1"
    value={expAmount}
    onChange={(e) => setExpAmount(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
  />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#574E42] mb-1">Method</label>
                <SearchableSelect
    value={expMethod}
    onChange={(e) => setExpMethod(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm"
  >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="Digital Payment">Digital Payment</option>
                </SearchableSelect>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#574E42] mb-1">Notes</label>
              <input
    type="text"
    value={expNotes}
    onChange={(e) => setExpNotes(e.target.value)}
    placeholder="Bill reference or remarks"
    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm"
  />
            </div>
            <button
    type="submit"
    className="w-full rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] py-2.5 text-sm font-bold text-[#1E1B18] cursor-pointer"
  >
              Post Expense &amp; Journal Entry
            </button>
          </form>
        </div>}

      {
    /* SUB-TAB 3: Employee Attendance & CRM Loyalty */
  }
      {subTab === "staff-crm" && <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {
    /* Staff Shifts */
  }
          <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#1E1B18] flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                <span>Staff Shifts &amp; Live Attendance</span>
              </h2>
            </div>
            <div className="divide-y divide-[#F3EEE6]">
              {erp.employees.map((emp) => <div
    key={emp.id}
    className="px-5 py-3.5 flex items-center justify-between gap-3"
  >
                  <div>
                    <p className="text-sm font-bold text-[#1E1B18]">{emp.name}</p>
                    <p className="text-xs text-[#6B6359]">
                      {emp.role} · {emp.shift} · {formatPKR(emp.monthlySalaryPkr)}/mo
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${emp.status === "Clocked In" ? "bg-[#DCFCE7] text-[#15803D]" : "bg-[#EFE9DF] text-[#574E42]"}`}
  >
                      {emp.status}
                    </span>
                    <button
    type="button"
    onClick={() => onToggleEmployeeClock(emp.id)}
    className="rounded-lg border border-[#DDD5C7] bg-white px-2.5 py-1 text-xs font-bold text-[#1E1B18] hover:bg-[#FEF9C3] cursor-pointer"
  >
                      {emp.status === "Clocked In" ? "Clock Out" : "Clock In"}
                    </button>
                  </div>
                </div>)}
            </div>
          </section>

          {
    /* CRM Customers & Loyalty Tiers */
  }
          <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF]">
              <h2 className="font-display text-base font-bold text-[#1E1B18] flex items-center gap-2">
                <HeartHandshake className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                <span>CRM Customers &amp; Loyalty Tiers</span>
              </h2>
            </div>
            <div className="divide-y divide-[#F3EEE6]">
              {erp.customers.map((cust) => <div
    key={cust.id}
    className="px-5 py-3.5 flex items-center justify-between gap-3"
  >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-[#1E1B18]">{cust.name}</p>
                      <span
    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${cust.tier === "Gold" ? "bg-[#FEF9C3] text-[#B45309]" : cust.tier === "Silver" ? "bg-slate-200 text-slate-800" : "bg-[#FAF8F4] text-[#574E42]"}`}
  >
                        {cust.tier}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B6359]">
                      {cust.phone} · {cust.ordersCount} orders · Last: {cust.lastOrderDate}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-[#1E1B18]">
                      {formatPKR(cust.totalSpentPkr)}
                    </p>
                    <p className="font-mono text-[11px] font-semibold text-[#15803D]">
                      {cust.loyaltyPoints} pts
                    </p>
                  </div>
                </div>)}
            </div>
          </section>
        </div>}

      {
    /* SUB-TAB 4: Excel / CSV Import & BI Export Center */
  }
      {subTab === "import-export" && <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {
    /* Bulk CSV Import */
  }
          <section className="xl:col-span-7 rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-[#1E1B18] flex items-center gap-2">
                  <Upload className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                  <span>Excel / CSV Raw Materials Bulk Import</span>
                </h2>
                <p className="text-xs text-[#6B6359]">
                  Paste CSV rows, choose duplicate handling, and validate before syncing to Kitchen Inventory.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#574E42] mb-1">
                  Batch Filename
                </label>
                <input
    type="text"
    value={csvFilename}
    onChange={(e) => setCsvFilename(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-xs font-mono"
  />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#574E42] mb-1">
                  Duplicate SKU Policy
                </label>
                <SearchableSelect
    value={dupPolicy}
    onChange={(e) => setDupPolicy(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs font-semibold"
  >
                  <option value="Update">Update existing SKUs</option>
                  <option value="Skip">Skip duplicate SKUs</option>
                  <option value="Reject">Reject duplicate rows</option>
                </SearchableSelect>
              </div>
            </div>

            <div>
              <label htmlFor="csv-import-area" className="block text-xs font-semibold text-[#574E42] mb-1">
                CSV Data (Header: sku,name,stock,unit,reorderLevel,unitCost)
              </label>
              <textarea
    id="csv-import-area"
    rows={5}
    value={csvText}
    onChange={(e) => setCsvText(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] bg-[#FAF8F4] p-3 font-mono text-xs text-[#1E1B18]"
  />
            </div>

            {importFeedback && <div
    className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${importFeedback.tone === "ok" ? "bg-[#DCFCE7] border border-[#25D366]/40 text-[#15803D]" : "bg-red-50 border border-red-200 text-[#B91C1C]"}`}
  >
                {importFeedback.message}
              </div>}

            <button
    type="button"
    onClick={handleValidateAndImport}
    className="inline-flex items-center gap-2 rounded-xl bg-[#1E1B18] hover:bg-[#332E29] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#FDE047] cursor-pointer"
  >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Validate &amp; Import to Inventory</span>
            </button>
          </section>

          {
    /* BI Report Exports + Import History */
  }
          <div className="xl:col-span-5 space-y-5">
            <section className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#1E1B18]">
                  1-Click Styled Excel BI Report Exports
                </h3>
                <input
                  ref={biFileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls,text/csv"
                  data-testid="bi-csv-file-input"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    const rows = await readSpreadsheetFileAsRows(file);
                    const text = rows.length > 0 ? rowsToCsvText(rows) : await file.text();
                    setCsvFilename(file.name);
                    setCsvText(text);
                    const parsed = parseAndValidateCsv(text, ["sku", "name", "stock", "unit"]);
                    if (parsed.validRows.length > 0) {
                      onImportMaterialsCsv(file.name, parsed.validRows, dupPolicy);
                      setImportFeedback({
                        tone: "ok",
                        message: `Imported ${parsed.validRows.length} validated row(s) from ${file.name}.`
                      });
                    } else {
                      setImportFeedback({
                        tone: "err",
                        message: parsed.errors.join(" · ") || "Could not parse uploaded CSV."
                      });
                    }
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  data-testid="bi-import-csv-btn"
                  onClick={() => biFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E1B18]/20 bg-[#FEF9C3] hover:bg-[#FDE047] px-3 py-1.5 text-xs font-bold text-[#1E1B18] transition-colors cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import CSV</span>
                </button>
              </div>
              <div className="space-y-2">
                <button
    type="button"
    onClick={handleExportSalesCsv}
    className="w-full flex items-center justify-between rounded-xl border border-[#E7E0D5] bg-[#FAF8F4] hover:bg-[#FEF9C3] px-4 py-2.5 text-xs font-bold text-[#1E1B18] cursor-pointer"
  >
                  <span>Sales &amp; Orders Ledger (.xlsx)</span>
                  <Download className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
    type="button"
    onClick={handleExportInventoryCsv}
    className="w-full flex items-center justify-between rounded-xl border border-[#E7E0D5] bg-[#FAF8F4] hover:bg-[#FEF9C3] px-4 py-2.5 text-xs font-bold text-[#1E1B18] cursor-pointer"
  >
                  <span>MWAC Inventory Valuation Report (.xlsx)</span>
                  <Download className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
    type="button"
    onClick={handleExportApAgingCsv}
    className="w-full flex items-center justify-between rounded-xl border border-[#E7E0D5] bg-[#FAF8F4] hover:bg-[#FEF9C3] px-4 py-2.5 text-xs font-bold text-[#1E1B18] cursor-pointer"
  >
                  <span>Accounts Payable &amp; 3-Way Match Report (.xlsx)</span>
                  <Download className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </section>

            <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#EFE9DF]">
                <h3 className="font-display text-sm font-bold text-[#1E1B18]">
                  Import Audit History
                </h3>
              </div>
              <div className="divide-y divide-[#F3EEE6]">
                {erp.importHistory.map((imp) => <div key={imp.id} className="px-5 py-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#1E1B18]">{imp.importNumber}</span>
                      <span className="font-semibold text-[#15803D]">
                        {imp.successfulRows}/{imp.totalRows} ok
                      </span>
                    </div>
                    <p className="text-[#6B6359] truncate mt-0.5">
                      {imp.filename} · Policy: {imp.duplicatePolicy}
                    </p>
                  </div>)}
              </div>
            </section>
          </div>
        </div>}
    </div>;
}
export {
  FinanceBiImportTab
};
