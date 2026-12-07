import { useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CalendarRange,
  CheckCircle2,
  ChefHat,
  Cpu,
  Layers,
  ShieldAlert,
  Sparkles
} from "lucide-react";
import {
  calculateProductCosting,
  calculateProductionYieldAndVariance
} from "../../utils/erpLogic";
import { runDateRangeMrp } from "../../utils/erpExtensions";
import { formatPKR, formatStockQuantity } from "../../utils/storeLogic";

function ProductionMrpTab({
  menu,
  inventory,
  suppliers,
  erp,
  onGenerateMrpConsolidatedPos,
  onGenerateMrpPrs,
  onCreateProductionOrder,
  onCompleteProductionOrder,
  onToggleBatchQuarantine
}) {
  const [subTab, setSubTab] = useState("mrp");
  const todayStr = new Date().toISOString().slice(0, 10);
  const nextWeekStr = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(nextWeekStr);
  const [selectedMenuIds, setSelectedMenuIds] = useState(() => menu.slice(0, 6).map((m) => m.id));
  const [selectedMaterialIds, setSelectedMaterialIds] = useState(() => inventory.map((i) => i.id));
  const [dailyDemands, setDailyDemands] = useState(() => {
    const initial = {};
    menu.forEach((m, idx) => {
      initial[m.id] = idx === 0 ? 35 : idx === 1 ? 22 : idx === 2 ? 18 : idx < 6 ? 12 : 6;
    });
    return initial;
  });

  // Production Batch state
  const [prodName, setProdName] = useState("Marinated Spicy Zinger Fillets (Batch)");
  const [prodIngId, setProdIngId] = useState(inventory[0]?.id ?? "inv-chicken");
  const [prodPlannedQty, setProdPlannedQty] = useState("80");
  const [prodIngQty, setProdIngQty] = useState("12");
  const [prodEmployee, setProdEmployee] = useState("Chef Tariq");
  const [completingOrder, setCompletingOrder] = useState(null);
  const [compAccepted, setCompAccepted] = useState("");
  const [compRejected, setCompRejected] = useState("2");
  const [compActualIng, setCompActualIng] = useState("");
  const [compReason, setCompReason] = useState("Standard fryer oil & marinade trim");

  const mrpResult = runDateRangeMrp({
    startDate,
    endDate,
    selectedMenuIds,
    selectedMaterialIds,
    dailyForecastByMenuId: dailyDemands,
    menu,
    inventory,
    openPos: erp.purchaseOrders,
    planningMeta: erp.planningMeta,
    suppliers
  });

  const mrpRows = mrpResult.rows;
  const shortageRows = mrpRows.filter((r) => r.netShortage > 0);
  const totalMrpOrderCost = shortageRows.reduce((s, r) => s + r.estimatedCostPkr, 0);
  const costingRows = menu.map((item) =>
    calculateProductCosting(item, inventory, erp.planningMeta)
  );

  const toggleMenuSelection = (id) => {
    setSelectedMenuIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleMaterialSelection = (id) => {
    setSelectedMaterialIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreateProd = (e) => {
    e.preventDefault();
    if (!prodName.trim()) return;
    onCreateProductionOrder({
      finishedProductName: prodName.trim(),
      ingredientId: prodIngId,
      plannedQuantity: Number(prodPlannedQty) || 50,
      plannedIngredientQty: Number(prodIngQty) || 10,
      assignedEmployee: prodEmployee
    });
    setProdName("");
  };

  const handleOpenComplete = (po) => {
    setCompletingOrder(po);
    setCompAccepted(String(Math.max(1, po.plannedQuantity - 2)));
    setCompRejected("2");
    setCompActualIng(String(po.plannedIngredientQty));
    setCompReason("Normal kitchen prep yield");
  };

  const handleConfirmComplete = (e) => {
    e.preventDefault();
    if (!completingOrder) return;
    onCompleteProductionOrder(
      completingOrder.id,
      Number(compAccepted) || completingOrder.plannedQuantity,
      Number(compRejected) || 0,
      Number(compActualIng) || completingOrder.plannedIngredientQty,
      compReason.trim()
    );
    setCompletingOrder(null);
  };

  return (
    <div className="space-y-6 animate-tab-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Date-Range MRP Run Planner &amp; Production
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Forecast kitchen demand across a custom date range, multi-select menu dishes &amp; raw materials, and generate consolidated Direct Purchase Orders for shortages.
          </p>
        </div>
      </div>

      <div role="tablist" aria-label="Production and MRP sections" className="flex flex-wrap gap-2">
        {[
          { id: "mrp", label: `Date-Range MRP Planner (${shortageRows.length} Shortages)`, icon: Cpu },
          { id: "production", label: `Production & Yield (${erp.productionOrders.length})`, icon: ChefHat },
          { id: "costing", label: `BOM & Product Costing`, icon: Calculator },
          { id: "batches", label: `FEFO Batches (${erp.batches.length})`, icon: Layers }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                active
                  ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                  : "bg-white text-[#4B4338] border-[#E7E0D5] hover:border-[#1E1B18]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: Date-Range MRP Run Planner */}
      {subTab === "mrp" && (
        <div className="space-y-5">
          {/* Date Range + Action Bar */}
          <section className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="mrp-start" className="flex items-center gap-1 text-xs font-bold text-[#574E42] mb-1">
                    <CalendarRange className="h-3.5 w-3.5 text-[#B45309]" />
                    Start Date
                  </label>
                  <input
                    id="mrp-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="mrp-end" className="block text-xs font-bold text-[#574E42] mb-1">
                    End Date
                  </label>
                  <input
                    id="mrp-end"
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono font-bold"
                  />
                </div>
                <span className="rounded-xl bg-[#FEF9C3] border border-[#F59E0B]/40 px-3 py-2 text-xs font-mono font-bold text-[#92400E]">
                  Horizon: {mrpResult.horizonDays} day{mrpResult.horizonDays === 1 ? "" : "s"}
                </span>
              </div>

              {shortageRows.length > 0 && (
                <button
                  type="button"
                  data-testid="mrp-generate-pos-btn"
                  onClick={() => {
                    if (onGenerateMrpConsolidatedPos) {
                      onGenerateMrpConsolidatedPos(shortageRows, endDate);
                    } else if (onGenerateMrpPrs) {
                      onGenerateMrpPrs(
                        shortageRows.map((r) => ({
                          inventoryItemId: r.inventoryItemId,
                          quantity: r.suggestedOrderQty
                        }))
                      );
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#1E1B18] cursor-pointer shadow-xs"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Generate Consolidated Direct POs ({shortageRows.length} items · {formatPKR(totalMrpOrderCost)})
                  </span>
                </button>
              )}
            </div>

            {/* Multi-select Menu Items & Daily Forecast */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-display text-sm font-bold text-[#1E1B18]">
                  1. Multi-Select Menu Items &amp; Daily Units Forecast ({selectedMenuIds.length}/{menu.length} selected)
                </h2>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedMenuIds(menu.map((m) => m.id))}
                    className="font-bold text-[#B45309] hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMenuIds([])}
                    className="font-semibold text-[#6B6359] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-56 overflow-y-auto pr-1">
                {menu.map((item) => {
                  const checked = selectedMenuIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition-colors ${
                        checked ? "bg-[#FEF9C3]/50 border-[#F59E0B]" : "bg-[#FAF8F4] border-[#EFE9DF] opacity-70"
                      }`}
                    >
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMenuSelection(item.id)}
                          className="mt-0.5 accent-[#D99116]"
                        />
                        <span className="text-xs font-bold text-[#1E1B18] leading-snug">{item.name}</span>
                      </label>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-[#6B6359]">Units/day</span>
                        <input
                          type="number"
                          min={0}
                          max={500}
                          disabled={!checked}
                          value={dailyDemands[item.id] ?? 0}
                          onChange={(e) =>
                            setDailyDemands((prev) => ({
                              ...prev,
                              [item.id]: Math.max(0, Number(e.target.value) || 0)
                            }))
                          }
                          className="w-16 rounded-lg border border-[#DDD5C7] bg-white px-2 py-1 text-xs font-mono font-bold text-right"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Multi-select Raw Materials Filter */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-display text-sm font-bold text-[#1E1B18]">
                  2. Filter Raw Materials to Include ({selectedMaterialIds.length}/{inventory.length})
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedMaterialIds(
                      selectedMaterialIds.length === inventory.length ? [] : inventory.map((i) => i.id)
                    )
                  }
                  className="text-xs font-bold text-[#B45309] hover:underline cursor-pointer"
                >
                  {selectedMaterialIds.length === inventory.length ? "Unselect All" : "Select All"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {inventory.map((mat) => {
                  const active = selectedMaterialIds.includes(mat.id);
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => toggleMaterialSelection(mat.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                          : "bg-white text-[#6B6359] border-[#E7E0D5]"
                      }`}
                    >
                      {mat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Exploded MRP Table */}
          <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#1E1B18]">
                Exploded Date-Range Material Requirements ({startDate} → {endDate})
              </h2>
              <span className="text-xs font-mono font-bold text-[#B45309]">
                {shortageRows.length} shortage SKU(s)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                    <th className="py-3 pl-5 pr-3">Raw Material</th>
                    <th className="py-3 px-3 text-right">Gross Req.</th>
                    <th className="py-3 px-3 text-right">Available</th>
                    <th className="py-3 px-3 text-right">Safety Stock</th>
                    <th className="py-3 px-3 text-right">Open PO</th>
                    <th className="py-3 px-3 text-right">Net Shortage</th>
                    <th className="py-3 px-3 text-right">Direct PO Qty</th>
                    <th className="py-3 pl-3 pr-5 text-right">Est. Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6]">
                  {mrpRows.map((row) => (
                    <tr key={row.inventoryItemId} className="hover:bg-[#FAF8F4]/70">
                      <td className="py-3.5 pl-5 pr-3">
                        <p className="font-bold text-[#1E1B18]">{row.materialName}</p>
                        <p className="text-[11px] text-[#786F63]">
                          {row.preferredSupplierName} · Lead {row.planningLeadTimeDays}d
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold">
                        {row.grossRequirement} {row.unit}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                        {row.availableStock} {row.unit}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#786F63]">
                        {row.safetyStock} {row.unit}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#2563EB]">
                        +{row.openPoIncoming} {row.unit}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono tabular-nums font-bold ${
                          row.netShortage > 0 ? "text-red-700" : "text-[#15803D]"
                        }`}
                      >
                        {row.netShortage > 0 ? `-${row.netShortage} ${row.unit}` : "Covered"}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-[#1E1B18]">
                        {row.suggestedOrderQty > 0 ? `${row.suggestedOrderQty} ${row.unit}` : "—"}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right font-mono tabular-nums font-bold">
                        {row.estimatedCostPkr > 0 ? formatPKR(row.estimatedCostPkr) : "—"}
                      </td>
                    </tr>
                  ))}
                  {mrpRows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-xs text-[#786F63]">
                        Select at least one menu item and raw material above to run MRP demand explosion.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 2: Production Orders */}
      {subTab === "production" && (
        <div className="space-y-5">
          {completingOrder && (
            <form
              onSubmit={handleConfirmComplete}
              className="rounded-2xl bg-[#FEF9C3]/70 border border-[#F59E0B]/50 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-[#1E1B18]">
                    Complete Production &amp; Backflush · {completingOrder.orderNumber}
                  </h3>
                  <p className="text-xs text-[#574E42]">
                    {completingOrder.finishedProductName} · Planned {completingOrder.plannedQuantity}{" "}
                    {completingOrder.unit}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCompletingOrder(null)}
                  className="text-xs font-bold text-[#574E42] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold text-[#574E42] mb-1">Accepted Output</label>
                  <input
                    type="number"
                    min="0"
                    value={compAccepted}
                    onChange={(e) => setCompAccepted(e.target.value)}
                    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#574E42] mb-1">Rejected / Scrap</label>
                  <input
                    type="number"
                    min="0"
                    value={compRejected}
                    onChange={(e) => setCompRejected(e.target.value)}
                    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#574E42] mb-1">Actual Raw Qty</label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={compActualIng}
                    onChange={(e) => setCompActualIng(e.target.value)}
                    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#574E42] mb-1">Variance Note</label>
                  <input
                    type="text"
                    value={compReason}
                    onChange={(e) => setCompReason(e.target.value)}
                    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] py-2.5 px-4 text-xs sm:text-sm font-bold text-white cursor-pointer"
                >
                  Record Yield &amp; Deduct
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <section className="xl:col-span-8 rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EFE9DF]">
                <h2 className="font-display text-base font-bold text-[#1E1B18]">
                  Kitchen Production Orders &amp; Yield Variance
                </h2>
              </div>
              <div className="divide-y divide-[#F3EEE6]">
                {erp.productionOrders.map((po) => {
                  const yv = calculateProductionYieldAndVariance({
                    plannedQuantity: po.plannedQuantity,
                    acceptedQuantity: po.acceptedQuantity,
                    rejectedQuantity: po.rejectedQuantity,
                    plannedMaterialCostPkr: po.plannedMaterialCostPkr,
                    actualMaterialCostPkr: po.actualMaterialCostPkr
                  });
                  return (
                    <div key={po.id} className="p-5 space-y-2.5 hover:bg-[#FAF8F4]/70">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-[#785A28] mr-2">
                            {po.orderNumber}
                          </span>
                          <span className="text-sm font-bold text-[#1E1B18]">
                            {po.finishedProductName}
                          </span>
                        </div>
                        <span
                          className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                            po.status === "Completed"
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : "bg-[#FEF9C3] text-[#92400E]"
                          }`}
                        >
                          {po.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] p-3">
                        <div>
                          <span className="text-[#786F63] block">Planned vs Accepted</span>
                          <strong className="font-mono text-[#1E1B18]">
                            {po.acceptedQuantity} / {po.plannedQuantity} {po.unit}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[#786F63] block">Yield % / Scrap</span>
                          <strong className="font-mono text-[#1E1B18]">
                            {po.status === "Completed" ? `${yv.yieldPct}% (${po.rejectedQuantity} rej)` : "Pending"}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[#786F63] block">Planned → Actual Cost</span>
                          <strong className="font-mono text-[#1E1B18]">
                            {formatPKR(po.plannedMaterialCostPkr)} → {formatPKR(po.actualMaterialCostPkr)}
                          </strong>
                        </div>
                        <div className="text-right">
                          <span className="text-[#786F63] block">Cost Variance</span>
                          <strong className={`font-mono ${yv.costVariancePkr > 0 ? "text-red-700" : "text-[#15803D]"}`}>
                            {yv.costVariancePkr > 0 ? `+${formatPKR(yv.costVariancePkr)}` : formatPKR(yv.costVariancePkr)}
                          </strong>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B6359]">
                        <span>
                          Assigned: <strong className="text-[#1E1B18]">{po.assignedEmployee}</strong> ·{" "}
                          {po.storageLocation}
                        </span>
                        {po.status !== "Completed" && (
                          <button
                            type="button"
                            onClick={() => handleOpenComplete(po)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-3 py-1.5 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Complete &amp; Backflush</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <form
              onSubmit={handleCreateProd}
              className="xl:col-span-4 rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3.5 h-fit"
            >
              <h3 className="font-display text-base font-bold text-[#1E1B18]">
                Schedule Prep / Production Batch
              </h3>
              <div>
                <label className="block text-xs font-semibold text-[#574E42] mb-1">Batch Name</label>
                <input
                  type="text"
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#574E42] mb-1">Primary Raw Material</label>
                <select
                  value={prodIngId}
                  onChange={(e) => setProdIngId(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm"
                >
                  {inventory.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({formatStockQuantity(i.currentStock, i.unit)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#574E42] mb-1">Planned Output</label>
                  <input
                    type="number"
                    min="1"
                    value={prodPlannedQty}
                    onChange={(e) => setProdPlannedQty(e.target.value)}
                    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#574E42] mb-1">Planned Raw Qty</label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={prodIngQty}
                    onChange={(e) => setProdIngQty(e.target.value)}
                    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#574E42] mb-1">Assigned Chef</label>
                <input
                  type="text"
                  value={prodEmployee}
                  onChange={(e) => setProdEmployee(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] py-2.5 text-sm font-bold text-[#1E1B18] cursor-pointer"
              >
                Create Production Order
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: BOM & Product Costing */}
      {subTab === "costing" && (
        <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFE9DF]">
            <h2 className="font-display text-base font-bold text-[#1E1B18]">
              BOM Costing &amp; Gross Product Contribution
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                  <th className="py-3 pl-5 pr-3">Menu Product</th>
                  <th className="py-3 px-3 text-right">Selling Price</th>
                  <th className="py-3 px-3 text-right">Raw Cost</th>
                  <th className="py-3 px-3 text-right">Packaging</th>
                  <th className="py-3 px-3 text-right">Total Cost</th>
                  <th className="py-3 px-3 text-right">Contribution</th>
                  <th className="py-3 pl-3 pr-5 text-right">Margin %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {costingRows.map((c) => (
                  <tr key={c.menuItemId} className="hover:bg-[#FAF8F4]/70">
                    <td className="py-3.5 pl-5 pr-3">
                      <p className="font-bold text-[#1E1B18]">{c.name}</p>
                      <p className="text-[11px] text-[#786F63]">{c.category}</p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-bold">{formatPKR(c.sellingPricePkr)}</td>
                    <td className="py-3.5 px-3 text-right font-mono">{formatPKR(c.rawMaterialCostPkr)}</td>
                    <td className="py-3.5 px-3 text-right font-mono text-[#786F63]">{formatPKR(c.packagingCostPkr)}</td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold">{formatPKR(c.totalRecipeCostPkr)}</td>
                    <td className="py-3.5 px-3 text-right font-mono font-bold text-[#15803D]">
                      {formatPKR(c.grossContributionBeforeExpensesPkr)}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right">
                      <span
                        className={`inline-flex rounded-lg px-2.5 py-0.5 font-mono text-xs font-bold ${
                          c.contributionMarginPct >= 55
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-[#FEF9C3] text-[#92400E]"
                        }`}
                      >
                        {c.contributionMarginPct}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SUB-TAB 4: Batches */}
      {subTab === "batches" && (
        <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFE9DF]">
            <h2 className="font-display text-base font-bold text-[#1E1B18]">
              FEFO Batches &amp; Expiry Control
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                  <th className="py-3 pl-5 pr-3">Batch # &amp; GRN</th>
                  <th className="py-3 px-3">Material &amp; Supplier</th>
                  <th className="py-3 px-3">Location</th>
                  <th className="py-3 px-3 text-right">Remaining</th>
                  <th className="py-3 px-3">Expiry</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-5 text-right">Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {[...erp.batches]
                  .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
                  .map((b) => (
                    <tr key={b.id} className="hover:bg-[#FAF8F4]/70">
                      <td className="py-3.5 pl-5 pr-3">
                        <p className="font-mono font-bold text-[#1E1B18]">{b.batchNumber}</p>
                        <p className="text-[11px] text-[#786F63]">{b.grnNumber}</p>
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-semibold text-[#1E1B18]">{b.materialName}</p>
                        <p className="text-[11px] text-[#786F63]">{b.supplierName}</p>
                      </td>
                      <td className="py-3.5 px-3">{b.storageLocation}</td>
                      <td className="py-3.5 px-3 text-right font-mono font-bold">
                        {formatStockQuantity(b.remainingQuantity, b.unit)}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-xs">{b.expiryDate}</td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                            b.qualityStatus === "Quarantined" || b.qualityStatus === "Expired"
                              ? "bg-red-100 text-red-700"
                              : b.qualityStatus === "Near Expiry"
                              ? "bg-[#FEF9C3] text-[#92400E]"
                              : "bg-[#DCFCE7] text-[#15803D]"
                          }`}
                        >
                          {b.qualityStatus === "Near Expiry" && <AlertTriangle className="h-3 w-3" />}
                          {b.qualityStatus === "Quarantined" && <ShieldAlert className="h-3 w-3" />}
                          {b.qualityStatus}
                        </span>
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right">
                        <button
                          type="button"
                          onClick={() => onToggleBatchQuarantine(b.id)}
                          className="rounded-lg border border-[#DDD5C7] bg-white px-2.5 py-1 text-xs font-bold text-[#4B4338] hover:border-[#1E1B18] cursor-pointer"
                        >
                          {b.qualityStatus === "Quarantined" ? "Release" : "Quarantine"}
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

export { ProductionMrpTab };
