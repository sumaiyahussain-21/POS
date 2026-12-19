import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  CalendarRange,
  CheckCircle2,
  ChefHat,
  Cpu,
  Download,
  Layers,
  Package,
  Play,
  Search,
  ShieldAlert,
  Sparkles,
  Upload,
  X
} from "lucide-react";
import {
  calculateProductCosting,
  calculateProductionYieldAndVariance
} from "../../utils/erpLogic";
import { buildMrpBreakdownBuckets, runDateRangeMrp } from "../../utils/erpExtensions";
import { downloadStyledExcelSheet, readSpreadsheetFileAsRows } from "../../utils/excelExport";
import { formatPKR, formatStockQuantity } from "../../utils/storeLogic";
import { FgMrpWorkspace } from "./FgMrpWorkspace";
import { MrpBucketsSummary } from "./MrpBucketsSummary";
import { PurchaseOrderModal } from "./PurchaseOrderModal";
import { SearchableSelect } from "../ui/SearchableSelect";

function ProductionMrpTab({
  menu,
  orders = [],
  inventory,
  suppliers,
  erp,
  onGenerateMrpConsolidatedPos,
  onGenerateMrpPrs,
  onCreateProductionOrder,
  onCompleteProductionOrder,
  onToggleBatchQuarantine,
  onUpdateFgInventory,
  onAddFgProductionPlan,
  onToggleFgPlanStatus,
  onGenerateDraftPos,
  onUpdateDraftPo,
  onSubmitDraftPoForApproval,
  onConvertDraftPoToOfficial,
  onDeleteDraftPo,
  onCreateDirectPo,
  onNavigateToPurchaseOrders
}) {
  const [subTab, setSubTab] = useState("fg-mrp");
  const todayStr = new Date().toISOString().slice(0, 10);
  const weekAgoStr = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(weekAgoStr);
  const [endDate, setEndDate] = useState(todayStr);

  // Date-Range MRP Inline Search Bars (No scrolling dropdowns)
  const [menuSearchQuery, setMenuSearchQuery] = useState("");
  const [itemRawMatSearch, setItemRawMatSearch] = useState("");
  const [lastMrpRunAt, setLastMrpRunAt] = useState(null);
  const [mrpImportNotice, setMrpImportNotice] = useState(null);
  const [dateRangePoModalOpen, setDateRangePoModalOpen] = useState(false);
  const mrpCsvInputRef = useRef(null);
  const explodedTableRef = useRef(null);

  const [selectedMenuIds, setSelectedMenuIds] = useState(() => menu.slice(0, 4).map((m) => m.id));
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

  const invById = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);

  const filteredMenuForMultiSelect = useMemo(() => {
    const q = menuSearchQuery.trim().toLowerCase();
    if (!q) return menu;
    return menu.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        String(m.category || "").toLowerCase().includes(q)
    );
  }, [menu, menuSearchQuery]);

  const selectedMenuItems = useMemo(
    () => menu.filter((m) => selectedMenuIds.includes(m.id)),
    [menu, selectedMenuIds]
  );

  const mrpResult = useMemo(() => {
    if (selectedMenuIds.length === 0 || selectedMaterialIds.length === 0) {
      const sMs = Date.parse(startDate);
      const eMs = Date.parse(endDate);
      const daysCount =
        !Number.isNaN(sMs) && !Number.isNaN(eMs) && eMs >= sMs
          ? Math.max(1, Math.floor((eMs - sMs) / 86400000) + 1)
          : 1;
      return { daysCount, days: daysCount, horizonDays: daysCount, rows: [], consolidatedSuppliers: [] };
    }
    return runDateRangeMrp({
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
  }, [startDate, endDate, selectedMenuIds, selectedMaterialIds, dailyDemands, menu, inventory, erp.purchaseOrders, erp.planningMeta, suppliers]);

  const mrpRows = mrpResult.rows;
  const mrpRowByMatId = useMemo(
    () => new Map(mrpRows.map((r) => [r.inventoryItemId, r])),
    [mrpRows]
  );

  // Organized FG -> Raw Materials table groups (1st FG + its raw materials, 2nd FG + its raw materials, ...)
  const fgGroupedRequirements = useMemo(() => {
    const horizon = mrpResult.horizonDays || 1;
    return selectedMenuItems.map((fg, fgIdx) => {
      const dailyUnits = Math.max(0, Number(dailyDemands[fg.id]) || 0);
      const totalPlannedUnits = Math.round(dailyUnits * horizon);
      const recipeList = Array.isArray(fg.recipe) ? fg.recipe : [];
      const rawMaterials = recipeList
        .filter((req) => selectedMaterialIds.includes(req.inventoryItemId))
        .map((req) => {
          const inv = invById.get(req.inventoryItemId);
          const mrpRow = mrpRowByMatId.get(req.inventoryItemId);
          const fgGrossReq = Math.round(req.quantity * totalPlannedUnits * 100) / 100;
          return {
            key: `${fg.id}-${req.inventoryItemId}`,
            inventoryItemId: req.inventoryItemId,
            materialName: inv?.name || mrpRow?.materialName || req.inventoryItemId,
            unit: inv?.unit || mrpRow?.unit || "units",
            recipeQtyPerUnit: req.quantity,
            fgGrossReq,
            totalGrossRequirement: mrpRow?.grossRequirement ?? fgGrossReq,
            availableStock: mrpRow?.availableStock ?? inv?.currentStock ?? 0,
            safetyStock: mrpRow?.safetyStock ?? inv?.reorderLevel ?? 0,
            openPoIncoming: mrpRow?.openPoIncoming ?? 0,
            netShortage: mrpRow?.netShortage ?? 0,
            suggestedOrderQty: mrpRow?.suggestedOrderQty ?? 0,
            estimatedCostPkr: mrpRow?.estimatedCostPkr ?? 0,
            preferredSupplierName: mrpRow?.preferredSupplierName || inv?.supplierName || "Default Supplier",
            planningLeadTimeDays: mrpRow?.planningLeadTimeDays ?? inv?.leadDays ?? 2
          };
        });

      return {
        index: fgIdx + 1,
        menuItem: fg,
        dailyUnits,
        totalPlannedUnits,
        rawMaterials
      };
    });
  }, [selectedMenuItems, dailyDemands, mrpResult.horizonDays, selectedMaterialIds, invById, mrpRowByMatId]);

  // Filtered Item Raw Materials cards (grouped by menu item name)
  const itemRawMaterialGroups = useMemo(() => {
    const q = itemRawMatSearch.trim().toLowerCase();
    return selectedMenuItems
      .map((fg) => {
        const mats = (fg.recipe || [])
          .map((req) => {
            const inv = invById.get(req.inventoryItemId);
            if (!inv) return null;
            return {
              ...inv,
              recipeQtyPerUnit: req.quantity
            };
          })
          .filter(Boolean);
        if (!q) {
          return { fg, mats };
        }
        const fgMatches = fg.name.toLowerCase().includes(q) || String(fg.category || "").toLowerCase().includes(q);
        if (fgMatches) return { fg, mats };
        const matchedMats = mats.filter((m) => m.name.toLowerCase().includes(q));
        if (matchedMats.length === 0) return null;
        return { fg, mats: matchedMats };
      })
      .filter(Boolean);
  }, [selectedMenuItems, invById, itemRawMatSearch]);

  const shortageRows = mrpRows.filter((r) => r.netShortage > 0);
  const dateRangeBuckets = useMemo(
    () => buildMrpBreakdownBuckets(mrpRows, inventory),
    [mrpRows, inventory]
  );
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

  const handleRunDateRangeMrp = () => {
    setLastMrpRunAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    if (explodedTableRef.current) {
      explodedTableRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleExportDateRangeExcel = () => {
    const excelRows = [];
    fgGroupedRequirements.forEach((group) => {
      excelRows.push([
        `FG #${group.index}: ${group.menuItem.name}`,
        `Forecast: ${group.dailyUnits}/day × ${mrpResult.horizonDays}d = ${group.totalPlannedUnits} units`,
        "",
        "",
        "",
        "",
        "",
        "",
        ""
      ]);
      group.rawMaterials.forEach((rm) => {
        excelRows.push([
          `  ↳ ${rm.materialName}`,
          rm.preferredSupplierName,
          `${rm.fgGrossReq} ${rm.unit}`,
          `${rm.totalGrossRequirement} ${rm.unit}`,
          `${rm.availableStock} ${rm.unit}`,
          `${rm.safetyStock} ${rm.unit}`,
          `+${rm.openPoIncoming} ${rm.unit}`,
          rm.netShortage > 0 ? `-${rm.netShortage} ${rm.unit}` : "Covered",
          rm.estimatedCostPkr
        ]);
      });
    });

    downloadStyledExcelSheet({
      filename: `biteflow-date-range-mrp-${startDate}-to-${endDate}.xlsx`,
      sheetName: "Date-Range MRP",
      reportTitle: `Exploded Date-Range Material Requirements (${startDate} to ${endDate})`,
      headers: [
        "Finished Good / Raw Material",
        "Supplier / Forecast",
        "FG Gross Req.",
        "Total Gross Req.",
        "Available Stock",
        "Safety Stock",
        "Open PO",
        "Net Shortage",
        "Est. Cost (PKR)"
      ],
      rows: excelRows,
      numericColumnIndices: [8]
    });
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

  const dateRangeInvalid = Boolean(startDate && endDate && startDate > endDate);

  return (
    <div className="space-y-6 animate-tab-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            FG-Based MRP &amp; Kitchen Production Planning
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Production-driven multi-level MRP: calculate net menu dish production, explode BOMs across ingredients, audit usable stock &amp; open supplies, and generate consolidated supplier Draft POs.
          </p>
        </div>
      </div>

      <div role="tablist" aria-label="Production and MRP sections" className="flex flex-wrap gap-2">
        {[
          { id: "fg-mrp", label: `FG-Based MRP (4-Screen ERP)`, icon: Cpu },
          { id: "mrp", label: `Date-Range MRP Forecast (${shortageRows.length})`, icon: BarChart3 },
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
              data-testid={`prod-subtab-${tab.id}`}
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

      {/* PRIMARY SUB-TAB: 4-Screen Production-Driven FG-Based MRP */}
      {subTab === "fg-mrp" && (
        <FgMrpWorkspace
          menu={menu}
          orders={orders}
          inventory={inventory}
          suppliers={suppliers}
          erp={erp}
          onUpdateFgInventory={onUpdateFgInventory}
          onAddFgProductionPlan={onAddFgProductionPlan}
          onToggleFgPlanStatus={onToggleFgPlanStatus}
          onGenerateDraftPos={onGenerateDraftPos}
          onUpdateDraftPo={onUpdateDraftPo}
          onSubmitDraftPoForApproval={onSubmitDraftPoForApproval}
          onConvertDraftPoToOfficial={onConvertDraftPoToOfficial}
          onDeleteDraftPo={onDeleteDraftPo}
          onCreateDirectPo={onCreateDirectPo}
          onNavigateToPurchaseOrders={onNavigateToPurchaseOrders}
        />
      )}

      {/* SUB-TAB 1: Date-Range MRP Run Planner (Start Date, End Date, Inline Multi-Select Search, Item Raw Materials & FG-Grouped Table) */}
      {subTab === "mrp" && (
        <div className="space-y-5">
          <section className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-5">
            {/* Row 1: Start Date + End Date + Inline Menu Search Bar (No Scroll Dropdown) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-2">
                <label htmlFor="mrp-start" className="flex items-center gap-1 text-xs font-bold text-[#574E42] mb-1">
                  <CalendarRange className="h-3.5 w-3.5 text-[#B45309]" />
                  Start Date
                </label>
                <input
                  id="mrp-start"
                  data-testid="mrp-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono font-bold"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="mrp-end" className="block text-xs font-bold text-[#574E42] mb-1">
                  End Date
                </label>
                <input
                  id="mrp-end"
                  data-testid="mrp-end-date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono font-bold"
                />
              </div>

              {/* Inline Multiple Menu Items Search Bar (Type to show matching items immediately — no scroll dropdown) */}
              <div className="md:col-span-6">
                <label htmlFor="mrp-menu-search" className="flex items-center gap-1 text-xs font-bold text-[#574E42] mb-1">
                  <Search className="h-3.5 w-3.5 text-[#B45309]" />
                  Search Menu Items (Multi-Select)
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C8275]"
                    aria-hidden="true"
                  />
                  <input
                    id="mrp-menu-search"
                    data-testid="mrp-menu-search-input"
                    type="text"
                    autoComplete="off"
                    value={menuSearchQuery}
                    onChange={(e) => setMenuSearchQuery(e.target.value)}
                    placeholder="Type burger, deal, fries or drink name to filter & select multiple..."
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white pl-9 pr-8 py-2 text-xs text-[#1E1B18] placeholder:text-[#9E9589] focus:border-[#F59E0B] focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60"
                  />
                  {menuSearchQuery && (
                    <button
                      type="button"
                      aria-label="Clear menu search"
                      onClick={() => setMenuSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C8275] hover:text-[#1E1B18] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="md:col-span-2 flex items-center justify-end">
                <span className="w-full text-center rounded-xl bg-[#FEF9C3] border border-[#F59E0B]/40 px-3 py-2 text-xs font-mono font-bold text-[#B45309]">
                  Horizon: {mrpResult.horizonDays} day{mrpResult.horizonDays === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            {dateRangeInvalid && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C]">
                Start Date cannot be after End Date. Please select a valid date range.
              </div>
            )}

            {/* Run MRP Action Row right beneath Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#F3EEE6]">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  data-testid="run-date-range-mrp-btn"
                  disabled={dateRangeInvalid || selectedMenuIds.length === 0}
                  onClick={handleRunDateRangeMrp}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1E1B18] hover:bg-[#332E29] disabled:opacity-45 px-5 py-2.5 text-xs sm:text-sm font-bold text-[#FDE047] cursor-pointer shadow-xs transition-colors"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Run MRP</span>
                </button>
                {lastMrpRunAt && (
                  <span className="text-xs font-medium text-[#15803D]" data-testid="date-range-mrp-ran-badge">
                    MRP calculated at {lastMrpRunAt} · {selectedMenuItems.length} finished good(s) exploded
                  </span>
                )}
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

            {/* 1. Multi-Select Menu Items & Daily Forecast (NO SCROLL CONTAINER — filtered live by Search Bar above) */}
            <div data-testid="multi-select-menu-section">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <h2 className="font-display text-sm font-bold text-[#1E1B18]">
                  1. Multi-Select Menu Items &amp; Daily Units Forecast ({selectedMenuIds.length}/{menu.length} selected)
                </h2>
                <div className="flex items-center gap-3 text-xs">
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

              {filteredMenuForMultiSelect.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D8CFC2] bg-[#FAF8F4] px-4 py-6 text-center text-xs text-[#6B6359]">
                  No menu items matched &ldquo;{menuSearchQuery}&rdquo;.{" "}
                  <button
                    type="button"
                    onClick={() => setMenuSearchQuery("")}
                    className="font-bold text-[#B45309] hover:underline cursor-pointer"
                  >
                    Show all menu items
                  </button>
                </div>
              ) : (
                <div
                  data-testid="multi-select-menu-grid"
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
                >
                  {filteredMenuForMultiSelect.map((item) => {
                    const checked = selectedMenuIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        data-testid={`mrp-menu-card-${item.id}`}
                        className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition-colors ${
                          checked ? "bg-[#FEF9C3]/50 border-[#F59E0B]" : "bg-[#FAF8F4] border-[#EFE9DF] opacity-80"
                        }`}
                      >
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleMenuSelection(item.id)}
                            className="mt-0.5 accent-[#1E1B18]"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-[#1E1B18] leading-snug block">
                              {item.name}
                            </span>
                            <span className="text-[10px] text-[#786F63]">
                              {item.category} · {(item.recipe || []).length} raw material(s)
                            </span>
                          </div>
                        </label>
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#EFE9DF]/70">
                          <span className="text-[10px] font-semibold text-[#6B6359]">Units/day</span>
                          <input
                            type="number"
                            min={0}
                            max={500}
                            disabled={!checked}
                            aria-label={`Daily units for ${item.name}`}
                            value={dailyDemands[item.id] ?? 0}
                            onChange={(e) =>
                              setDailyDemands((prev) => ({
                                ...prev,
                                [item.id]: Math.max(0, Number(e.target.value) || 0)
                              }))
                            }
                            className="w-16 rounded-lg border border-[#DDD5C7] bg-white px-2 py-1 text-xs font-mono font-bold text-right tabular-nums"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Item Raw Materials (Replaces "Filter Raw Materials" — clearly shows each Menu Item Name and its Raw Materials) */}
            <div data-testid="item-raw-materials-section" className="pt-3 border-t border-[#EFE9DF] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-bold text-[#1E1B18]">
                    2. Item Raw Materials ({selectedMaterialIds.length}/{inventory.length} active)
                  </h2>
                  <p className="text-[11px] text-[#6B6359]">
                    Each selected menu item is shown below with its own recipe raw materials so you know exactly which dish each material belongs to.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative w-56 sm:w-64">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8C8275]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      autoComplete="off"
                      data-testid="item-raw-materials-search"
                      value={itemRawMatSearch}
                      onChange={(e) => setItemRawMatSearch(e.target.value)}
                      placeholder="Search item or raw material..."
                      className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF8F4] pl-8 pr-7 py-1.5 text-xs text-[#1E1B18] focus:bg-white focus:border-[#F59E0B] focus:outline-none"
                    />
                    {itemRawMatSearch && (
                      <button
                        type="button"
                        aria-label="Clear item raw material search"
                        onClick={() => setItemRawMatSearch("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8C8275] hover:text-[#1E1B18] cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedMaterialIds(
                        selectedMaterialIds.length === inventory.length ? [] : inventory.map((i) => i.id)
                      )
                    }
                    className="text-xs font-bold text-[#B45309] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {selectedMaterialIds.length === inventory.length ? "Unselect All" : "Select All"}
                  </button>
                </div>
              </div>

              {selectedMenuItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D8CFC2] bg-[#FAF8F4] px-4 py-5 text-center text-xs text-[#6B6359]">
                  Select one or more menu items above to view their Item Raw Materials here.
                </div>
              ) : itemRawMaterialGroups.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D8CFC2] bg-[#FAF8F4] px-4 py-5 text-center text-xs text-[#6B6359]">
                  No item raw materials matched &ldquo;{itemRawMatSearch}&rdquo;.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {itemRawMaterialGroups.map(({ fg, mats }) => {
                    const dailyUnits = Math.max(0, Number(dailyDemands[fg.id]) || 0);
                    const totalUnits = Math.round(dailyUnits * mrpResult.horizonDays);
                    const matIds = mats.map((m) => m.id);
                    const allItemMatsSelected = matIds.length > 0 && matIds.every((id) => selectedMaterialIds.includes(id));

                    return (
                      <div
                        key={fg.id}
                        data-testid={`item-raw-group-${fg.id}`}
                        className="rounded-xl border border-[#E7E0D5] bg-[#FAF8F4] px-4 py-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <Package className="h-3.5 w-3.5 text-[#B45309] shrink-0" aria-hidden="true" />
                            <span className="font-bold text-[#1E1B18]">{fg.name}</span>
                            <span className="text-[#8C8275]">·</span>
                            <span className="text-[#574E42]">Raw Materials ({mats.length})</span>
                            <span className="text-[#8C8275]">·</span>
                            <span className="font-mono text-[11px] text-[#786F63] tabular-nums">
                              {dailyUnits}/day × {mrpResult.horizonDays}d = {totalUnits} units
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (allItemMatsSelected) {
                                setSelectedMaterialIds((prev) => prev.filter((id) => !matIds.includes(id)));
                              } else {
                                setSelectedMaterialIds((prev) => [...new Set([...prev, ...matIds])]);
                              }
                            }}
                            className="text-[11px] font-bold text-[#B45309] hover:underline cursor-pointer"
                          >
                            {allItemMatsSelected ? "Unselect Item Materials" : "Select All Item Materials"}
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {mats.map((mat) => {
                            const active = selectedMaterialIds.includes(mat.id);
                            return (
                              <button
                                key={`${fg.id}-${mat.id}`}
                                type="button"
                                onClick={() => toggleMaterialSelection(mat.id)}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                                  active
                                    ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                                    : "bg-white text-[#6B6359] border-[#E7E0D5] hover:border-[#1E1B18]"
                                }`}
                              >
                                <span>{mat.name}</span>
                                <span className={`font-mono text-[10px] tabular-nums ${active ? "text-[#FDE047]" : "text-[#574E42]"}`}>
                                  ({mat.recipeQtyPerUnit} {mat.unit}/unit)
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Exploded Date-Range Material Requirements Table (Finished Good -> its Raw Materials -> 2nd Finished Good -> its Raw Materials) */}
          <section
            ref={explodedTableRef}
            className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EFE9DF] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#1E1B18]">
                  Exploded Date-Range Material Requirements ({startDate} → {endDate})
                </h2>
                <p className="text-xs text-[#6B6359] mt-0.5">
                  Organized by Finished Good first, followed immediately by each item&apos;s raw material requirements.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-mono font-bold text-[#B45309] tabular-nums">
                  {shortageRows.length} shortage SKU(s)
                </span>
                <input
                  ref={mrpCsvInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls,text/csv"
                  data-testid="date-range-mrp-csv-input"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    try {
                      const rows = await readSpreadsheetFileAsRows(file);
                      if (rows.length < 2) {
                        setMrpImportNotice({ tone: "error", text: "CSV file has no data rows." });
                        return;
                      }
                      const headers = rows[0].map((h) => String(h || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
                      const fgIdx = headers.findIndex((h) =>
                        ["finished good", "menu item", "dish", "recipe name", "item", "name"].includes(h)
                      );
                      const dailyIdx = headers.findIndex((h) =>
                        ["units day", "daily units", "units per day", "qty day", "quantity"].includes(h)
                      );
                      const plannedIdx = headers.findIndex((h) =>
                        ["planned fg units", "planned units", "total units"].includes(h)
                      );
                      if (fgIdx === -1) {
                        setMrpImportNotice({
                          tone: "error",
                          text: "Missing Finished Good / Menu Item column in uploaded CSV."
                        });
                        return;
                      }
                      const matchedIds = new Set();
                      const nextDemands = { ...dailyDemands };
                      const horizon = Math.max(1, mrpResult.horizonDays || 7);
                      for (let r = 1; r < rows.length; r += 1) {
                        const fgName = String(rows[r]?.[fgIdx] || "").trim();
                        if (!fgName) continue;
                        const matchedMenu = menu.find(
                          (m) => m.name.trim().toLowerCase() === fgName.toLowerCase()
                        );
                        if (!matchedMenu) continue;
                        matchedIds.add(matchedMenu.id);
                        const dVal = dailyIdx !== -1 ? Number(String(rows[r]?.[dailyIdx] || "").replace(/[^0-9.-]/g, "")) : NaN;
                        const pVal = plannedIdx !== -1 ? Number(String(rows[r]?.[plannedIdx] || "").replace(/[^0-9.-]/g, "")) : NaN;
                        if (Number.isFinite(dVal) && dVal > 0) {
                          nextDemands[matchedMenu.id] = Math.round(dVal);
                        } else if (Number.isFinite(pVal) && pVal > 0) {
                          nextDemands[matchedMenu.id] = Math.max(1, Math.round(pVal / horizon));
                        }
                      }
                      if (matchedIds.size === 0) {
                        setMrpImportNotice({
                          tone: "error",
                          text: "No matching BiteFlow menu item names found in the uploaded CSV."
                        });
                        return;
                      }
                      setSelectedMenuIds(Array.from(matchedIds));
                      setDailyDemands(nextDemands);
                      setLastMrpRunAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
                      setMrpImportNotice({
                        tone: "success",
                        text: `Imported forecast for ${matchedIds.size} menu item(s) from ${file.name}.`
                      });
                    } catch (err) {
                      setMrpImportNotice({ tone: "error", text: err?.message || "Failed to parse CSV file." });
                    }
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  data-testid="import-date-range-mrp-csv-btn"
                  onClick={() => mrpCsvInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E1B18]/20 bg-[#FEF9C3] hover:bg-[#FDE047] px-3.5 py-2 text-xs font-bold text-[#1E1B18] transition-colors cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import CSV</span>
                </button>
                <button
                  type="button"
                  data-testid="export-date-range-mrp-excel-btn"
                  disabled={fgGroupedRequirements.length === 0}
                  onClick={handleExportDateRangeExcel}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] hover:bg-[#332E29] disabled:opacity-45 px-3.5 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export Excel (.xlsx)</span>
                </button>
              </div>
            </div>
            {mrpImportNotice && (
              <div
                role="status"
                className={`px-5 py-2.5 text-xs font-semibold flex items-center justify-between border-b ${
                  mrpImportNotice.tone === "error"
                    ? "bg-red-50 border-red-200 text-[#B91C1C]"
                    : "bg-[#DCFCE7] border-emerald-200 text-[#15803D]"
                }`}
              >
                <span>{mrpImportNotice.text}</span>
                <button
                  type="button"
                  onClick={() => setMrpImportNotice(null)}
                  className="opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <div className="overflow-x-auto">
              <table
                className="w-full text-left border-collapse text-xs sm:text-sm"
                data-testid="exploded-date-range-mrp-table"
              >
                <thead>
                  <tr className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold text-xs">
                    <th className="py-3 pl-5 pr-2.5">Finished Good / Raw Material</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Item Req.</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Available</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Safety Stock</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Open PO</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Net Shortage</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Direct PO Qty</th>
                    <th className="py-3 pl-2.5 pr-5 text-right whitespace-nowrap">Est. Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6]">
                  {fgGroupedRequirements.map((group) => (
                    <React.Fragment key={group.menuItem.id}>
                      {/* Finished Good Header Row */}
                      <tr
                        data-testid={`mrp-fg-header-${group.menuItem.id}`}
                        className="bg-[#FEF9C3]/55 border-t-2 border-[#E7E0D5]"
                      >
                        <td colSpan={8} className="py-3 px-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-extrabold text-[#B45309]">
                                Finished Good #{group.index}
                              </span>
                              <span className="font-display text-sm font-extrabold text-[#1E1B18]">
                                {group.menuItem.name}
                              </span>
                              <span className="text-xs text-[#6B6359]">
                                · {group.menuItem.category}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-[#574E42]">
                              <span>
                                Planned:{" "}
                                <strong className="text-[#1E1B18]">
                                  {group.dailyUnits}/day × {mrpResult.horizonDays}d = {group.totalPlannedUnits} units
                                </strong>
                              </span>
                              <span>·</span>
                              <span>{group.rawMaterials.length} Raw Material(s)</span>
                            </div>
                          </div>
                        </td>
                      </tr>

                      {/* Raw Materials Belonging Directly to This Finished Good */}
                      {group.rawMaterials.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-3 pl-10 pr-5 text-xs text-[#786F63] italic">
                            No active raw materials selected for {group.menuItem.name}.
                          </td>
                        </tr>
                      ) : (
                        group.rawMaterials.map((row) => (
                          <tr
                            key={row.key}
                            data-testid={`mrp-fg-rm-row-${group.menuItem.id}-${row.inventoryItemId}`}
                            className="hover:bg-[#FAF8F4]/70 text-xs"
                          >
                            <td className="py-3 pl-9 pr-2.5">
                              <p className="font-bold text-[#1E1B18]">
                                <span className="text-[#B45309] mr-1.5" aria-hidden="true">↳</span>
                                {row.materialName}
                              </p>
                              <p className="text-[11px] text-[#786F63] pl-4">
                                {row.preferredSupplierName} · Lead {row.planningLeadTimeDays}d · Recipe:{" "}
                                {row.recipeQtyPerUnit} {row.unit}/unit
                              </p>
                            </td>
                            <td className="py-3 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                              <p className="font-semibold text-[#1E1B18]">
                                {row.fgGrossReq} {row.unit}
                              </p>
                              {row.totalGrossRequirement > row.fgGrossReq && (
                                <p className="text-[10px] text-[#786F63]">
                                  Total: {row.totalGrossRequirement} {row.unit}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                              {row.availableStock} {row.unit}
                            </td>
                            <td className="py-3 px-2.5 text-right font-mono tabular-nums text-[#786F63] whitespace-nowrap">
                              {row.safetyStock} {row.unit}
                            </td>
                            <td className="py-3 px-2.5 text-right font-mono tabular-nums text-[#1E1B18] whitespace-nowrap">
                              +{row.openPoIncoming} {row.unit}
                            </td>
                            <td
                              className={`py-3 px-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                                row.netShortage > 0 ? "text-[#B91C1C]" : "text-[#15803D]"
                              }`}
                            >
                              {row.netShortage > 0 ? `-${row.netShortage} ${row.unit}` : "Covered"}
                            </td>
                            <td className="py-3 px-2.5 text-right font-mono tabular-nums font-bold text-[#1E1B18] whitespace-nowrap">
                              {row.suggestedOrderQty > 0 ? `${row.suggestedOrderQty} ${row.unit}` : "—"}
                            </td>
                            <td className="py-3 pl-2.5 pr-5 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                              {row.estimatedCostPkr > 0 ? formatPKR(row.estimatedCostPkr) : "—"}
                            </td>
                          </tr>
                        ))
                      )}
                    </React.Fragment>
                  ))}
                  {fgGroupedRequirements.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-xs text-[#786F63]">
                        Select at least one menu item above and click <strong>Run MRP</strong> to see Finished Goods and their Raw Materials.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <MrpBucketsSummary
            buckets={dateRangeBuckets}
            testIdPrefix="daterange-mrp"
            buttonLabel="Purchase Order"
            onOpenPurchaseOrderModal={() => setDateRangePoModalOpen(true)}
          />

          <PurchaseOrderModal
            isOpen={dateRangePoModalOpen}
            onClose={() => setDateRangePoModalOpen(false)}
            inventory={inventory}
            suppliers={suppliers}
            erp={erp}
            prefillItems={dateRangeBuckets.itemsShort}
            onCreateDirectPo={onCreateDirectPo}
          />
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
                              : "bg-[#FEF9C3] text-[#B45309]"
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
                          <strong className={`font-mono ${yv.costVariancePkr > 0 ? "text-[#B91C1C]" : "text-[#15803D]"}`}>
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
                <SearchableSelect
                  value={prodIngId}
                  onChange={(e) => setProdIngId(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm"
                >
                  {inventory.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({formatStockQuantity(i.currentStock, i.unit)})
                    </option>
                  ))}
                </SearchableSelect>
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
                            : "bg-[#FEF9C3] text-[#B45309]"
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
                              ? "bg-red-50 text-[#B91C1C]"
                              : b.qualityStatus === "Near Expiry"
                              ? "bg-[#FEF9C3] text-[#B45309]"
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
