import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Cpu,
  Eye,
  FileSpreadsheet,
  FileText,
  Layers,
  PackageCheck,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X
} from "lucide-react";
import {
  BOM_VERSIONS,
  FOOD_VARIANTS,
  KITCHEN_PLANTS,
  WAREHOUSE_SCOPES,
  addDaysToIsoDate,
  runFgBasedMrp
} from "../../utils/fgMrpEngine";
import { formatPKR } from "../../utils/storeLogic";
import { buildMrpBreakdownBuckets } from "../../utils/erpExtensions";
import { SearchableSelect } from "../ui/SearchableSelect";
import { MrpBucketsSummary } from "./MrpBucketsSummary";
import { PurchaseOrderModal } from "./PurchaseOrderModal";

function FgMrpWorkspace({
  menu = [],
  orders = [],
  inventory = [],
  suppliers = [],
  erp = {},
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
  const [screen, setScreen] = useState("run"); // "run" | "fg" | "materials" | "draftpos"

  // Screen 1: MRP Run Configuration
  const [mrpRunDate, setMrpRunDate] = useState("2026-12-11");
  const [planningHorizonDays, setPlanningHorizonDays] = useState(14);
  const [kitchenPlant, setKitchenPlant] = useState(KITCHEN_PLANTS[0]);
  const [warehouseScope, setWarehouseScope] = useState(WAREHOUSE_SCOPES[0]);
  const [grProcessingDays, setGrProcessingDays] = useState(1);
  const [includeScrap, setIncludeScrap] = useState(true);
  const [defaultScrapPct, setDefaultScrapPct] = useState(3);
  const [includeConfirmedOrders, setIncludeConfirmedOrders] = useState(true);
  const [includePlannedOrders, setIncludePlannedOrders] = useState(true);
  const [includeSalesOrders, setIncludeSalesOrders] = useState(true);
  const [includeManualPlans, setIncludeManualPlans] = useState(true);
  const [includeForecasts, setIncludeForecasts] = useState(false);
  const [simulationVersion, setSimulationVersion] = useState(1);

  // Screen 2: Add FG Production Plan Form
  const [newPlanMenuId, setNewPlanMenuId] = useState(() => menu[0]?.id || "");
  const [newPlanSource, setNewPlanSource] = useState("Confirmed Production Order");
  const [newPlanVariant, setNewPlanVariant] = useState(FOOD_VARIANTS[0]);
  const [newPlanQty, setNewPlanQty] = useState("60");
  const [newPlanReqDate, setNewPlanReqDate] = useState(() => addDaysToIsoDate("2026-12-11", 4));
  const [newPlanBomVersion, setNewPlanBomVersion] = useState("v1.0");
  const [newPlanPlant, setNewPlanPlant] = useState(KITCHEN_PLANTS[0]);

  // Screen 3: Material-Wise Drill-Down Modal
  const [drilldownMaterialId, setDrilldownMaterialId] = useState(null);

  // Screen 4: Draft PO Filter & Inline Edit State
  const [draftFilter, setDraftFilter] = useState("All");
  const [draftEdits, setDraftEdits] = useState({}); // { [dpoId]: { [invId]: { quantity, unitPricePkr } } }
  const [poModalOpen, setPoModalOpen] = useState(false);

  useEffect(() => {
    if (!drilldownMaterialId) return;
    const onKey = (ev) => {
      if (ev.key === "Escape") setDrilldownMaterialId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drilldownMaterialId]);

  const dailyForecastDefaults = useMemo(() => {
    const map = {};
    menu.forEach((m, idx) => {
      map[m.id] = idx === 0 ? 15 : idx === 1 ? 10 : idx < 4 ? 6 : 0;
    });
    return map;
  }, [menu]);

  const fgInventory = erp.fgInventory || {};
  const fgProductionPlans = erp.fgProductionPlans || [];
  const mrpDraftPos = erp.mrpDraftPos || [];

  const mrpResult = useMemo(
    () =>
      runFgBasedMrp({
        mrpRunDate,
        planningHorizonDays,
        kitchenPlant,
        warehouseScope,
        grProcessingDays,
        includeScrap,
        defaultScrapPct,
        includeConfirmedOrders,
        includePlannedOrders,
        includeSalesOrders,
        includeForecasts,
        includeManualPlans,
        dailyForecastByMenuId: dailyForecastDefaults,
        menu,
        orders,
        inventory,
        suppliers,
        supplierMappings: erp.supplierMappings || [],
        planningMeta: erp.planningMeta || {},
        subAssemblies: erp.subAssemblies || [],
        fgInventory,
        fgProductionPlans,
        purchaseOrders: erp.purchaseOrders || [],
        requisitions: erp.requisitions || [],
        mrpDraftPos
      }),
    [
      simulationVersion,
      mrpRunDate,
      planningHorizonDays,
      kitchenPlant,
      warehouseScope,
      grProcessingDays,
      includeScrap,
      defaultScrapPct,
      includeConfirmedOrders,
      includePlannedOrders,
      includeSalesOrders,
      includeForecasts,
      includeManualPlans,
      dailyForecastDefaults,
      menu,
      orders,
      inventory,
      suppliers,
      erp.supplierMappings,
      erp.planningMeta,
      erp.subAssemblies,
      fgInventory,
      fgProductionPlans,
      erp.purchaseOrders,
      erp.requisitions,
      mrpDraftPos
    ]
  );

  const drilldownMaterial = useMemo(
    () => mrpResult.materialAnalysis.find((m) => m.inventoryItemId === drilldownMaterialId) || null,
    [mrpResult.materialAnalysis, drilldownMaterialId]
  );

  const mrpBuckets = useMemo(
    () => buildMrpBreakdownBuckets(mrpResult.materialAnalysis, inventory),
    [mrpResult.materialAnalysis, inventory]
  );

  const filteredDraftPos = useMemo(() => {
    if (draftFilter === "All") return mrpDraftPos;
    return mrpDraftPos.filter((d) => d.status === draftFilter);
  }, [mrpDraftPos, draftFilter]);

  const activeDraftPosCount = mrpDraftPos.filter(
    (d) => d.status === "Draft" || d.status === "Submitted for Approval"
  ).length;

  const handleRunSimulation = () => {
    setSimulationVersion((v) => v + 1);
  };

  const handleGenerateDraftPosClick = () => {
    if (onGenerateDraftPos) {
      onGenerateDraftPos(mrpResult);
      setScreen("draftpos");
    }
  };

  const handleAddPlanSubmit = (e) => {
    e.preventDefault();
    const dish = menu.find((m) => m.id === newPlanMenuId) || menu[0];
    if (!dish) return;
    const qty = Math.max(1, Math.round(Number(newPlanQty) || 0));
    if (onAddFgProductionPlan) {
      onAddFgProductionPlan({
        menuItemId: dish.id,
        dishName: dish.name,
        category: dish.category || "Signature Burgers",
        variant: newPlanVariant,
        kitchenPlant: newPlanPlant === "All Kitchen Branches" ? KITCHEN_PLANTS[0] : newPlanPlant,
        sourceType: newPlanSource,
        plannedQuantity: qty,
        requirementDate: newPlanReqDate || addDaysToIsoDate(mrpRunDate, 3),
        bomVersion: newPlanBomVersion
      });
    }
    setNewPlanQty("50");
  };

  const getDraftLineValue = (dpo, line, field) => {
    const edited = draftEdits?.[dpo.id]?.[line.inventoryItemId]?.[field];
    return edited !== undefined ? edited : line[field];
  };

  const setDraftLineValue = (dpoId, invId, field, value) => {
    setDraftEdits((prev) => ({
      ...prev,
      [dpoId]: {
        ...(prev[dpoId] || {}),
        [invId]: {
          ...(prev[dpoId]?.[invId] || {}),
          [field]: value
        }
      }
    }));
  };

  const handleSaveDraftPoEdits = (dpo) => {
    const editsForPo = draftEdits[dpo.id];
    if (!editsForPo || !onUpdateDraftPo) return;
    const updatedItems = dpo.items.map((line) => {
      const patch = editsForPo[line.inventoryItemId];
      if (!patch) return line;
      const qty = Math.max(1, Number(patch.quantity ?? line.quantity) || 1);
      const price = Math.max(1, Math.round(Number(patch.unitPricePkr ?? line.unitPricePkr) || 1));
      return {
        ...line,
        quantity: qty,
        unitPricePkr: price,
        lineTotalPkr: Math.round(qty * price)
      };
    });
    const estimatedValuePkr = updatedItems.reduce((s, i) => s + i.lineTotalPkr, 0);
    onUpdateDraftPo(dpo.id, { items: updatedItems, estimatedValuePkr });
    setDraftEdits((prev) => {
      const next = { ...prev };
      delete next[dpo.id];
      return next;
    });
  };

  const screens = [
    { id: "run", num: "1", label: "MRP Run & Dashboard", icon: Cpu },
    {
      id: "fg",
      num: "2",
      label: `FG Requirement Analysis (${mrpResult.summary.fgProductsCount})`,
      icon: UtensilsCrossed
    },
    {
      id: "materials",
      num: "3",
      label: `Material Analysis (${mrpResult.summary.materialsToPurchaseCount} Short)`,
      icon: Layers
    },
    {
      id: "draftpos",
      num: "4",
      label: `Draft PO Management (${mrpDraftPos.length})`,
      icon: FileText
    }
  ];

  return (
    <div className="space-y-5">
      {/* 4-Screen Production-Driven FG-Based MRP Navigation Bar */}
      <div
        role="tablist"
        aria-label="FG-Based MRP 4-Screen Workflow"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
      >
        {screens.map((sc) => {
          const Icon = sc.icon;
          const active = screen === sc.id;
          return (
            <button
              key={sc.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`fgmrp-tab-${sc.id}`}
              onClick={() => setScreen(sc.id)}
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-left border transition-all cursor-pointer ${
                active
                  ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18] shadow-sm"
                  : "bg-white text-[#433B31] border-[#E7E0D5] hover:border-[#1E1B18]"
              }`}
            >
              <span
                className={`h-7 w-7 rounded-xl flex items-center justify-center text-xs font-mono font-extrabold shrink-0 ${
                  active ? "bg-[#F59E0B] text-[#1E1B18]" : "bg-[#FAF6EC] text-[#B45309] border border-[#E7E0D5]"
                }`}
              >
                {sc.num}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-bold truncate ${active ? "text-[#FDE047]" : "text-[#1E1B18]"}`}>
                  {sc.label}
                </p>
                <p className={`text-[10px] truncate ${active ? "text-white/70" : "text-[#7A6F5D]"}`}>
                  {sc.id === "run" && "Date, Plant & 6-Step Status"}
                  {sc.id === "fg" && "Dish Demand vs Usable FG Stock"}
                  {sc.id === "materials" && "BOM Explosion & Drill-Down"}
                  {sc.id === "draftpos" && "Supplier Draft POs & Approval"}
                </p>
              </div>
              <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#FDE047]" : "text-[#8A7F6E]"}`} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* SCREEN 1: MRP RUN & MANUFACTURING / KITCHEN MRP DASHBOARD             */}
      {/* ===================================================================== */}
      {screen === "run" && (
        <div data-testid="fgmrp-screen-run" className="space-y-5">
          {/* Top KPI Dashboard Strip (Section 6 of ERP Spec) */}
          <section className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-[#DCFCE7] text-[#15803D] px-2 py-0.5 text-[11px] font-bold">
                    Simulation Completed
                  </span>
                  <span className="text-xs font-mono text-[#6B6359]">
                    MRP Run: <strong className="text-[#1E1B18]">{mrpResult.mrpRunDate}</strong> → Horizon{" "}
                    <strong className="text-[#1E1B18]">{mrpResult.horizonEndDate}</strong> ({mrpResult.planningHorizonDays} days)
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#1E1B18] mt-1">
                  Kitchen Manufacturing MRP Dashboard — {mrpResult.kitchenPlant}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="fgmrp-run-simulation-btn"
                  onClick={handleRunSimulation}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] hover:bg-[#FEF9C3] px-3.5 py-2 text-xs font-bold text-[#1E1B18] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#B45309]" />
                  Re-Run Simulation
                </button>
                <button
                  type="button"
                  data-testid="fgmrp-quick-generate-dpo-btn"
                  disabled={mrpResult.eligibleForDraftPo.length === 0}
                  onClick={handleGenerateDraftPosClick}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] hover:bg-[#332E29] disabled:opacity-45 px-4 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate Draft POs ({mrpResult.eligibleForDraftPo.length})
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-[#FAF8F4] border border-[#E7E0D5] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A6F5D]">FG Dishes Planned</p>
                <p
                  data-testid="fgmrp-kpi-fg-count"
                  className="font-display text-3xl font-extrabold text-[#1E1B18] font-mono tabular-nums mt-1"
                >
                  {mrpResult.summary.fgProductsCount}
                </p>
                <p className="text-[11px] text-[#6B6359] mt-1">
                  {mrpResult.summary.totalFgRequired.toLocaleString()} gross dish units required
                </p>
              </div>

              <div className="rounded-2xl bg-[#FAF8F4] border border-[#E7E0D5] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A6F5D]">Net Production</p>
                <p
                  data-testid="fgmrp-kpi-net-prod"
                  className="font-display text-3xl font-extrabold text-[#B45309] font-mono tabular-nums mt-1"
                >
                  {mrpResult.summary.totalNetFgProduction.toLocaleString()}
                </p>
                <p className="text-[11px] text-[#15803D] mt-1">
                  Saved {(mrpResult.summary.totalFgRequired - mrpResult.summary.totalNetFgProduction).toLocaleString()} via usable FG stock
                </p>
              </div>

              <div className="rounded-2xl bg-[#FAF8F4] border border-[#E7E0D5] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A6F5D]">Materials Checked</p>
                <p
                  data-testid="fgmrp-kpi-materials-checked"
                  className="font-display text-3xl font-extrabold text-[#1E1B18] font-mono tabular-nums mt-1"
                >
                  {mrpResult.summary.materialsCheckedCount}
                </p>
                <p className="text-[11px] text-[#6B6359] mt-1">
                  Scope: {mrpResult.warehouseScope}
                </p>
              </div>

              <div className="rounded-2xl bg-[#FEF9C3]/55 border border-[#F59E0B]/40 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">Materials to Purchase</p>
                <p
                  data-testid="fgmrp-kpi-to-purchase"
                  className="font-display text-3xl font-extrabold text-[#B91C1C] font-mono tabular-nums mt-1"
                >
                  {mrpResult.summary.materialsToPurchaseCount}
                </p>
                <p className="text-[11px] text-[#785A28] mt-1 font-mono font-bold">
                  Est. {formatPKR(mrpResult.summary.totalEstimatedProcurementPkr)}
                  {mrpResult.summary.exceptionsCount > 0 && ` · ${mrpResult.summary.exceptionsCount} exc.`}
                </p>
              </div>
            </div>
          </section>

          <MrpBucketsSummary
            buckets={mrpBuckets}
            testIdPrefix="fgmrp-run"
            buttonLabel="Purchase Order"
            onOpenPurchaseOrderModal={() => setPoModalOpen(true)}
          />

          {/* Left: MRP Planning Parameters | Right: 6-Step MRP Process Tracker */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <section className="xl:col-span-7 rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#EFE9DF] pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#1E1B18]">
                    MRP Planning Run Parameters
                  </h3>
                  <p className="text-xs text-[#6B6359]">
                    Configure run date, kitchen branch, horizon, warehouse scope, and demand sources.
                  </p>
                </div>
                <CalendarRange className="h-5 w-5 text-[#B45309]" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label htmlFor="fgmrp-run-date" className="block text-xs font-bold text-[#574E42] mb-1">
                    MRP Run Date
                  </label>
                  <input
                    id="fgmrp-run-date"
                    data-testid="fgmrp-run-date"
                    type="date"
                    value={mrpRunDate}
                    onChange={(e) => setMrpRunDate(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono font-bold text-[#1E1B18]"
                  />
                </div>

                <div>
                  <label htmlFor="fgmrp-plant" className="block text-xs font-bold text-[#574E42] mb-1">
                    Kitchen Branch / Plant
                  </label>
                  <SearchableSelect
                    id="fgmrp-plant"
                    data-testid="fgmrp-plant-select"
                    value={kitchenPlant}
                    onChange={(e) => setKitchenPlant(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-bold text-[#1E1B18]"
                  >
                    {KITCHEN_PLANTS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>

                <div>
                  <label htmlFor="fgmrp-horizon" className="block text-xs font-bold text-[#574E42] mb-1">
                    Planning Horizon (Days)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="fgmrp-horizon"
                      data-testid="fgmrp-horizon-input"
                      type="number"
                      min={1}
                      max={90}
                      value={planningHorizonDays}
                      onChange={(e) => setPlanningHorizonDays(Math.max(1, Number(e.target.value) || 7))}
                      className="w-20 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono font-bold text-[#1E1B18]"
                    />
                    <div className="flex gap-1">
                      {[7, 14, 30].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setPlanningHorizonDays(d)}
                          className={`rounded-lg px-2 py-1.5 text-[11px] font-mono font-bold border cursor-pointer ${
                            planningHorizonDays === d
                              ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                              : "bg-white text-[#574E42] border-[#DDD5C7]"
                          }`}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label htmlFor="fgmrp-warehouse" className="block text-xs font-bold text-[#574E42] mb-1">
                    Storage / Warehouse Rule
                  </label>
                  <SearchableSelect
                    id="fgmrp-warehouse"
                    data-testid="fgmrp-warehouse-select"
                    value={warehouseScope}
                    onChange={(e) => setWarehouseScope(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B18]"
                  >
                    {WAREHOUSE_SCOPES.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>

                <div>
                  <label htmlFor="fgmrp-gr-days" className="block text-xs font-bold text-[#574E42] mb-1">
                    GR Processing Time (Days)
                  </label>
                  <input
                    id="fgmrp-gr-days"
                    type="number"
                    min={0}
                    max={7}
                    value={grProcessingDays}
                    onChange={(e) => setGrProcessingDays(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-mono font-bold text-[#1E1B18]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#574E42] mb-1">
                    BOM Scrap / Kitchen Trim %
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#433B31] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeScrap}
                        onChange={(e) => setIncludeScrap(e.target.checked)}
                        className="accent-[#1E1B18]"
                      />
                      Apply
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      disabled={!includeScrap}
                      value={defaultScrapPct}
                      onChange={(e) => setDefaultScrapPct(Math.max(0, Number(e.target.value) || 0))}
                      className="w-20 rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 text-xs font-mono font-bold disabled:opacity-50"
                    />
                    <span className="text-xs font-mono text-[#6B6359]">%</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] p-3.5 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B6359]">
                  FG Demand Sources Included (Anti-Double-Counting Enabled)
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-[#1E1B18]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeConfirmedOrders}
                      onChange={(e) => setIncludeConfirmedOrders(e.target.checked)}
                      className="accent-[#1E1B18]"
                    />
                    Confirmed Production Orders
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includePlannedOrders}
                      onChange={(e) => setIncludePlannedOrders(e.target.checked)}
                      className="accent-[#1E1B18]"
                    />
                    Planned Production Orders
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSalesOrders}
                      onChange={(e) => setIncludeSalesOrders(e.target.checked)}
                      className="accent-[#1E1B18]"
                    />
                    Uncovered Dine-In / Takeaway / Delivery Orders
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeManualPlans}
                      onChange={(e) => setIncludeManualPlans(e.target.checked)}
                      className="accent-[#1E1B18]"
                    />
                    Manual Production Plans
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeForecasts}
                      onChange={(e) => setIncludeForecasts(e.target.checked)}
                      className="accent-[#1E1B18]"
                    />
                    Daily Kitchen Sales Forecast
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-[11px] text-[#6B6359]">
                  {mrpResult.summary.cancelledPlansCount > 0 && (
                    <span className="mr-3">
                      Excluded <strong className="text-[#1E1B18]">{mrpResult.summary.cancelledPlansCount}</strong> cancelled plan(s).
                    </span>
                  )}
                  {mrpResult.summary.excludedDoubleCountOrders > 0 && (
                    <span>
                      Prevented double-counting on <strong className="text-[#1E1B18]">{mrpResult.summary.excludedDoubleCountOrders}</strong> covered order(s).
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setScreen("fg")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] px-4 py-2 text-xs font-bold text-[#1E1B18] cursor-pointer"
                >
                  <span>Inspect FG Requirements</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </section>

            {/* 6-Step MRP Process Pipeline Card (Section 6 of ERP Spec) */}
            <section className="xl:col-span-5 rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#EFE9DF] pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#1E1B18]">
                    MRP Process Pipeline
                  </h3>
                  <p className="text-xs text-[#6B6359]">
                    End-to-end production-driven procurement stages
                  </p>
                </div>
                <ClipboardCheck className="h-5 w-5 text-[#15803D]" />
              </div>

              <div className="space-y-2">
                {mrpResult.processSteps.map((st) => {
                  const isDone = st.status === "Complete" || st.status === "Covered";
                  const targetScreen =
                    st.step <= 2 ? "fg" : st.step <= 5 ? "materials" : "draftpos";
                  return (
                    <button
                      key={st.step}
                      type="button"
                      onClick={() => setScreen(targetScreen)}
                      className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#EFE9DF] bg-[#FAF8F4] hover:bg-[#FEF9C3]/40 px-3.5 py-2.5 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-mono font-bold shrink-0 ${
                            isDone
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : "bg-[#FEF9C3] text-[#B45309]"
                          }`}
                        >
                          {st.step}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1E1B18] truncate">{st.title}</p>
                          <p className="text-[11px] text-[#6B6359] truncate">{st.detail}</p>
                        </div>
                      </div>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                          isDone
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-[#FEF9C3] text-[#B45309]"
                        }`}
                      >
                        {st.status}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SCREEN 2: FG REQUIREMENT ANALYSIS (MENU DISHES & NET FG PRODUCTION)   */}
      {/* ===================================================================== */}
      {screen === "fg" && (
        <div data-testid="fgmrp-screen-fg" className="space-y-5">
          <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#1E1B18]">
                  Finished Goods (Menu Dishes) Requirement &amp; Net Production Analysis
                </h2>
                <p className="text-xs text-[#6B6359] mt-0.5">
                  Formula: <strong className="font-mono text-[#1E1B18]">Net FG Production = FG Requirement − Usable FG Stock</strong> (excludes blocked, rejected &amp; reserved portions).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScreen("materials")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-3.5 py-2 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
              >
                <span>Explode BOM → Materials</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                    <th className="py-3 pl-5 pr-3">Finished Dish (FG)</th>
                    <th className="py-3 px-2.5 text-right">Confirmed</th>
                    <th className="py-3 px-2.5 text-right">Planned / Man.</th>
                    <th className="py-3 px-2.5 text-right">Open Orders</th>
                    <th className="py-3 px-2.5 text-right">Total Req.</th>
                    <th className="py-3 px-2.5 text-center">Ready FG (On-Hand / Res / Blk)</th>
                    <th className="py-3 px-2.5 text-right">Usable FG</th>
                    <th className="py-3 px-3 text-right">Net Production</th>
                    <th className="py-3 pl-2.5 pr-5 text-right">BOM &amp; Req. Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6]">
                  {mrpResult.fgRequirements.map((fg) => (
                    <tr key={fg.menuItemId} className="hover:bg-[#FAF8F4]/70">
                      <td className="py-3 pl-5 pr-3">
                        <p className="font-bold text-[#1E1B18]">{fg.dishName}</p>
                        <p className="text-[10px] text-[#7A6F5D]">{fg.category}</p>
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums">{fg.confirmedProdQty}</td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                        {fg.plannedProdQty + fg.manualPlanQty + fg.forecastQty}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums text-[#1E1B18]">
                        {fg.salesOrderQty}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono font-bold tabular-nums text-[#1E1B18]">
                        {fg.totalRequired}
                      </td>
                      <td className="py-3 px-2.5">
                        <div className="flex items-center justify-center gap-1">
                          <input
                            type="number"
                            min={0}
                            aria-label={`${fg.dishName} On-Hand FG Stock`}
                            data-testid={`fg-onhand-${fg.menuItemId}`}
                            value={fg.fgOnHand}
                            onChange={(e) =>
                              onUpdateFgInventory &&
                              onUpdateFgInventory(fg.menuItemId, {
                                onHand: Math.max(0, Number(e.target.value) || 0),
                                reserved: fg.fgReserved,
                                blocked: fg.fgBlocked
                              })
                            }
                            className="w-12 rounded-lg border border-[#D8CFC2] bg-white px-1.5 py-1 text-center font-mono text-[11px] font-bold"
                            title="Ready-to-serve FG On-Hand"
                          />
                          <span className="text-[#8A7F6E]">/</span>
                          <input
                            type="number"
                            min={0}
                            aria-label={`${fg.dishName} Reserved FG Stock`}
                            value={fg.fgReserved}
                            onChange={(e) =>
                              onUpdateFgInventory &&
                              onUpdateFgInventory(fg.menuItemId, {
                                onHand: fg.fgOnHand,
                                reserved: Math.max(0, Number(e.target.value) || 0),
                                blocked: fg.fgBlocked
                              })
                            }
                            className="w-11 rounded-lg border border-[#D8CFC2] bg-[#FAF8F4] px-1 py-1 text-center font-mono text-[11px]"
                            title="Reserved FG portions"
                          />
                          <span className="text-[#8A7F6E]">/</span>
                          <input
                            type="number"
                            min={0}
                            aria-label={`${fg.dishName} Blocked FG Stock`}
                            value={fg.fgBlocked}
                            onChange={(e) =>
                              onUpdateFgInventory &&
                              onUpdateFgInventory(fg.menuItemId, {
                                onHand: fg.fgOnHand,
                                reserved: fg.fgReserved,
                                blocked: Math.max(0, Number(e.target.value) || 0)
                              })
                            }
                            className="w-11 rounded-lg border border-red-200 bg-red-50/40 px-1 py-1 text-center font-mono text-[11px] text-[#B91C1C]"
                            title="Blocked / Rejected FG portions"
                          />
                        </div>
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono font-bold tabular-nums text-[#15803D]">
                        {fg.usableFgStock}
                      </td>
                      <td
                        data-testid={`fg-net-${fg.menuItemId}`}
                        className="py-3 px-3 text-right font-mono text-sm font-extrabold tabular-nums text-[#B45309]"
                      >
                        {fg.netFgProduction}
                      </td>
                      <td className="py-3 pl-2.5 pr-5 text-right font-mono text-[11px] text-[#574E42]">
                        <span className="rounded bg-[#FAF6EC] border border-[#E7E0D5] px-1.5 py-0.5 font-bold mr-1">
                          {fg.bomVersion}
                        </span>
                        {fg.earliestRequirementDate}
                      </td>
                    </tr>
                  ))}
                  {mrpResult.fgRequirements.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-xs text-[#786F63]">
                        No active FG demand falls within {mrpRunDate} → {mrpResult.horizonEndDate} for {kitchenPlant}. Add a production plan below or expand the planning horizon.
                      </td>
                    </tr>
                  )}
                </tbody>
                {mrpResult.fgRequirements.length > 0 && (
                  <tfoot className="bg-[#FAF8F4] border-t-2 border-[#E7E0D5] font-bold text-[#1E1B18]">
                    <tr>
                      <td className="py-3 pl-5 pr-3">Total ({mrpResult.fgRequirements.length} Dishes)</td>
                      <td className="py-3 px-2.5 text-right font-mono">
                        {mrpResult.fgRequirements.reduce((s, r) => s + r.confirmedProdQty, 0)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono">
                        {mrpResult.fgRequirements.reduce((s, r) => s + r.plannedProdQty + r.manualPlanQty + r.forecastQty, 0)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono text-[#1E1B18]">
                        {mrpResult.fgRequirements.reduce((s, r) => s + r.salesOrderQty, 0)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono">
                        {mrpResult.summary.totalFgRequired}
                      </td>
                      <td className="py-3 px-2.5 text-center text-[11px] text-[#6B6359]">Editable Ready Stock</td>
                      <td className="py-3 px-2.5 text-right font-mono text-[#15803D]">
                        {mrpResult.summary.totalFgRequired - mrpResult.summary.totalNetFgProduction}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-sm font-extrabold text-[#B45309]">
                        {mrpResult.summary.totalNetFgProduction}
                      </td>
                      <td className="py-3 pl-2.5 pr-5" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>

          {/* Manage FG Production Plans (Add Manual/Confirmed/Planned & Cancel/Restore) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <section className="xl:col-span-7 rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#EFE9DF] flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#1E1B18]">
                  Scheduled Kitchen FG Production Plans ({fgProductionPlans.length})
                </h3>
                <span className="text-[11px] text-[#6B6359]">
                  Cancelling a plan immediately reduces MRP demand
                </span>
              </div>
              <div className="divide-y divide-[#F3EEE6] max-h-80 overflow-y-auto">
                {fgProductionPlans.map((plan) => {
                  const isCancelled = plan.status === "Cancelled";
                  return (
                    <div
                      key={plan.id}
                      className={`px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
                        isCancelled ? "bg-[#FAF8F4]/70 opacity-65" : "hover:bg-[#FAF8F4]/50"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-[#785A28]">{plan.planNumber}</span>
                          <span className={`font-bold text-[#1E1B18] ${isCancelled ? "line-through" : ""}`}>
                            {plan.dishName}
                          </span>
                          <span className="rounded bg-[#FAF6EC] border border-[#E7E0D5] px-1.5 py-0.5 text-[10px] font-semibold text-[#574E42]">
                            {plan.variant || "Standard"}
                          </span>
                          <span className="rounded bg-[#FAF8F4] text-[#1E1B18] px-1.5 py-0.5 text-[10px] font-bold">
                            {plan.sourceType}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6B6359] mt-0.5">
                          {plan.kitchenPlant} · Req. <strong className="font-mono">{plan.requirementDate}</strong> · BOM{" "}
                          <strong className="font-mono">{plan.bomVersion || "v1.0"}</strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-extrabold text-[#1E1B18]">
                          {plan.plannedQuantity} pcs
                        </span>
                        <button
                          type="button"
                          data-testid={`fg-plan-toggle-${plan.id}`}
                          onClick={() => onToggleFgPlanStatus && onToggleFgPlanStatus(plan.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                            isCancelled
                              ? "border-[#25D366]/30 bg-[#DCFCE7] text-[#15803D]"
                              : "border-red-200 bg-red-50 text-[#B91C1C] hover:bg-red-50"
                          }`}
                        >
                          {isCancelled ? "Restore Plan" : "Cancel"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <form
              onSubmit={handleAddPlanSubmit}
              className="xl:col-span-5 rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3 h-fit"
            >
              <h3 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-[#B45309]" />
                Add FG Kitchen Production Plan
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-[#574E42] mb-1">Menu Dish (FG)</label>
                  <SearchableSelect
                    data-testid="fg-new-plan-dish"
                    value={newPlanMenuId}
                    onChange={(e) => setNewPlanMenuId(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-semibold"
                  >
                    {menu.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.category})
                      </option>
                    ))}
                  </SearchableSelect>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#574E42] mb-1">Demand Source</label>
                  <SearchableSelect
                    value={newPlanSource}
                    onChange={(e) => setNewPlanSource(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs"
                  >
                    <option value="Confirmed Production Order">Confirmed Production Order</option>
                    <option value="Planned Production Order">Planned Production Order</option>
                    <option value="Manual Plan">Manual Plan</option>
                  </SearchableSelect>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#574E42] mb-1">Food Variant</label>
                  <SearchableSelect
                    value={newPlanVariant}
                    onChange={(e) => setNewPlanVariant(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs"
                  >
                    {FOOD_VARIANTS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#574E42] mb-1">Planned Qty (Dishes)</label>
                  <input
                    data-testid="fg-new-plan-qty"
                    type="number"
                    min={1}
                    max={5000}
                    value={newPlanQty}
                    onChange={(e) => setNewPlanQty(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#574E42] mb-1">Requirement Date</label>
                  <input
                    type="date"
                    value={newPlanReqDate}
                    onChange={(e) => setNewPlanReqDate(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#574E42] mb-1">Alternative BOM</label>
                  <SearchableSelect
                    value={newPlanBomVersion}
                    onChange={(e) => setNewPlanBomVersion(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs"
                  >
                    {BOM_VERSIONS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#574E42] mb-1">Kitchen Branch</label>
                  <SearchableSelect
                    value={newPlanPlant}
                    onChange={(e) => setNewPlanPlant(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs"
                  >
                    {KITCHEN_PLANTS.filter((p) => p !== "All Kitchen Branches").map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>
              </div>

              <button
                type="submit"
                data-testid="fg-add-plan-submit"
                className="w-full rounded-xl bg-[#1E1B18] hover:bg-[#332E29] py-2.5 text-xs font-bold text-[#FDE047] cursor-pointer"
              >
                + Add Production Plan &amp; Recalculate MRP
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SCREEN 3: MATERIAL REQUIREMENT ANALYSIS & MATERIAL-WISE DRILL-DOWN    */}
      {/* ===================================================================== */}
      {screen === "materials" && (
        <div data-testid="fgmrp-screen-materials" className="space-y-5">
          {mrpResult.procurementExceptions.length > 0 && (
            <div
              data-testid="fgmrp-exceptions-banner"
              className="rounded-2xl bg-red-50 border border-red-200 p-4 flex flex-wrap items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="h-5 w-5 text-[#B91C1C] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-[#B91C1C]">
                    {mrpResult.procurementExceptions.length} Procurement Exception(s) Detected
                  </p>
                  <p className="text-[11px] text-[#B91C1C] mt-0.5">
                    Materials without an approved supplier or valid contracted price are held for manual purchasing review instead of creating invalid Draft POs.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScreen("draftpos")}
                className="rounded-xl bg-red-600 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                Review Exceptions
              </button>
            </div>
          )}

          <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#1E1B18]">
                  Consolidated Material Requirement &amp; Inventory Analysis
                </h2>
                <p className="text-xs text-[#6B6359] mt-0.5">
                  Formula: <strong className="font-mono text-[#1E1B18]">Purchase Req = Gross + Safety − Usable Avail − Open PO (on-time) − Open PR − Active DPO</strong>. Click any ingredient to audit FG dish drill-down.
                </p>
              </div>
              <button
                type="button"
                data-testid="fgmrp-materials-generate-dpo-btn"
                disabled={mrpResult.eligibleForDraftPo.length === 0}
                onClick={handleGenerateDraftPosClick}
                className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] disabled:opacity-45 px-4 py-2.5 text-xs font-bold text-[#1E1B18] cursor-pointer shadow-xs"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  Generate Draft POs ({mrpResult.eligibleForDraftPo.length} items ·{" "}
                  {formatPKR(mrpResult.summary.totalEstimatedProcurementPkr)})
                </span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                    <th className="py-3 pl-5 pr-3">Material &amp; Supplier</th>
                    <th className="py-3 px-2.5 text-right">Gross Req.</th>
                    <th className="py-3 px-2.5 text-right">Available</th>
                    <th className="py-3 px-2.5 text-right">Incoming</th>
                    <th className="py-3 px-2.5 text-right">Safety Stock</th>
                    <th className="py-3 px-2.5 text-right">Purchase Req.</th>
                    <th className="py-3 px-2.5 text-right">Suggested PO</th>
                    <th className="py-3 px-2.5 text-center">Lead-Time Check</th>
                    <th className="py-3 pl-2.5 pr-5 text-right">Drill-Down</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6]">
                  {mrpResult.materialAnalysis.map((mat) => (
                    <tr
                      key={mat.inventoryItemId}
                      data-testid={`fgmrp-mat-row-${mat.inventoryItemId}`}
                      className="hover:bg-[#FAF8F4]/70"
                    >
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[#1E1B18]">{mat.materialName}</span>
                          {mat.hasException && (
                            <span className="rounded bg-red-50 text-[#B91C1C] px-1.5 py-0.5 text-[10px] font-bold">
                              Exception
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#7A6F5D]">
                          {mat.sku} · {mat.supplierName} · Lead {mat.leadTimeDays}d (+{mat.grProcessingDays}d GR)
                        </p>
                      </td>
                      <td className="py-3.5 px-2.5 text-right font-mono font-bold tabular-nums text-[#1E1B18]">
                        {mat.grossRequired} {mat.unit}
                        {mat.scrapAddedQty > 0 && (
                          <span className="block text-[10px] font-normal text-[#7A6F5D]">
                            incl. +{mat.scrapAddedQty} scrap
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-2.5 text-right font-mono tabular-nums">
                        {mat.availableStock} {mat.unit}
                        {(mat.reservedStock > 0 || mat.blockedStock > 0) && (
                          <span className="block text-[10px] text-[#7A6F5D]">
                            OnHand {mat.onHandStock}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-2.5 text-right font-mono tabular-nums text-[#1E1B18]">
                        +{mat.incomingSupplyQty} {mat.unit}
                        {mat.lateOpenPoQty > 0 && (
                          <span className="block text-[10px] text-[#B45309]">
                            ({mat.lateOpenPoQty} late PO excl.)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-2.5 text-right font-mono tabular-nums text-[#6B6359]">
                        {mat.safetyStock} {mat.unit}
                      </td>
                      <td
                        className={`py-3.5 px-2.5 text-right font-mono font-extrabold tabular-nums ${
                          mat.purchaseRequirement > 0 ? "text-[#B91C1C]" : "text-[#15803D]"
                        }`}
                      >
                        {mat.purchaseRequirement > 0 ? `${mat.purchaseRequirement} ${mat.unit}` : "0 (Covered)"}
                      </td>
                      <td className="py-3.5 px-2.5 text-right font-mono font-bold tabular-nums text-[#1E1B18]">
                        {mat.suggestedOrderQty > 0 ? (
                          <>
                            <span>
                              {mat.suggestedOrderQty} {mat.unit}
                            </span>
                            <span className="block text-[10px] text-[#B45309]">
                              {formatPKR(mat.estimatedCostPkr)}
                            </span>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3.5 px-2.5 text-center">
                        {mat.purchaseRequirement > 0 ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                              mat.leadTimeFeasible
                                ? "bg-[#DCFCE7] text-[#15803D]"
                                : "bg-[#FEF9C3] text-[#B45309]"
                            }`}
                          >
                            {mat.leadTimeFeasible ? "On Time" : "Lead Risk"}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#7A6F5D]">OK</span>
                        )}
                        <span className="block text-[10px] font-mono text-[#7A6F5D] mt-0.5">
                          Req {mat.requirementDate}
                        </span>
                      </td>
                      <td className="py-3.5 pl-2.5 pr-5 text-right">
                        <button
                          type="button"
                          data-testid={`fgmrp-drilldown-btn-${mat.inventoryItemId}`}
                          onClick={() => setDrilldownMaterialId(mat.inventoryItemId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D8CFC2] bg-[#FAF6EC] hover:bg-[#FEF9C3] px-2.5 py-1.5 text-[11px] font-bold text-[#1E1B18] cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#B45309]" />
                          <span>{mat.contributions.length} Dishes</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {mrpResult.materialAnalysis.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-xs text-[#786F63]">
                        No material requirements exploded yet. Ensure at least one FG dish has Net Production &gt; 0.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <MrpBucketsSummary
            buckets={mrpBuckets}
            testIdPrefix="fgmrp-materials"
            buttonLabel="Purchase Order"
            onOpenPurchaseOrderModal={() => setPoModalOpen(true)}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* SCREEN 4: DRAFT PO MANAGEMENT & PROCUREMENT EXCEPTIONS                */}
      {/* ===================================================================== */}
      {screen === "draftpos" && (
        <div data-testid="fgmrp-screen-draftpos" className="space-y-5">
          {/* Action & Filter Bar */}
          <section className="rounded-2xl bg-white border border-[#E7E0D5] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {["All", "Draft", "Submitted for Approval", "Converted to PO"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setDraftFilter(st)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                    draftFilter === st
                      ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                      : "bg-[#FAF8F4] text-[#574E42] border-[#E7E0D5] hover:border-[#1E1B18]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="fgmrp-dpo-generate-btn"
                onClick={handleGenerateDraftPosClick}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] px-4 py-2 text-xs font-bold text-[#1E1B18] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {mrpResult.eligibleForDraftPo.length > 0
                    ? `Generate Draft POs (${mrpResult.eligibleForDraftPo.length} uncovered items)`
                    : "Re-Check Shortages (All Covered)"}
                </span>
              </button>
              {onNavigateToPurchaseOrders && (
                <button
                  type="button"
                  onClick={onNavigateToPurchaseOrders}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CFC2] bg-white hover:bg-[#FAF6EC] px-3.5 py-2 text-xs font-bold text-[#1E1B18] cursor-pointer"
                >
                  <span>Official PO Ledger</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </section>

          {/* Consolidated Supplier-Grouped Draft PO Cards */}
          {filteredDraftPos.length === 0 ? (
            <div className="rounded-2xl bg-white border border-dashed border-[#D8CFC2] p-10 text-center space-y-2">
              <FileSpreadsheet className="h-8 w-8 text-[#B45309] mx-auto" />
              <p className="font-display text-base font-bold text-[#1E1B18]">
                No Draft Purchase Orders in "{draftFilter}"
              </p>
              <p className="text-xs text-[#6B6359] max-w-md mx-auto">
                Click <strong>Generate Draft POs</strong> above to automatically group all uncovered raw material shortages by approved supplier, kitchen branch, and payment terms.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredDraftPos.map((dpo) => {
                const isEditable = dpo.status === "Draft";
                const isSubmitted = dpo.status === "Submitted for Approval";
                const isConverted = dpo.status === "Converted to PO";
                const hasPendingEdits = Boolean(draftEdits[dpo.id]);

                const liveTotal = (dpo.items || []).reduce((sum, line) => {
                  const qty = Number(getDraftLineValue(dpo, line, "quantity")) || 0;
                  const price = Number(getDraftLineValue(dpo, line, "unitPricePkr")) || 0;
                  return sum + Math.round(qty * price);
                }, 0);

                return (
                  <article
                    key={dpo.id}
                    data-testid={`dpo-card-${dpo.dpoNumber}`}
                    className="rounded-2xl bg-white border border-[#E7E0D5] shadow-xs overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="px-5 py-4 bg-[#FAF8F4] border-b border-[#EFE9DF] flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase ${
                                isConverted
                                  ? "bg-[#DCFCE7] text-[#15803D]"
                                  : isSubmitted
                                  ? "bg-[#DBEAFE] text-[#1E1B18]"
                                  : "bg-[#FEF9C3] text-[#B45309]"
                              }`}
                            >
                              {dpo.status}
                            </span>
                            <span className="font-mono text-base font-extrabold text-[#1E1B18]">
                              {dpo.dpoNumber}
                            </span>
                            {dpo.convertedPoNumber && (
                              <span className="font-mono text-xs font-bold text-[#15803D]">
                                → {dpo.convertedPoNumber}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold text-[#1E1B18] mt-1 flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5 text-[#B45309]" />
                            Supplier: {dpo.supplierName}
                          </p>
                          <p className="text-[11px] text-[#6B6359]">
                            {dpo.kitchenPlant} · {dpo.paymentTerms} · Req.{" "}
                            <span className="font-mono font-semibold">{dpo.requirementDate}</span>
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#7A6F5D]">
                            Estimated PO Value
                          </p>
                          <p className="font-display text-xl font-extrabold text-[#1E1B18] font-mono tabular-nums">
                            {formatPKR(liveTotal)}
                          </p>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#EFE9DF] text-[11px] text-[#6B6359]">
                            <tr>
                              <th className="py-2.5 pl-5 pr-2">Material</th>
                              <th className="py-2.5 px-2 text-right">Quantity</th>
                              <th className="py-2.5 px-2 text-right">Unit Price</th>
                              <th className="py-2.5 pl-2 pr-5 text-right">Line Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F3EEE6]">
                            {(dpo.items || []).map((line) => {
                              const qtyVal = getDraftLineValue(dpo, line, "quantity");
                              const priceVal = getDraftLineValue(dpo, line, "unitPricePkr");
                              const lineTotal = Math.round((Number(qtyVal) || 0) * (Number(priceVal) || 0));
                              return (
                                <tr key={line.inventoryItemId}>
                                  <td className="py-2.5 pl-5 pr-2">
                                    <p className="font-bold text-[#1E1B18]">{line.materialName}</p>
                                    <p className="text-[10px] text-[#7A6F5D]">
                                      Net shortage: {line.netShortage} {line.unit}
                                    </p>
                                  </td>
                                  <td className="py-2.5 px-2 text-right">
                                    {isEditable ? (
                                      <div className="inline-flex items-center gap-1">
                                        <input
                                          type="number"
                                          min={1}
                                          aria-label={`${line.materialName} quantity`}
                                          value={qtyVal}
                                          onChange={(e) =>
                                            setDraftLineValue(
                                              dpo.id,
                                              line.inventoryItemId,
                                              "quantity",
                                              e.target.value
                                            )
                                          }
                                          className="w-16 rounded-lg border border-[#D8CFC2] px-2 py-1 text-right font-mono font-bold text-xs"
                                        />
                                        <span className="text-[10px] text-[#6B6359]">{line.unit}</span>
                                      </div>
                                    ) : (
                                      <span className="font-mono font-bold">
                                        {line.quantity} {line.unit}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-2 text-right">
                                    {isEditable ? (
                                      <input
                                        type="number"
                                        min={1}
                                        aria-label={`${line.materialName} unit price`}
                                        value={priceVal}
                                        onChange={(e) =>
                                          setDraftLineValue(
                                            dpo.id,
                                            line.inventoryItemId,
                                            "unitPricePkr",
                                            e.target.value
                                          )
                                        }
                                        className="w-20 rounded-lg border border-[#D8CFC2] px-2 py-1 text-right font-mono text-xs"
                                      />
                                    ) : (
                                      <span className="font-mono">{formatPKR(line.unitPricePkr)}</span>
                                    )}
                                  </td>
                                  <td className="py-2.5 pl-2 pr-5 text-right font-mono font-bold text-[#1E1B18]">
                                    {formatPKR(lineTotal)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="px-5 py-3.5 bg-[#FAF8F4] border-t border-[#EFE9DF] flex flex-wrap items-center justify-between gap-2">
                      {!isConverted ? (
                        <>
                          <div className="flex items-center gap-2">
                            {isEditable && hasPendingEdits && (
                              <button
                                type="button"
                                onClick={() => handleSaveDraftPoEdits(dpo)}
                                className="rounded-xl border border-[#1E1B18] bg-white px-3 py-1.5 text-xs font-bold text-[#1E1B18] cursor-pointer"
                              >
                                Save Draft
                              </button>
                            )}
                            {isEditable && (
                              <button
                                type="button"
                                data-testid={`dpo-submit-${dpo.dpoNumber}`}
                                onClick={() => {
                                  if (hasPendingEdits) handleSaveDraftPoEdits(dpo);
                                  onSubmitDraftPoForApproval && onSubmitDraftPoForApproval(dpo.id);
                                }}
                                className="inline-flex items-center gap-1 rounded-xl border border-[#D8CFC2] bg-white hover:bg-[#FEF9C3] px-3 py-1.5 text-xs font-bold text-[#1E1B18] cursor-pointer"
                              >
                                <Send className="h-3.5 w-3.5 text-[#B45309]" />
                                Submit for Approval
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteDraftPo && onDeleteDraftPo(dpo.id)}
                              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Discard
                            </button>
                          </div>

                          <button
                            type="button"
                            data-testid={`dpo-convert-${dpo.dpoNumber}`}
                            onClick={() => {
                              if (hasPendingEdits) handleSaveDraftPoEdits(dpo);
                              onConvertDraftPoToOfficial && onConvertDraftPoToOfficial(dpo.id);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] hover:bg-[#332E29] px-3.5 py-1.5 text-xs font-bold text-[#FDE047] cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve &amp; Convert to PO
                          </button>
                        </>
                      ) : (
                        <div className="w-full flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#15803D]">
                            <PackageCheck className="h-4 w-4" />
                            Converted to Official {dpo.convertedPoNumber} (Ready for GRN)
                          </span>
                          {onNavigateToPurchaseOrders && (
                            <button
                              type="button"
                              onClick={onNavigateToPurchaseOrders}
                              className="font-bold text-[#B45309] hover:underline cursor-pointer"
                            >
                              View in PO Ledger →
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Procurement Exceptions Panel */}
          {mrpResult.procurementExceptions.length > 0 && (
            <section className="rounded-2xl bg-white border border-red-200 overflow-hidden">
              <div className="px-5 py-3.5 bg-red-50 border-b border-red-200 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#B91C1C]" />
                <h3 className="font-display text-sm font-bold text-[#B91C1C]">
                  Procurement Exceptions — Manual Purchasing Review ({mrpResult.procurementExceptions.length})
                </h3>
              </div>
              <div className="divide-y divide-red-100">
                {mrpResult.procurementExceptions.map((exc) => (
                  <div key={exc.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-[#1E1B18]">
                        {exc.materialName} <span className="font-mono text-[#7A6F5D]">({exc.sku})</span>
                      </p>
                      <p className="text-[#B91C1C]">{exc.reason}</p>
                    </div>
                    <span className="font-mono font-bold text-[#B91C1C]">
                      Shortage: {exc.purchaseRequirement} {exc.unit} · Req {exc.requirementDate}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PORTALED MATERIAL-WISE DRILL-DOWN MODAL (FULL-VIEWPORT CENTERED)      */}
      {/* ===================================================================== */}
      {drilldownMaterial &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-testid="fgmrp-drilldown-modal"
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1E1B18]/45 backdrop-blur-[2px] p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrilldownMaterialId(null);
            }}
          >
            <div className="w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden rounded-2xl bg-[#F7F4EF] border border-[#E7E0D5] shadow-2xl">
              <div className="px-6 py-4 bg-white border-b border-[#E7E0D5] flex items-start justify-between gap-4 shrink-0">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#B45309]">
                    Material-Wise BOM &amp; Supply Drill-Down · {drilldownMaterial.sku}
                  </span>
                  <h2 className="font-display text-lg font-bold text-[#1E1B18]">
                    {drilldownMaterial.materialName}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close drill-down modal"
                  onClick={() => setDrilldownMaterialId(null)}
                  className="p-1.5 rounded-lg text-[#6B6359] hover:text-[#1E1B18] hover:bg-[#F3EEE6] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                {/* Which FG Dishes Contributed to Gross Requirement */}
                <div className="rounded-xl bg-white border border-[#E7E0D5] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#FAF8F4] border-b border-[#EFE9DF] flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#574E42]">
                      FG Dish Contributions (BOM Explosion)
                    </h3>
                    <span className="font-mono text-xs font-extrabold text-[#1E1B18]">
                      Total: {drilldownMaterial.grossRequired} {drilldownMaterial.unit}
                    </span>
                  </div>
                  <div className="divide-y divide-[#F3EEE6]">
                    {drilldownMaterial.contributions.map((c, idx) => (
                      <div key={`${c.menuItemId}-${idx}`} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-[#1E1B18]">
                            {c.dishName}
                            {c.viaSubAssemblyName && (
                              <span className="ml-1.5 rounded bg-[#FAF8F4] text-[#1E1B18] px-1.5 py-0.5 text-[10px] font-semibold">
                                via SFG: {c.viaSubAssemblyName}
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-[#6B6359] font-mono">
                            {c.netFgProduction} net dishes × {c.qtyPerUnit} {c.unit} ({c.bomVersion})
                            {c.scrapPct > 0 ? ` + ${c.scrapPct}% scrap` : ""}
                          </p>
                        </div>
                        <span className="font-mono font-extrabold text-[#1E1B18] shrink-0">
                          {c.totalMaterialQty} {c.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Net Shortage Formula Audit */}
                <div className="rounded-xl bg-white border border-[#E7E0D5] p-4 space-y-2.5 text-xs">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#574E42]">
                    Inventory &amp; Supply Audit ({mrpResult.warehouseScope})
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-mono">
                    <div className="rounded-lg bg-[#FAF8F4] p-2.5 border border-[#EFE9DF]">
                      <span className="text-[10px] text-[#7A6F5D] block font-sans">Gross Required</span>
                      <strong>
                        +{drilldownMaterial.grossRequired} {drilldownMaterial.unit}
                      </strong>
                    </div>
                    <div className="rounded-lg bg-[#FAF8F4] p-2.5 border border-[#EFE9DF]">
                      <span className="text-[10px] text-[#7A6F5D] block font-sans">Safety Stock</span>
                      <strong>
                        +{drilldownMaterial.safetyStock} {drilldownMaterial.unit}
                      </strong>
                    </div>
                    <div className="rounded-lg bg-[#FAF8F4] p-2.5 border border-[#EFE9DF]">
                      <span className="text-[10px] text-[#7A6F5D] block font-sans">Usable Available</span>
                      <strong className="text-[#15803D]">
                        -{drilldownMaterial.availableStock} {drilldownMaterial.unit}
                      </strong>
                    </div>
                    <div className="rounded-lg bg-[#FAF8F4] p-2.5 border border-[#EFE9DF]">
                      <span className="text-[10px] text-[#7A6F5D] block font-sans">On-Time Open POs</span>
                      <strong className="text-[#1E1B18]">
                        -{drilldownMaterial.eligibleOpenPoQty} {drilldownMaterial.unit}
                      </strong>
                    </div>
                    <div className="rounded-lg bg-[#FAF8F4] p-2.5 border border-[#EFE9DF]">
                      <span className="text-[10px] text-[#7A6F5D] block font-sans">Open PRs + Active DPO</span>
                      <strong className="text-[#1E1B18]">
                        -{drilldownMaterial.openPrQty + drilldownMaterial.existingDraftPoQty} {drilldownMaterial.unit}
                      </strong>
                    </div>
                    <div className="rounded-lg bg-[#FEF9C3]/70 p-2.5 border border-[#F59E0B]/40">
                      <span className="text-[10px] text-[#B45309] block font-sans font-bold">Purchase Requirement</span>
                      <strong className="text-[#B91C1C]">
                        {drilldownMaterial.purchaseRequirement} {drilldownMaterial.unit}
                      </strong>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#6B6359]">
                    Supplier: <strong className="text-[#1E1B18]">{drilldownMaterial.supplierName}</strong> · MOQ:{" "}
                    <strong className="font-mono">{drilldownMaterial.moq} {drilldownMaterial.unit}</strong> · Expected arrival:{" "}
                    <strong className="font-mono">{drilldownMaterial.expectedArrivalDate}</strong> vs Req Date{" "}
                    <strong className="font-mono">{drilldownMaterial.requirementDate}</strong>
                  </p>
                </div>
              </div>

              <div className="px-6 py-3.5 bg-white border-t border-[#E7E0D5] flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setDrilldownMaterialId(null)}
                  className="rounded-xl bg-[#1E1B18] px-4 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
                >
                  Close Audit
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <PurchaseOrderModal
        isOpen={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        inventory={inventory}
        suppliers={suppliers}
        erp={erp}
        prefillItems={mrpBuckets.itemsShort}
        onCreateDirectPo={onCreateDirectPo}
      />
    </div>
  );
}

export { FgMrpWorkspace };
