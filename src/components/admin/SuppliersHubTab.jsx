import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Link2,
  MessageCircle,
  Phone,
  Plus,
  Star,
  Trash2,
  Upload,
  X
} from "lucide-react";
import {
  buildSupplierBundleWhatsAppUrl,
  buildTelHref,
  formatPKR,
  isLowStock
} from "../../utils/storeLogic";
import { SearchableSelect } from "../ui/SearchableSelect";

const CATEGORY_ORDER = [
  "Poultry & Meats",
  "Meat & Poultry",
  "Bakery & Buns",
  "Bakery",
  "Dry Goods / Maida & Oil",
  "Dry Goods / Maida",
  "Dairy & Sauces",
  "Frozen Fries & Produce",
  "Beverages"
];

function SuppliersHubTab({
  suppliers,
  inventory,
  erp,
  focusedSupplierId = null,
  onClearFocusedSupplier,
  onOpenAddSupplier,
  onImportSuppliersCsv,
  onDeleteSupplier,
  onAddSupplierMapping,
  onDeleteSupplierMapping,
  onTogglePreferredMapping
}) {
  const fileInputRef = useRef(null);
  const [mapSupplierId, setMapSupplierId] = useState(suppliers[0]?.id || "");
  const [mapInvId, setMapInvId] = useState(inventory[0]?.id || "");
  const [mapPrice, setMapPrice] = useState("620");
  const [mapLeadDays, setMapLeadDays] = useState("2");
  const [mapMoq, setMapMoq] = useState("15");
  const [csvBusy, setCsvBusy] = useState(false);
  const [csvFeedback, setCsvFeedback] = useState(null);

  useEffect(() => {
    if (!focusedSupplierId) return;
    const timer = window.setTimeout(() => {
      const el = document.querySelector(`[data-testid="supplier-card-${focusedSupplierId}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [focusedSupplierId]);

  const mappings = erp?.supplierMappings || [];
  const supById = new Map(suppliers.map((s) => [s.id, s]));
  const invById = new Map(inventory.map((i) => [i.id, i]));

  // Include both known categories and any newly imported/custom categories
  const allCategories = Array.from(
    new Set([...CATEGORY_ORDER, ...suppliers.map((s) => s.category || "General Supplies")])
  );
  const grouped = allCategories
    .map((category) => ({
      category,
      items: suppliers.filter((s) => (s.category || "General Supplies") === category)
    }))
    .filter((g) => g.items.length > 0);

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv") && file.type && !file.type.includes("csv") && !file.type.includes("text")) {
      setCsvFeedback({
        tone: "error",
        title: "Invalid File Format",
        messages: ["Please upload a valid .csv file with Supplier Name and Phone columns."]
      });
      return;
    }

    setCsvBusy(true);
    setCsvFeedback(null);
    try {
      const csvText = await file.text();
      const res = onImportSuppliersCsv
        ? await onImportSuppliersCsv(csvText, file.name)
        : { ok: false, errors: ["Supplier CSV import handler is not configured."] };
      if (res?.ok) {
        setCsvFeedback({
          tone: "success",
          title: res.summary || "Suppliers CSV Imported",
          messages: res.errors?.length ? res.errors : []
        });
      } else {
        setCsvFeedback({
          tone: "error",
          title: "CSV Import Rejected",
          messages: res?.errors?.length ? res.errors : ["Invalid supplier CSV data."]
        });
      }
    } catch (err) {
      setCsvFeedback({
        tone: "error",
        title: "Import Error",
        messages: [err?.message || "Could not read CSV file."]
      });
    } finally {
      setCsvBusy(false);
    }
  };

  const handleSaveMapping = (e) => {
    e.preventDefault();
    if (!mapSupplierId || !mapInvId) return;
    onAddSupplierMapping?.({
      supplierId: mapSupplierId,
      inventoryItemId: mapInvId,
      contractedPricePkr: Math.max(1, Number(mapPrice) || 100),
      leadTimeDays: Math.max(1, Number(mapLeadDays) || 2),
      moq: Math.max(1, Number(mapMoq) || 10),
      preferred: true
    });
  };

  return (
    <div className="space-y-6 animate-tab-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Suppliers &amp; Material Mapping
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Contracted supplier pricing, lead times, MOQs, CSV bulk import, and 1-click Royal Blue Calling &amp; Emerald WhatsApp restock dispatch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            data-testid="supplier-csv-input"
            onChange={handleCsvUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={csvBusy}
            data-testid="supplier-import-csv-btn"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#FDE047] transition-colors hover:bg-[#332E29] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{csvBusy ? "Importing..." : "Import CSV"}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddSupplier}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#1E1B18] transition-colors hover:bg-[#FDE047] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Add Supplier</span>
          </button>
        </div>
      </div>

      {focusedSupplierId && supById.has(focusedSupplierId) && (
        <div
          role="status"
          data-testid="focused-supplier-banner"
          className="rounded-2xl border border-[#F59E0B] bg-[#FEF9C3] px-4 py-3 text-xs text-[#1E1B18] flex flex-wrap items-center justify-between gap-2 shadow-xs"
        >
          <span className="font-semibold">
            Opened directly from Order Stock Deduction Alert:{" "}
            <strong className="font-extrabold">{supById.get(focusedSupplierId)?.name}</strong>{" "}
            ({supById.get(focusedSupplierId)?.phoneNumber}) — highlighted below for immediate restock call or WhatsApp order.
          </span>
          {onClearFocusedSupplier && (
            <button
              type="button"
              onClick={onClearFocusedSupplier}
              className="inline-flex items-center gap-1 rounded-lg bg-[#1E1B18] px-2.5 py-1 text-[11px] font-bold text-[#FDE047] cursor-pointer"
            >
              Clear Highlight
            </button>
          )}
        </div>
      )}

      {csvFeedback && (
        <div
          role="status"
          data-testid="supplier-csv-feedback"
          className={`rounded-2xl border px-4 py-3 text-xs flex items-start justify-between gap-3 ${
            csvFeedback.tone === "error"
              ? "bg-red-50 border-red-200 text-[#B91C1C]"
              : "bg-[#DCFCE7] border-emerald-200 text-[#15803D]"
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {csvFeedback.tone === "error" ? (
              <AlertCircle className="h-4 w-4 text-[#B91C1C] shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-[#15803D] shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p className="font-bold">{csvFeedback.title}</p>
              {csvFeedback.messages?.map((m, i) => (
                <p key={i} className="leading-snug opacity-90">
                  {m}
                </p>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCsvFeedback(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Supplier-to-Material Contracted Mapping Table */}
      <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFE9DF] bg-[#FAF6EC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#1E1B18] flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[#B45309]" />
              Contracted Supplier-to-Material Mapping ({mappings.length})
            </h2>
            <p className="text-xs text-[#6B6359]">
              Used automatically by Date-Range MRP and Auto-PO Rules to assign contracted prices &amp; lead times.
            </p>
          </div>
        </div>

        {onAddSupplierMapping && (
          <form
            onSubmit={handleSaveMapping}
            className="p-4 border-b border-[#EFE9DF] bg-[#FAF8F4]/50 grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end text-xs"
          >
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Supplier</label>
              <SearchableSelect
                value={mapSupplierId}
                onChange={(e) => setMapSupplierId(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </SearchableSelect>
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Raw Material</label>
              <SearchableSelect
                value={mapInvId}
                onChange={(e) => setMapInvId(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
              >
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} ({i.unit})
                  </option>
                ))}
              </SearchableSelect>
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Contract Rate (PKR)</label>
              <input
                type="number"
                min={1}
                value={mapPrice}
                onChange={(e) => setMapPrice(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Lead Time (Days)</label>
              <input
                type="number"
                min={1}
                value={mapLeadDays}
                onChange={(e) => setMapLeadDays(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">MOQ</label>
              <input
                type="number"
                min={1}
                value={mapMoq}
                onChange={(e) => setMapMoq(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 font-mono"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-[#1E1B18] py-2 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
            >
              + Map Rate
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
              <tr>
                <th className="px-4 py-2.5">Material</th>
                <th className="px-4 py-2.5">Supplier</th>
                <th className="px-4 py-2.5 text-right">Contract Price</th>
                <th className="px-4 py-2.5 text-right">Lead Time</th>
                <th className="px-4 py-2.5 text-right">MOQ</th>
                <th className="px-4 py-2.5">Preferred</th>
                <th className="px-4 py-2.5 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EEE6]">
              {mappings.map((m) => {
                const sup = supById.get(m.supplierId);
                const inv = invById.get(m.inventoryItemId);
                return (
                  <tr key={m.id} className="hover:bg-[#FAF6EC]/50">
                    <td className="px-4 py-2.5 font-bold text-[#1E1B18]">
                      {inv?.name || m.inventoryItemId}
                    </td>
                    <td className="px-4 py-2.5">{sup?.name || m.supplierId}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-[#B45309]">
                      {formatPKR(m.contractedPricePkr)}/{inv?.unit || "u"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">{m.leadTimeDays} days</td>
                    <td className="px-4 py-2.5 text-right font-mono">
                      {m.moq} {inv?.unit || ""}
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => onTogglePreferredMapping?.(m.id)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                          m.preferred ? "bg-[#FEF9C3] text-[#B45309]" : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        <Star className="h-3 w-3" />
                        {m.preferred ? "Preferred" : "Backup"}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {onDeleteSupplierMapping && (
                        <button
                          type="button"
                          onClick={() => onDeleteSupplierMapping(m.id)}
                          className="text-[#8C8275] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Category-Grouped Supplier Calling & WhatsApp Hub */}
      {grouped.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E7E0D5] py-16 text-center">
          <p className="font-display text-base font-bold text-[#1E1B18]">No suppliers added yet</p>
          <button
            type="button"
            onClick={onOpenAddSupplier}
            className="mt-4 rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1E1B18] cursor-pointer"
          >
            Add First Supplier
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <section key={group.category} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#1E1B18]">{group.category}</h2>
                <span className="text-xs font-mono text-[#786F63]">
                  {group.items.length} {group.items.length === 1 ? "vendor" : "vendors"}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {group.items.map((supplier) => {
                  const linkedInventory = inventory.filter((i) => i.supplierId === supplier.id);
                  const lowItems = linkedInventory.filter((i) => isLowStock(i));
                  const callHref = buildTelHref(supplier.phoneNumber);
                  const waHref = buildSupplierBundleWhatsAppUrl(supplier, linkedInventory);
                  const isFocused = Boolean(focusedSupplierId && focusedSupplierId === supplier.id);
                  return (
                    <article
                      key={supplier.id}
                      data-testid={`supplier-card-${supplier.id}`}
                      data-focused={isFocused ? "true" : "false"}
                      className={`rounded-2xl bg-white border p-5 flex flex-col justify-between gap-4 transition-all ${
                        isFocused
                          ? "border-[#F59E0B] ring-2 ring-[#F59E0B] bg-[#FFFDF5] shadow-md"
                          : "border-[#E7E0D5]"
                      }`}
                    >
                      <div>
                        {isFocused && (
                          <div className="mb-2 inline-flex items-center gap-1.5 rounded-md bg-[#1E1B18] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FDE047]">
                            Selected Supplier — Contact for Restock
                          </div>
                        )}
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="font-display text-base font-bold text-[#1E1B18]">
                              {supplier.name}
                            </h3>
                            <p className="text-xs text-[#6B6359] mt-0.5">
                              {supplier.contactPerson} · {supplier.leadTime}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteSupplier(supplier.id)}
                            aria-label={`Delete supplier ${supplier.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#8C8275] hover:bg-red-50 hover:text-[#B91C1C] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <p className="mt-2 font-mono tabular-nums text-xs text-[#574E42]">
                          {supplier.phoneNumber}
                        </p>

                        {linkedInventory.length > 0 && (
                          <p className="mt-2.5 text-xs text-[#6B6359]">
                            Supplies:{" "}
                            <span className="font-semibold text-[#1E1B18]">
                              {linkedInventory.map((i) => i.name).join(", ")}
                            </span>
                            {lowItems.length > 0 && (
                              <span className="ml-2 font-bold text-[#B91C1C]">
                                ({lowItems.length} low stock!)
                              </span>
                            )}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[#F3EEE6] flex items-center gap-2.5">
                        <a
                          href={callHref}
                          aria-label={`Call ${supplier.name}`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E1B18] px-3.5 py-2.5 text-xs font-bold text-[#FDE047] transition-colors hover:bg-[#332E29] whitespace-nowrap"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>1-Click Call</span>
                        </a>
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Order ${supplier.name} via WhatsApp`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#1EBE5D] whitespace-nowrap"
                        >
                          <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>WhatsApp Order</span>
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export { SuppliersHubTab };
