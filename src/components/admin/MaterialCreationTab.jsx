import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  Upload,
  X
} from "lucide-react";
import { formatPKR } from "../../utils/storeLogic";
import { downloadStyledExcelSheet } from "../../utils/excelExport";

function MaterialCreationTab({
  materialEntries = [],
  suppliers = [],
  onAddMaterialEntry,
  onImportMaterialsCsvFile,
  onDeleteMaterialEntry
}) {
  const fileInputRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Add Material Form State
  const [material, setMaterial] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("kg");
  const [deliveryDate, setDeliveryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [netPricePkr, setNetPricePkr] = useState("");
  const [supplierName, setSupplierName] = useState(suppliers[0]?.name || "");
  const [formErrors, setFormErrors] = useState([]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return materialEntries;
    return materialEntries.filter(
      (entry) =>
        String(entry.material || "").toLowerCase().includes(q) ||
        String(entry.supplierName || "").toLowerCase().includes(q) ||
        String(entry.deliveryDate || "").toLowerCase().includes(q)
    );
  }, [materialEntries, searchQuery]);

  const totals = useMemo(() => {
    return filteredEntries.reduce(
      (acc, row) => ({
        count: acc.count + 1,
        totalNetPricePkr: acc.totalNetPricePkr + (Number(row.netPricePkr) || 0)
      }),
      { count: 0, totalNetPricePkr: 0 }
    );
  }, [filteredEntries]);

  const handleExportMaterialsExcel = () => {
    downloadStyledExcelSheet({
      filename: "biteflow-materials.xlsx",
      sheetName: "Materials Register",
      reportTitle: "BiteFlow Burgers — Material Creation & Net Pricing Register",
      headers: [
        "Material",
        "Quantity",
        "Unit",
        "Delivery Date",
        "Net Price (PKR)",
        "Supplier / Source"
      ],
      rows: filteredEntries.map((entry) => [
        entry.material,
        Number(entry.quantity) || 0,
        entry.unit || "kg",
        entry.deliveryDate || "",
        Number(entry.netPricePkr) || 0,
        entry.supplierName || "Direct"
      ]),
      numericColumnIndices: [1, 4]
    });
  };

  const handleCsvFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv") && file.type && !file.type.includes("csv") && !file.type.includes("text")) {
      setFeedback({
        tone: "error",
        title: "Invalid File Format",
        messages: ["Please upload a valid .csv file containing Material, Quantity, Delivery Date, and Net Price columns."]
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const csvText = await file.text();
      const result = await onImportMaterialsCsvFile(csvText, file.name);
      if (result?.ok) {
        setFeedback({
          tone: "success",
          title: result.summary || "CSV Imported Successfully",
          messages: result.errors?.length ? result.errors : []
        });
      } else {
        setFeedback({
          tone: "error",
          title: "CSV Import Validation Failed",
          messages: result?.errors?.length ? result.errors : ["Could not import CSV file."]
        });
      }
    } catch (err) {
      setFeedback({
        tone: "error",
        title: "Import Error",
        messages: [err?.message || "Unexpected error while reading CSV file."]
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    const errs = [];
    if (!material.trim()) errs.push("Material name is required.");
    if (!quantity || Number(quantity) <= 0) errs.push("Quantity must be greater than 0.");
    if (!deliveryDate) errs.push("Delivery Date is required.");
    if (netPricePkr === "" || Number(netPricePkr) < 0) errs.push("Net Price must be 0 or greater.");

    if (errs.length > 0) {
      setFormErrors(errs);
      return;
    }

    setBusy(true);
    setFormErrors([]);
    try {
      const res = await onAddMaterialEntry({
        material: material.trim(),
        quantity: Number(quantity),
        unit: unit.trim() || "kg",
        deliveryDate,
        netPricePkr: Number(netPricePkr),
        supplierName: supplierName.trim() || "Direct Purchase"
      });
      if (res?.ok) {
        setShowAddModal(false);
        setMaterial("");
        setQuantity("");
        setNetPricePkr("");
        setFeedback({
          tone: "success",
          title: "Material Record Added",
          messages: [`"${res.entry?.material}" saved to Material Creation ledger.`]
        });
      } else {
        setFormErrors(res?.errors || ["Failed to save material record."]);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 animate-tab-enter" data-testid="material-creation-page">
      {/* Page Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E1B18] tracking-tight">
            Material Creation
          </h1>
          <p className="text-xs text-[#6B6359] mt-0.5">
            Create, review, and bulk-import restaurant raw materials with scheduled delivery dates and net pricing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            data-testid="material-csv-input"
            onChange={handleCsvFileSelected}
            className="hidden"
          />
          <button
            type="button"
            data-testid="material-export-excel-btn"
            onClick={handleExportMaterialsExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FAF6EC] cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
            <span>Export Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            disabled={busy}
            data-testid="material-import-csv-btn"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E1B18]/20 bg-[#FEF9C3] px-3.5 py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{busy ? "Importing..." : "Import CSV"}</span>
          </button>
          <button
            type="button"
            data-testid="material-add-btn"
            onClick={() => {
              setFormErrors([]);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-3.5 py-2 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Material</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          data-testid="material-feedback-banner"
          className={`rounded-2xl border px-4 py-3 text-xs flex items-start justify-between gap-3 ${
            feedback.tone === "error"
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-900"
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {feedback.tone === "error" ? (
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p className="font-bold">{feedback.title}</p>
              {feedback.messages?.map((msg, idx) => (
                <p key={idx} className="leading-snug opacity-90">
                  {msg}
                </p>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Close message"
            className="opacity-65 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Summary Strip + Search */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white border border-[#E7E0D5] px-4 py-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A6F5D]">Total Materials Listed</p>
          <p className="font-display text-2xl font-extrabold text-[#1E1B18] mt-1 tabular-nums">
            {totals.count}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#E7E0D5] px-4 py-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A6F5D]">Total Net Value</p>
          <p className="font-display text-2xl font-extrabold text-[#1E1B18] mt-1 font-mono tabular-nums">
            {formatPKR(totals.totalNetPricePkr)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#E7E0D5] px-4 py-3.5 flex flex-col justify-between">
          <label htmlFor="material-search" className="text-[11px] font-bold uppercase tracking-wider text-[#7A6F5D]">
            Search Materials
          </label>
          <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[#DDD4C1] bg-[#FAF6EC] px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 text-[#7A6F5D] shrink-0" />
            <input
              id="material-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by material, date, supplier..."
              className="w-full bg-transparent text-xs text-[#1E1B18] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Main Material Creation Table — Always displays the 4 mandatory columns */}
      <div className="rounded-2xl bg-white border border-[#E7E0D5] shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFE9DF] flex flex-wrap items-center justify-between gap-2 bg-[#FAF6EC]/60">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-[#B45309]" />
            <h2 className="font-display text-sm font-bold text-[#1E1B18]">
              Material Schedule & Net Pricing Register
            </h2>
          </div>
          <span className="text-[11px] font-medium text-[#6B6359]">
            Mandatory CSV columns: <strong>Material</strong>, <strong>Quantity</strong>, <strong>Delivery Date</strong>, <strong>Net Price</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse" data-testid="material-creation-table">
            <thead>
              <tr className="border-b border-[#E7E0D5] bg-[#FAF6EC]/80 text-[11px] font-extrabold uppercase tracking-wider text-[#6B6359]">
                <th className="px-5 py-3">Material</th>
                <th className="px-4 py-3 text-right">Quantity</th>
                <th className="px-4 py-3">Delivery Date</th>
                <th className="px-4 py-3 text-right">Net Price</th>
                <th className="px-4 py-3">Source / Supplier</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DF] text-xs">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-[#7A6F5D]">
                    <PackagePlus className="h-7 w-7 mx-auto mb-2 opacity-50" />
                    <p className="font-bold text-[#1E1B18]">No material records match your filter</p>
                    <p className="mt-0.5 text-[11px]">Click Add Material or Import CSV to populate materials.</p>
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#FAF6EC]/50 transition-colors">
                    <td className="px-5 py-3.5 font-bold text-[#1E1B18]">
                      <div>{entry.material}</div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-[#1E1B18]">
                      {entry.quantity} {entry.unit || "kg"}
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-[#4B4338]">
                      {entry.deliveryDate}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums text-[#1E1B18]">
                      {formatPKR(entry.netPricePkr)}
                    </td>
                    <td className="px-4 py-3.5 text-[#574E42]">
                      <div className="flex items-center gap-2">
                        <span className="truncate max-w-[180px]">{entry.supplierName || "Direct"}</span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            entry.source === "csv"
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : entry.source === "manual"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-[#F3EDE3] text-[#6B6359]"
                          }`}
                        >
                          {entry.source === "csv" ? "CSV" : entry.source === "manual" ? "Created" : "Sample"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteMaterialEntry(entry.id)}
                        aria-label={`Remove ${entry.material}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#7A6F5D] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredEntries.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-[#E2D8C7] bg-[#FAF6EC] font-bold text-xs text-[#1E1B18]">
                  <td className="px-5 py-3">Total ({totals.count} Materials)</td>
                  <td className="px-4 py-3" />
                  <td className="px-4 py-3" />
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-sm">
                    {formatPKR(totals.totalNetPricePkr)}
                  </td>
                  <td colSpan={2} className="px-4 py-3" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Add Material Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setShowAddModal(false)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-[#E7E0D5] p-5 shadow-2xl animate-modal-in space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFE9DF] pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#1E1B18]">Add Material Record</h3>
                <p className="text-[11px] text-[#6B6359]">Fields marked with * are mandatory.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-[#7A6F5D] hover:text-[#1E1B18] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formErrors.length > 0 && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800 space-y-0.5">
                {formErrors.map((err, i) => (
                  <p key={i} className="font-semibold">
                    • {err}
                  </p>
                ))}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                  Material <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  placeholder="e.g., Smoked BBQ Glaze"
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-3 py-2 text-xs focus:bg-white focus:border-[#D99116] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                    Quantity <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="e.g., 25"
                    className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-3 py-2 text-xs font-mono focus:bg-white focus:border-[#D99116] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E1B18] mb-1">Unit of Measurement</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-3 py-2 text-xs focus:bg-white focus:border-[#D99116] focus:outline-none"
                  >
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                    <option value="L">L</option>
                    <option value="ml">ml</option>
                    <option value="pcs">pcs</option>
                    <option value="slices">slices</option>
                    <option value="boxes">boxes</option>
                    <option value="packs">packs</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                    Delivery Date <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-3 py-2 text-xs font-mono focus:bg-white focus:border-[#D99116] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                    Net Price (PKR) <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={netPricePkr}
                    onChange={(e) => setNetPricePkr(e.target.value)}
                    placeholder="e.g., 14500"
                    className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-3 py-2 text-xs font-mono focus:bg-white focus:border-[#D99116] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E1B18] mb-1">Supplier (Optional)</label>
                <input
                  type="text"
                  list="material-suppliers-list"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Select or type supplier name"
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-3 py-2 text-xs focus:bg-white focus:border-[#D99116] focus:outline-none"
                />
                <datalist id="material-suppliers-list">
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.name} />
                  ))}
                </datalist>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#EFE9DF]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-[#D8CFC2] px-4 py-2 text-xs font-bold text-[#574E42] hover:bg-[#FAF6EC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-[#1E1B18] px-4 py-2 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer disabled:opacity-60"
                >
                  {busy ? "Saving..." : "Save Material"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export { MaterialCreationTab };
