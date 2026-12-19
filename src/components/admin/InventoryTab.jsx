import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Search,
  Trash2,
  Warehouse,
  X
} from "lucide-react";
import {
  buildSupplierRestockWhatsAppUrl,
  buildTelHref,
  formatPKR,
  formatRelativeTime,
  formatStockQuantity,
  isLowStock,
  isOutOfStockItem
} from "../../utils/storeLogic";
import { adjustNumericValue, getSmartPriceStep } from "../../utils/erpLogic";
import { SearchableSelect } from "../ui/SearchableSelect";

const LOCATIONS = ["All Locations", "Dry Store", "Cold Storage", "Kitchen Line"];

function InventoryTab({
  inventory,
  suppliers,
  wastageLogs,
  erp,
  highlights,
  onOpenReceiveModal,
  onOpenWastageModal,
  onOpenAddStockModal,
  onUpdateInventoryCost,
  onDeleteInventoryItem,
  onTransferLocationStock
}) {
  const [selectedLocation, setSelectedLocation] = useState("All Locations");
  const [searchQuery, setSearchQuery] = useState("");
  const [transferItem, setTransferItem] = useState(null);
  const [fromLoc, setFromLoc] = useState("Dry Store");
  const [toLoc, setToLoc] = useState("Kitchen Line");
  const [transferQty, setTransferQty] = useState("5");

  const supplierById = new Map(suppliers.map((s) => [s.id, s]));
  const lowCount = inventory.filter((item) => isLowStock(item)).length;
  const totalValuationPkr = inventory.reduce((sum, item) => {
    const rate = erp?.planningMeta?.[item.id]?.avgUnitCostPkr ?? item.unitCostEstimatePkr;
    return sum + Math.round(item.currentStock * rate);
  }, 0);

  const getBreakdown = (item) => {
    const meta = erp?.planningMeta?.[item.id];
    if (meta?.locationBreakdown) return meta.locationBreakdown;
    return {
      "Dry Store": Number((item.currentStock * 0.5).toFixed(2)),
      "Cold Storage": Number((item.currentStock * 0.2).toFixed(2)),
      "Kitchen Line": Number((item.currentStock * 0.3).toFixed(2))
    };
  };

  const filteredInventory = inventory.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (q && !item.name.toLowerCase().includes(q) && !item.sku.toLowerCase().includes(q)) {
      return false;
    }
    if (selectedLocation !== "All Locations") {
      const bd = getBreakdown(item);
      return (bd[selectedLocation] || 0) > 0 || erp?.planningMeta?.[item.id]?.storageLocation === selectedLocation;
    }
    return true;
  });

  const handleConfirmTransfer = (e) => {
    e.preventDefault();
    if (!transferItem || fromLoc === toLoc) return;
    const qty = Number(transferQty) || 0;
    if (qty <= 0) return;
    onTransferLocationStock?.(transferItem.id, fromLoc, toLoc, qty);
    setTransferItem(null);
  };

  return (
    <div className="space-y-5 animate-tab-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Stock Master &amp; Multi-Location Inventory
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Live SKU ledger across <strong>Dry Store</strong>, <strong>Cold Storage</strong>, and{" "}
            <strong>Kitchen Line</strong>. Valuation:{" "}
            <strong className="font-mono text-[#1E1B18]">{formatPKR(totalValuationPkr)}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenWastageModal()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-[#B91C1C] hover:bg-red-50 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Log Wastage</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddStockModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Add Raw SKU</span>
          </button>
        </div>
      </div>

      {/* Location Filter Bar & Search */}
      <div className="rounded-2xl bg-white border border-[#E7E0D5] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {LOCATIONS.map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => setSelectedLocation(loc)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                selectedLocation === loc
                  ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                  : "bg-[#FAF6EC] text-[#574E42] border-[#E7E0D5] hover:border-[#1E1B18]"
              }`}
            >
              <Warehouse className="h-3.5 w-3.5" />
              {loc}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#786F63]" />
          <input
            type="text"
            autoComplete="off"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search SKU or material..."
            className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] pl-8 pr-3 py-1.5 text-xs focus:bg-white focus:border-[#F59E0B] focus:outline-none"
          />
        </div>
      </div>

      {/* Main Inventory Table */}
      <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF8F4] flex items-center justify-between text-xs text-[#6B6359]">
          <span className="font-mono tabular-nums">
            Showing {filteredInventory.length} of {inventory.length} raw material SKUs
          </span>
          <span className={lowCount > 0 ? "font-bold text-[#B91C1C]" : "font-bold text-[#15803D]"}>
            {lowCount} Below Reorder Level
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E7E0D5] bg-[#FAF8F4]/60 text-xs font-bold text-[#574E42]">
                <th className="py-3.5 pl-5 pr-3 whitespace-nowrap">SKU</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Ingredient &amp; Locations</th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">
                  {selectedLocation === "All Locations" ? "Total Stock" : selectedLocation}
                </th>
                <th className="py-3.5 px-3 text-right whitespace-nowrap">Valuation</th>
                <th className="py-3.5 px-3 text-center whitespace-nowrap">Unit Rate (− / +)</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Status</th>
                <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EEE6] text-sm">
              {filteredInventory.map((item) => {
                const out = isOutOfStockItem(item);
                const low = isLowStock(item);
                const supplier = supplierById.get(item.supplierId);
                const callHref = supplier ? buildTelHref(supplier.phoneNumber) : "tel:+923004112233";
                const waHref = supplier ? buildSupplierRestockWhatsAppUrl(item, supplier) : "#";
                const highlight = highlights[item.id];
                const rowAnimClass =
                  highlight?.direction === "up"
                    ? "animate-row-up"
                    : highlight?.direction === "down"
                    ? "animate-row-down"
                    : "";
                const bd = getBreakdown(item);
                const displayQty =
                  selectedLocation === "All Locations"
                    ? item.currentStock
                    : bd[selectedLocation] ?? 0;
                const mwac = erp?.planningMeta?.[item.id]?.avgUnitCostPkr ?? item.unitCostEstimatePkr;
                const valPkr = Math.round(displayQty * mwac);

                return (
                  <tr
                    key={`${item.id}-${highlight?.timestamp ?? 0}`}
                    data-testid={`inventory-row-${item.id}`}
                    className={`hover:bg-[#FAF8F4]/70 transition-colors ${rowAnimClass}`}
                  >
                    <td className="py-3.5 pl-5 pr-3 font-mono tabular-nums text-xs font-bold text-[#786F63] whitespace-nowrap">
                      {item.sku}
                    </td>

                    <td className="py-3.5 px-3">
                      <p className="font-bold text-[#1E1B18]">{item.name}</p>
                      <p className="text-[11px] text-[#786F63] mt-0.5 font-mono">
                        Dry: {bd["Dry Store"] ?? 0} · Cold: {bd["Cold Storage"] ?? 0} · Line:{" "}
                        {bd["Kitchen Line"] ?? 0} {item.unit}
                      </p>
                    </td>

                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <span
                        data-testid={`stock-value-${item.id}`}
                        className={`font-mono tabular-nums font-bold ${
                          out ? "text-[#B91C1C]" : low ? "text-[#B45309]" : "text-[#1E1B18]"
                        }`}
                      >
                        {formatStockQuantity(displayQty, item.unit)}
                      </span>
                      <p className="text-[10px] text-[#8C8275]">
                        ROP {formatStockQuantity(item.reorderLevel, item.unit)}
                      </p>
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs font-bold text-[#1E1B18] whitespace-nowrap">
                      {formatPKR(valPkr)}
                    </td>

                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D5] bg-[#FAF8F4] p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateInventoryCost(
                              item.id,
                              adjustNumericValue(
                                item.unitCostEstimatePkr,
                                -getSmartPriceStep(item.unitCostEstimatePkr),
                                1
                              )
                            )
                          }
                          aria-label={`Decrease unit rate for ${item.name}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white border border-[#E7E0D5] text-[#1E1B18] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <span className="min-w-[74px] text-center font-mono tabular-nums text-xs font-bold text-[#1E1B18]">
                          {formatPKR(item.unitCostEstimatePkr)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateInventoryCost(
                              item.id,
                              adjustNumericValue(
                                item.unitCostEstimatePkr,
                                getSmartPriceStep(item.unitCostEstimatePkr),
                                1
                              )
                            )
                          }
                          aria-label={`Increase unit rate for ${item.name}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white border border-[#E7E0D5] text-[#1E1B18] hover:bg-[#DCFCE7] hover:text-[#15803D] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {out ? (
                        <span
                          data-testid={`stock-badge-${item.id}`}
                          className="animate-low-stock-pulse inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white"
                        >
                          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>Out of Stock</span>
                        </span>
                      ) : low ? (
                        <span
                          data-testid={`stock-badge-${item.id}`}
                          className="animate-low-stock-pulse inline-flex items-center gap-1 rounded-lg bg-[#FEF9C3] border border-[#F59E0B]/50 px-2.5 py-0.5 text-[11px] font-bold text-[#B91C1C]"
                        >
                          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>Low Stock</span>
                        </span>
                      ) : (
                        <span
                          data-testid={`stock-badge-${item.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#DCFCE7] border border-[#25D366]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]"
                        >
                          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>In Stock</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {onTransferLocationStock && (
                          <button
                            type="button"
                            onClick={() => {
                              setTransferItem(item);
                              setTransferQty("2");
                            }}
                            title="Transfer between Dry / Cold / Kitchen Line"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D8CFC2] bg-[#FAF6EC] px-2 py-1.5 text-[11px] font-bold text-[#574E42] hover:border-[#1E1B18] cursor-pointer"
                          >
                            <ArrowLeftRight className="h-3 w-3" />
                            Move
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenReceiveModal(item.id)}
                          aria-label={`Receive GRN stock for ${item.name}`}
                          className="rounded-lg border border-[#D8CFC2] bg-white px-2 py-1.5 text-[11px] font-bold text-[#1E1B18] hover:border-[#1E1B18] cursor-pointer"
                        >
                          + GRN
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenWastageModal(item.id)}
                          aria-label={`Log wastage for ${item.name}`}
                          className="rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] font-semibold text-[#B91C1C] hover:bg-red-50 cursor-pointer"
                        >
                          Waste
                        </button>
                        <a
                          href={callHref}
                          aria-label={`Call supplier for ${item.name}`}
                          className="inline-flex items-center justify-center rounded-lg bg-[#1E1B18] p-1.5 text-[#FDE047] hover:bg-[#332E29]"
                        >
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Order ${item.name} via WhatsApp`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#25D366] px-2 py-1.5 text-[11px] font-bold text-white hover:bg-[#1EBE5D]"
                        >
                          <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onDeleteInventoryItem(item.id)}
                          aria-label={`Delete raw SKU ${item.name}`}
                          className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50/80 p-1.5 text-[#B91C1C] hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inter-Location Stock Transfer Modal */}
      {transferItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setTransferItem(null)} />
          <form
            onSubmit={handleConfirmTransfer}
            className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-[#E7E0D5] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#EFE9DF] pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#1E1B18]">
                  Inter-Location Transfer · {transferItem.name}
                </h3>
                <p className="text-xs text-[#6B6359]">Move stock between Dry Store, Cold Storage, and Kitchen Line</p>
              </div>
              <button type="button" onClick={() => setTransferItem(null)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-[#574E42] mb-1">From Location</label>
                <SearchableSelect
                  value={fromLoc}
                  onChange={(e) => setFromLoc(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2"
                >
                  <option value="Dry Store">Dry Store</option>
                  <option value="Cold Storage">Cold Storage</option>
                  <option value="Kitchen Line">Kitchen Line</option>
                </SearchableSelect>
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">To Location</label>
                <SearchableSelect
                  value={toLoc}
                  onChange={(e) => setToLoc(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2"
                >
                  <option value="Kitchen Line">Kitchen Line</option>
                  <option value="Cold Storage">Cold Storage</option>
                  <option value="Dry Store">Dry Store</option>
                </SearchableSelect>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#574E42] mb-1">
                Quantity to Transfer ({transferItem.unit})
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={transferQty}
                onChange={(e) => setTransferQty(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono font-bold"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferItem(null)}
                className="rounded-xl border border-[#D8CFC2] px-4 py-2 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={fromLoc === toLoc}
                className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1E1B18] disabled:opacity-50 cursor-pointer"
              >
                Confirm Transfer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Recent Wastage Log Section */}
      {wastageLogs.length > 0 && (
        <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-red-50/50 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#B91C1C]">
              Recent Spoilage &amp; Wastage Activity
            </h2>
            <span className="font-mono text-xs text-[#B91C1C]">{wastageLogs.length} entries</span>
          </div>
          <div className="divide-y divide-[#F3EEE6] text-xs">
            {wastageLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div>
                  <span className="font-bold text-[#1E1B18]">{log.inventoryItemName}</span>
                  <span className="mx-2 text-[#D8CFC2]">·</span>
                  <span className="text-[#6B6359]">{log.reason}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                  <span className="font-bold text-[#B91C1C]">
                    -{formatStockQuantity(log.quantityLost, log.unit)}
                  </span>
                  <span className="text-[#8C8275]">{formatRelativeTime(log.loggedAt)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export { InventoryTab };
