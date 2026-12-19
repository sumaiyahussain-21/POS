import { useMemo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileText,
  History,
  Layers,
  Package,
  Play,
  Plus,
  Scale,
  Send,
  ShieldAlert,
  Trash2,
  X
} from "lucide-react";
import { calculateReorderPoint } from "../../utils/erpLogic";
import { computeStockTakeVariances, convertQuantityByUom } from "../../utils/erpExtensions";
import { getBatchLifecycleStatus, getPriorityBatchIdsByMode } from "../../utils/erpAdvancedLogic";
import { formatPKR, formatRelativeTime, formatStockQuantity } from "../../utils/storeLogic";
import { SearchableSelect } from "../ui/SearchableSelect";

const WASTAGE_REASONS = [
  "Spoilage / Expired",
  "Burned / Kitchen Error",
  "Spillage / Dropped",
  "Trim / Prep Loss",
  "Cold Chain Failure"
];

function InventoryExtendedModule({
  screen, // 'rop-uom' | 'batch-expiry' | 'wastage-log' | 'stock-take'
  inventory,
  suppliers,
  wastageLogs,
  erp,
  adminUser,
  onUpdateRopRule,
  onAddUomRule,
  onDeleteUomRule,
  onAddBatch,
  onToggleBatchQuarantine,
  onConsumeInventoryBatch,
  onUpdateBatchRotationConfig,
  onLogWastage,
  onPostStockTake
}) {
  // ---- Screen 17: ROP & UoM Rules State ----
  const [uomInvId, setUomInvId] = useState(inventory[0]?.id || "");
  const [purchaseUnit, setPurchaseUnit] = useState("Carton");
  const [storageUnit, setStorageUnit] = useState("kg");
  const [recipeUnit, setRecipeUnit] = useState("g");
  const [pToS, setPToS] = useState("10");
  const [sToR, setSToR] = useState("1000");
  const [convQty, setConvQty] = useState("2");
  const [convFrom, setConvFrom] = useState("purchase");
  const [convTo, setConvTo] = useState("recipe");
  const [convRuleId, setConvRuleId] = useState(erp?.uomRules?.[0]?.id || "");

  // Material Reorder Configuration Modal State
  const [ropModalOpen, setRopModalOpen] = useState(false);
  const [ropModalItemId, setRopModalItemId] = useState("");
  const [ropModalLeadDays, setRopModalLeadDays] = useState("2");
  const [ropModalSafetyBuffer, setRopModalSafetyBuffer] = useState("1.25");
  const [ropModalAvgDaily, setRopModalAvgDaily] = useState("5");
  const [ropModalValue, setRopModalValue] = useState("");
  const [ropModalCustomOverride, setRopModalCustomOverride] = useState(false);
  const [ropModalProcurementType, setRopModalProcurementType] = useState("Draft PO");
  const [ropModalSupplierId, setRopModalSupplierId] = useState("");
  const [ropModalError, setRopModalError] = useState("");

  // ---- Screen 18: Batch & Expiry State (FEFO / FIFO) ----
  const [batchInvId, setBatchInvId] = useState(inventory[0]?.id || "");
  const [batchQty, setBatchQty] = useState("20");
  const [batchLoc, setBatchLoc] = useState("Cold Storage");
  const [batchExpiry, setBatchExpiry] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [batchStatusFilter, setBatchStatusFilter] = useState("All");
  const [batchSubTab, setBatchSubTab] = useState("register"); // 'register' | 'history' | 'notifications'
  const [consumeInvId, setConsumeInvId] = useState(() => {
    const cheese = inventory.find((i) => i.id === "inv-cheese");
    return cheese?.id || inventory[0]?.id || "";
  });
  const [consumeQty, setConsumeQty] = useState("80");
  const [overrideEnabled, setOverrideEnabled] = useState(false);
  const [overrideBatchId, setOverrideBatchId] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [allowExpiredException, setAllowExpiredException] = useState(false);
  const [consumeBusy, setConsumeBusy] = useState(false);
  const [consumeFeedback, setConsumeFeedback] = useState(null);
  const [inspectBatch, setInspectBatch] = useState(null);

  // ---- Screen 19: Wastage & Scrap Log State ----
  const [wasteInvId, setWasteInvId] = useState(inventory[0]?.id || "");
  const [wasteQty, setWasteQty] = useState("1");
  const [wasteReason, setWasteReason] = useState(WASTAGE_REASONS[0]);

  // ---- Screen 20: Physical Stock-Take State ----
  const [stLocation, setStLocation] = useState("All Locations");
  const [countsByItem, setCountsByItem] = useState({});
  const [confirmStockTake, setConfirmStockTake] = useState(false);

  const invById = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);

  useEffect(() => {
    if (!ropModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setRopModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ropModalOpen]);

  const resolveMaterialProcurementType = (item, meta) => {
    if (
      meta?.procurementType === "Automatic Purchase Order to Supplier" ||
      meta?.procurementType === "Draft PO"
    ) {
      return meta.procurementType;
    }
    const perMatMode = erp?.autoPoConfig?.perMaterialModes?.[item.id];
    if (perMatMode === "full_auto_dispatch" || perMatMode === "full-auto") {
      return "Automatic Purchase Order to Supplier";
    }
    if (perMatMode === "draft_approval") {
      return "Draft PO";
    }
    if (
      item.procurementType === "Automatic Purchase Order to Supplier" ||
      item.procurementType === "Automatic Purchase order to Supplier"
    ) {
      return "Automatic Purchase Order to Supplier";
    }
    return "Draft PO";
  };

  const openRopConfigModal = (targetItem) => {
    const item = targetItem || inventory[0];
    if (!item) return;
    const meta = erp?.planningMeta?.[item.id] || {
      avgDailyConsumption: 5,
      planningLeadTimeDays: item.leadDays || 2,
      safetyBufferValue: 1.25
    };
    const leadDays = meta.planningLeadTimeDays ?? item.leadDays ?? 2;
    const safetyBuf = meta.safetyBufferValue ?? 1.25;
    const avgDaily = meta.avgDailyConsumption ?? 5;
    const autoCalcRop = calculateReorderPoint(avgDaily, leadDays, safetyBuf);
    const hasOverride =
      meta.reorderPointOverride !== undefined &&
      meta.reorderPointOverride !== null &&
      Number(meta.reorderPointOverride) > 0;
    const effectiveRop = hasOverride ? Number(meta.reorderPointOverride) : autoCalcRop;
    const procType = resolveMaterialProcurementType(item, meta);
    const defaultSupId =
      meta.autoPoSupplierId ||
      item.supplierId ||
      suppliers?.[0]?.id ||
      "";

    setRopModalItemId(item.id);
    setRopModalLeadDays(String(leadDays));
    setRopModalSafetyBuffer(String(safetyBuf));
    setRopModalAvgDaily(String(avgDaily));
    setRopModalValue(String(effectiveRop));
    setRopModalCustomOverride(hasOverride);
    setRopModalProcurementType(procType);
    setRopModalSupplierId(defaultSupId);
    setRopModalError("");
    setRopModalOpen(true);
  };

  const handleRopModalMaterialSwitch = (nextId) => {
    const nextItem = invById.get(nextId);
    if (nextItem) openRopConfigModal(nextItem);
  };

  const handleSaveRopModal = (e) => {
    e.preventDefault();
    if (!ropModalItemId) return;
    const parsedLead = Math.max(1, Number(ropModalLeadDays) || 1);
    const parsedSafety = Math.max(0.1, Number(ropModalSafetyBuffer) || 1.25);
    const parsedAvgDaily = Math.max(0.5, Number(ropModalAvgDaily) || 5);
    const parsedRop = Number(ropModalValue);

    if (!Number.isFinite(parsedRop) || parsedRop <= 0) {
      setRopModalError("Please enter a valid Re-order Point greater than 0.");
      return;
    }

    if (
      ropModalProcurementType === "Automatic Purchase Order to Supplier" &&
      !ropModalSupplierId
    ) {
      setRopModalError("Please select a Supplier Name for Automatic Purchase Order dispatch.");
      return;
    }

    const autoCalc = calculateReorderPoint(parsedAvgDaily, parsedLead, parsedSafety);
    const selectedSup = suppliers.find((s) => s.id === ropModalSupplierId);

    onUpdateRopRule(ropModalItemId, {
      planningLeadTimeDays: parsedLead,
      safetyBufferValue: parsedSafety,
      avgDailyConsumption: parsedAvgDaily,
      reorderPointOverride:
        ropModalCustomOverride && Math.abs(parsedRop - autoCalc) > 0.001
          ? parsedRop
          : null,
      procurementType: ropModalProcurementType,
      autoPoSupplierId:
        ropModalProcurementType === "Automatic Purchase Order to Supplier"
          ? ropModalSupplierId
          : "",
      autoPoSupplierName:
        ropModalProcurementType === "Automatic Purchase Order to Supplier"
          ? selectedSup?.name || ""
          : "",
      showSavedToast: true
    });

    setRopModalOpen(false);
  };

  // ==================== SCREEN 17: ROP & UoM RULES ====================
  if (screen === "rop-uom") {
    const uomRules = erp?.uomRules || [];
    const activeConvRule = uomRules.find((r) => r.id === convRuleId) || uomRules[0];
    const convertedVal = activeConvRule
      ? convertQuantityByUom(Number(convQty) || 0, convFrom, convTo, activeConvRule)
      : 0;
    const modalItem = invById.get(ropModalItemId);
    const modalAutoCalcRop = calculateReorderPoint(
      Math.max(0.5, Number(ropModalAvgDaily) || 5),
      Math.max(1, Number(ropModalLeadDays) || 1),
      Math.max(0.1, Number(ropModalSafetyBuffer) || 1.25)
    );

    return (
      <div className="space-y-6 animate-tab-enter">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
              Reorder Point (ROP) &amp; UoM Conversion Rules
            </h1>
            <p className="text-sm text-[#574E42] mt-1">
              Formula:{" "}
              <code
                data-testid="exact-rop-formula"
                className="rounded bg-[#FAF6EC] border border-[#E7E0D5] px-2 py-0.5 font-mono text-xs font-semibold text-[#1E1B18]"
              >
                ROP = Safety Buffer × Lead Days × Average Daily Usage
              </code>
            </p>
          </div>
          <button
            type="button"
            data-testid="open-rop-config-modal-btn"
            onClick={() => openRopConfigModal(inventory[0])}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] border border-[#EAB308]/60 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#1E1B18] shadow-xs hover:bg-[#FDE047] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Calculator className="h-4 w-4 text-[#1E1B18]" />
            Configure Material Reorder
          </button>
        </div>

        {/* Editable ROP Rules Table */}
        <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF8F4] flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[#B45309]" />
              Material Reorder Point (ROP) &amp; Procurement Rules
            </h2>
            <span className="text-xs text-[#786F63]">
              Click Configure on any material to set ROP, Lead Days &amp; Automatic vs Draft PO
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-semibold">
                <tr>
                  <th className="px-4 py-3">Material</th>
                  <th className="px-4 py-3 text-right">Current Stock</th>
                  <th className="px-4 py-3 text-center">Lead Days</th>
                  <th className="px-4 py-3 text-right">Re-order Point</th>
                  <th className="px-4 py-3">Procurement Type &amp; Supplier</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Rule</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {inventory.map((item) => {
                  const meta = erp?.planningMeta?.[item.id] || {
                    avgDailyConsumption: 5,
                    planningLeadTimeDays: item.leadDays || 2,
                    safetyBufferValue: 1.25
                  };
                  const safetyBuffer = meta.safetyBufferValue ?? 1.25;
                  const computedRop = calculateReorderPoint(
                    meta.avgDailyConsumption,
                    meta.planningLeadTimeDays,
                    safetyBuffer
                  );
                  const hasOverride =
                    meta.reorderPointOverride !== undefined &&
                    meta.reorderPointOverride !== null &&
                    Number(meta.reorderPointOverride) > 0;
                  const rop = hasOverride ? Number(meta.reorderPointOverride) : computedRop;
                  const triggered = item.currentStock <= rop;
                  const procType = resolveMaterialProcurementType(item, meta);
                  const isAutoPo = procType === "Automatic Purchase Order to Supplier";
                  const assignedSup =
                    suppliers.find((s) => s.id === (meta.autoPoSupplierId || item.supplierId))?.name ||
                    meta.autoPoSupplierName ||
                    item.supplierName ||
                    "Unassigned";

                  return (
                    <tr key={item.id} className="hover:bg-[#FAF8F4]">
                      <td className="px-4 py-3 font-semibold text-[#1E1B18]">
                        {item.name}
                        <span className="ml-1.5 font-mono text-[11px] font-normal text-[#786F63]">
                          ({item.unit})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#1E1B18]">
                        {formatStockQuantity(item.currentStock, item.unit)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="number"
                          min={1}
                          aria-label={`Lead days for ${item.name}`}
                          value={meta.planningLeadTimeDays ?? item.leadDays ?? 2}
                          onChange={(e) =>
                            onUpdateRopRule(item.id, {
                              planningLeadTimeDays: Math.max(1, Number(e.target.value) || 1)
                            })
                          }
                          className="w-16 rounded-lg border border-[#D8CFC2] bg-white px-2 py-1 text-center font-mono tabular-nums font-semibold text-[#1E1B18]"
                        />
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <span className="font-bold text-[#1E1B18]">
                          {rop} {item.unit}
                        </span>
                        <span className="block text-[10px] text-[#786F63]">
                          {hasOverride ? "Manual ROP" : "Auto-calculated"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1E1B18]">
                          {isAutoPo ? "Automatic PO to Supplier" : "Draft PO"}
                        </p>
                        <p className="text-[11px] text-[#786F63] mt-0.5">
                          {isAutoPo ? `Supplier: ${assignedSup}` : "Queued for Admin Approval"}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center font-semibold text-xs ${
                            triggered ? "text-[#B91C1C]" : "text-[#15803D]"
                          }`}
                        >
                          {triggered ? "Reorder Triggered" : "Healthy"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          data-testid={`configure-rop-btn-${item.id}`}
                          onClick={() => openRopConfigModal(item)}
                          className="rounded-lg border border-[#D8CFC2] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1B18] hover:bg-[#FAF6EC] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Configure
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Material Reorder Configuration Modal */}
        {ropModalOpen && (() => {
          const effectiveModalRop = Number(ropModalValue) > 0 ? Number(ropModalValue) : modalAutoCalcRop;
          const modalTriggered = modalItem ? modalItem.currentStock <= effectiveModalRop : false;
          return createPortal(
            <div
              data-testid="rop-config-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="rop-config-modal-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setRopModalOpen(false);
              }}
              className="fixed inset-0 z-[120] flex items-center justify-center bg-[#1E1B18]/50 backdrop-blur-[3px] p-4"
            >
              <div className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-[#E7E0D5] shadow-2xl overflow-hidden animate-modal-in">
                {/* Modal Header */}
                <div className="shrink-0 px-6 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FEF9C3] border border-[#FDE047] text-[#B45309]">
                      <Calculator className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <h2
                        id="rop-config-modal-title"
                        className="font-display text-lg font-bold text-[#1E1B18] leading-tight"
                      >
                        Material Reorder Configuration
                      </h2>
                      <p className="text-xs text-[#6B6359] mt-0.5 truncate">
                        Set Re-order Point, Lead Days &amp; Automatic or Draft PO workflow.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRopModalOpen(false)}
                    aria-label="Close modal"
                    className="rounded-xl p-2 text-[#6B6359] hover:bg-[#EFE9DF] hover:text-[#1E1B18] transition-colors cursor-pointer shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveRopModal} className="flex flex-col flex-1 min-h-0 text-xs">
                  {/* Scrollable Body */}
                  <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3.5">
                    {/* Material Selector + Live Status Strip */}
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 font-bold text-[#1E1B18]">
                        <Package className="h-3.5 w-3.5 text-[#B45309]" />
                        Raw Material
                      </label>
                      <SearchableSelect
                        data-testid="rop-modal-material-select"
                        value={ropModalItemId}
                        onChange={(e) => handleRopModalMaterialSwitch(e.target.value)}
                        placeholder="Search material..."
                        className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2 text-sm font-semibold text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none"
                      >
                        {inventory.map((inv) => (
                          <option key={inv.id} value={inv.id}>
                            {inv.name} ({formatStockQuantity(inv.currentStock, inv.unit)} in stock)
                          </option>
                        ))}
                      </SearchableSelect>

                      {modalItem && (
                        <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-[#EFE9DF] bg-[#FAF8F4] px-3.5 py-2">
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#786F63]">
                              Current Stock
                            </p>
                            <p className="font-mono text-sm font-bold text-[#1E1B18] tabular-nums mt-0.5">
                              {formatStockQuantity(modalItem.currentStock, modalItem.unit)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#786F63]">
                              Effective ROP
                            </p>
                            <p className="font-mono text-sm font-bold text-[#B45309] tabular-nums mt-0.5">
                              {effectiveModalRop} {modalItem.unit}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#786F63]">
                              Status
                            </p>
                            <p
                              className={`text-xs font-bold mt-1 ${
                                modalTriggered ? "text-[#B91C1C]" : "text-[#15803D]"
                              }`}
                            >
                              {modalTriggered ? "Reorder Triggered" : "Healthy"}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Reorder Parameters Group */}
                    <div className="rounded-2xl border border-[#EFE9DF] bg-[#FAF8F4]/70 p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#1E1B18]">
                          Re-order Point &amp; Formula Settings
                        </span>
                        <span className="font-mono text-[10.5px] font-semibold text-[#6B6359] bg-white border border-[#E7E0D5] rounded-lg px-2 py-0.5 tabular-nums">
                          Auto = {ropModalSafetyBuffer || 1.25} × {ropModalLeadDays || 1}d × {ropModalAvgDaily || 5} = {modalAutoCalcRop} {modalItem?.unit || ""}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label
                              htmlFor="rop-modal-reorder-point"
                              className="font-semibold text-[#1E1B18]"
                            >
                              Re-order Point ({modalItem?.unit || "units"})
                            </label>
                            {ropModalCustomOverride ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setRopModalCustomOverride(false);
                                  setRopModalValue(String(modalAutoCalcRop));
                                }}
                                className="text-[10.5px] font-bold text-[#B45309] hover:underline cursor-pointer"
                              >
                                Reset to Auto
                              </button>
                            ) : (
                              <span className="text-[10.5px] font-semibold text-[#15803D]">
                                Auto
                              </span>
                            )}
                          </div>
                          <input
                            id="rop-modal-reorder-point"
                            data-testid="rop-modal-reorder-point"
                            type="number"
                            min={0.1}
                            step="any"
                            value={ropModalValue}
                            onChange={(e) => {
                              setRopModalValue(e.target.value);
                              setRopModalCustomOverride(true);
                              setRopModalError("");
                            }}
                            className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2 font-mono tabular-nums text-sm font-bold text-[#1E1B18] focus:border-[#F59E0B] focus:ring-2 focus:ring-[#FDE047]/40 focus:outline-none"
                          />
                          <p className="text-[10.5px] text-[#786F63] mt-1">
                            {ropModalCustomOverride ? "Manual override active" : "Synced with formula"}
                          </p>
                        </div>

                        <div>
                          <label
                            htmlFor="rop-modal-lead-days"
                            className="block font-semibold text-[#1E1B18] mb-1"
                          >
                            Lead Days
                          </label>
                          <input
                            id="rop-modal-lead-days"
                            data-testid="rop-modal-lead-days"
                            type="number"
                            min={1}
                            step={1}
                            value={ropModalLeadDays}
                            onChange={(e) => {
                              const nextLead = e.target.value;
                              setRopModalLeadDays(nextLead);
                              if (!ropModalCustomOverride) {
                                const recalc = calculateReorderPoint(
                                  Math.max(0.5, Number(ropModalAvgDaily) || 5),
                                  Math.max(1, Number(nextLead) || 1),
                                  Math.max(0.1, Number(ropModalSafetyBuffer) || 1.25)
                                );
                                setRopModalValue(String(recalc));
                              }
                            }}
                            className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2 font-mono tabular-nums text-sm font-bold text-[#1E1B18] focus:border-[#F59E0B] focus:ring-2 focus:ring-[#FDE047]/40 focus:outline-none"
                          />
                          <p className="text-[10.5px] text-[#786F63] mt-1">
                            Supplier delivery transit days
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-[#EAE2D6]">
                        <div>
                          <label
                            htmlFor="rop-modal-safety"
                            className="block font-semibold text-[#574E42] mb-1"
                          >
                            Safety Buffer Multiplier
                          </label>
                          <input
                            id="rop-modal-safety"
                            type="number"
                            min={0.1}
                            step={0.1}
                            value={ropModalSafetyBuffer}
                            onChange={(e) => {
                              const nextBuf = e.target.value;
                              setRopModalSafetyBuffer(nextBuf);
                              if (!ropModalCustomOverride) {
                                const recalc = calculateReorderPoint(
                                  Math.max(0.5, Number(ropModalAvgDaily) || 5),
                                  Math.max(1, Number(ropModalLeadDays) || 1),
                                  Math.max(0.1, Number(nextBuf) || 1.25)
                                );
                                setRopModalValue(String(recalc));
                              }
                            }}
                            className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-1.5 font-mono tabular-nums text-xs font-bold text-[#1E1B18] focus:border-[#F59E0B] focus:ring-2 focus:ring-[#FDE047]/40 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="rop-modal-avg-daily"
                            className="block font-semibold text-[#574E42] mb-1"
                          >
                            Avg Daily Usage ({modalItem?.unit || "units"})
                          </label>
                          <input
                            id="rop-modal-avg-daily"
                            type="number"
                            min={0.5}
                            step={0.5}
                            value={ropModalAvgDaily}
                            onChange={(e) => {
                              const nextAvg = e.target.value;
                              setRopModalAvgDaily(nextAvg);
                              if (!ropModalCustomOverride) {
                                const recalc = calculateReorderPoint(
                                  Math.max(0.5, Number(nextAvg) || 5),
                                  Math.max(1, Number(ropModalLeadDays) || 1),
                                  Math.max(0.1, Number(ropModalSafetyBuffer) || 1.25)
                                );
                                setRopModalValue(String(recalc));
                              }
                            }}
                            className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-1.5 font-mono tabular-nums text-xs font-bold text-[#1E1B18] focus:border-[#F59E0B] focus:ring-2 focus:ring-[#FDE047]/40 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Procurement Type Radio Selection */}
                    <div data-testid="rop-modal-procurement-type" className="space-y-1.5">
                      <span className="block font-bold text-[#1E1B18]">
                        Procurement Type
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                          {
                            value: "Automatic Purchase Order to Supplier",
                            testId: "procurement-type-auto",
                            title: "Automatic PO to Supplier",
                            desc: "Auto-dispatches PO directly to the selected supplier when stock hits ROP.",
                            Icon: Send
                          },
                          {
                            value: "Draft PO",
                            testId: "procurement-type-draft",
                            title: "Draft PO",
                            desc: "Creates a Draft PO for admin review and approval before sending.",
                            Icon: FileText
                          }
                        ].map((opt) => {
                          const selected = ropModalProcurementType === opt.value;
                          const Icon = opt.Icon;
                          return (
                            <label
                              key={opt.value}
                              data-testid={opt.testId}
                              className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-all ${
                                selected
                                  ? "border-[#F59E0B] bg-[#FEF9C3]/55 ring-1 ring-[#F59E0B]/40 shadow-xs"
                                  : "border-[#E7E0D5] bg-white hover:border-[#D8CFC2] hover:bg-[#FAF8F4]"
                              }`}
                            >
                              <input
                                type="radio"
                                name="procurementType"
                                value={opt.value}
                                checked={selected}
                                onChange={() => {
                                  setRopModalProcurementType(opt.value);
                                  setRopModalError("");
                                }}
                                className="mt-0.5 h-4 w-4 accent-[#B45309] shrink-0"
                              />
                              <div className="min-w-0">
                                <span className="flex items-center gap-1.5 font-bold text-[#1E1B18] leading-snug">
                                  <Icon
                                    className={`h-3.5 w-3.5 shrink-0 ${
                                      selected ? "text-[#B45309]" : "text-[#786F63]"
                                    }`}
                                  />
                                  {opt.title}
                                </span>
                                <span className="block text-[11px] text-[#6B6359] mt-0.5 leading-snug">
                                  {opt.desc}
                                </span>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Conditional Supplier Name Searchable Dropdown */}
                    {ropModalProcurementType === "Automatic Purchase Order to Supplier" ? (
                      <div
                        data-testid="rop-modal-supplier-wrapper"
                        className="rounded-xl border border-[#FDE047] bg-[#FFFBEB] p-3.5 space-y-1.5"
                      >
                        <label className="block font-bold text-[#1E1B18]">
                          Supplier Name <span className="text-[#B91C1C]">*</span>
                        </label>
                        <SearchableSelect
                          data-testid="rop-modal-supplier-select"
                          value={ropModalSupplierId}
                          onChange={(e) => {
                            setRopModalSupplierId(e.target.value);
                            setRopModalError("");
                          }}
                          placeholder="Search saved suppliers..."
                          className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2 text-sm font-medium text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none"
                        >
                          <option value="">Select a saved supplier...</option>
                          {suppliers.map((sup) => (
                            <option key={sup.id} value={sup.id}>
                              {sup.name} · {sup.category || "General"} ({sup.leadTime || "Standard"})
                            </option>
                          ))}
                        </SearchableSelect>
                        <p className="text-[11px] text-[#786F63]">
                          Showing all {suppliers.length} saved suppliers from your database.
                        </p>
                      </div>
                    ) : (
                      <div
                        data-testid="rop-modal-draft-notice"
                        className="flex items-start gap-2.5 rounded-xl border border-[#E7E0D5] bg-[#FAF8F4] px-4 py-3 text-xs text-[#574E42]"
                      >
                        <FileText className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" />
                        <p>
                          <span className="font-bold text-[#1E1B18]">Admin Draft Approval:</span>{" "}
                          Triggered replenishment requests will be saved as Draft POs for manual supplier selection and approval.
                        </p>
                      </div>
                    )}

                    {ropModalError && (
                      <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C]">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        {ropModalError}
                      </div>
                    )}
                  </div>

                  {/* Sticky Footer */}
                  <div className="shrink-0 flex items-center justify-end gap-2.5 px-6 py-3 border-t border-[#EFE9DF] bg-[#FAF8F4]">
                    <button
                      type="button"
                      onClick={() => setRopModalOpen(false)}
                      className="rounded-xl border border-[#D8CFC2] bg-white px-4 py-2 text-xs font-semibold text-[#574E42] hover:bg-[#EFE9DF]/60 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      data-testid="rop-modal-save-btn"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] border border-[#EAB308]/60 px-5 py-2 text-xs font-bold text-[#1E1B18] shadow-xs hover:bg-[#FDE047] transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Save Reorder Rule
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          );
        })()}

        {/* UoM Conversion Rules + Live Calculator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-8 rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC]">
              <h2 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-2">
                <Scale className="h-4 w-4 text-[#B45309]" />
                Purchase → Storage → Recipe Unit Conversions ({uomRules.length})
              </h2>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!uomInvId) return;
                onAddUomRule({
                  inventoryItemId: uomInvId,
                  purchaseUnit: purchaseUnit.trim() || "Carton",
                  storageUnit: storageUnit.trim() || "kg",
                  recipeUnit: recipeUnit.trim() || "g",
                  purchaseToStorageFactor: Math.max(0.01, Number(pToS) || 1),
                  storageToRecipeFactor: Math.max(0.01, Number(sToR) || 1)
                });
              }}
              className="p-4 border-b border-[#EFE9DF] bg-[#FAF8F4]/50 grid grid-cols-2 sm:grid-cols-6 gap-2 items-end text-xs"
            >
              <SearchableSelect
                value={uomInvId}
                onChange={(e) => setUomInvId(e.target.value)}
                className="col-span-2 rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
              >
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </SearchableSelect>
              <input
                type="text"
                value={purchaseUnit}
                onChange={(e) => setPurchaseUnit(e.target.value)}
                placeholder="Buy unit"
                className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
              />
              <input
                type="number"
                step="0.1"
                value={pToS}
                onChange={(e) => setPToS(e.target.value)}
                placeholder="Buy→Store"
                className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 font-mono"
              />
              <input
                type="number"
                step="0.1"
                value={sToR}
                onChange={(e) => setSToR(e.target.value)}
                placeholder="Store→Recipe"
                className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 font-mono"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#1E1B18] py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
              >
                + Save Rule
              </button>
            </form>

            <div className="divide-y divide-[#F3EEE6] text-xs">
              {uomRules.map((rule) => {
                const inv = invById.get(rule.inventoryItemId);
                return (
                  <div key={rule.id} className="px-4 py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#1E1B18]">{inv?.name || rule.inventoryItemId}</p>
                      <p className="font-mono text-[11px] text-[#574E42] mt-0.5">
                        1 {rule.purchaseUnit} = {rule.purchaseToStorageFactor} {rule.storageUnit} ={" "}
                        {Number((rule.purchaseToStorageFactor * rule.storageToRecipeFactor).toFixed(2))}{" "}
                        {rule.recipeUnit}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteUomRule(rule.id)}
                      className="text-[#8C8275] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Interactive UoM Converter */}
          <section className="lg:col-span-4 rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3 h-fit">
            <h3 className="font-display text-sm font-bold text-[#1E1B18]">Live UoM Converter</h3>
            <SearchableSelect
              value={activeConvRule?.id || ""}
              onChange={(e) => setConvRuleId(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-semibold"
            >
              {uomRules.map((r) => (
                <option key={r.id} value={r.id}>
                  {invById.get(r.inventoryItemId)?.name || r.inventoryItemId}
                </option>
              ))}
            </SearchableSelect>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <input
                type="number"
                value={convQty}
                onChange={(e) => setConvQty(e.target.value)}
                className="rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono font-bold"
              />
              <SearchableSelect
                value={convFrom}
                onChange={(e) => setConvFrom(e.target.value)}
                className="rounded-xl border border-[#D8CFC2] bg-white px-2 py-2"
              >
                <option value="purchase">{activeConvRule?.purchaseUnit || "Buy"}</option>
                <option value="storage">{activeConvRule?.storageUnit || "Store"}</option>
                <option value="recipe">{activeConvRule?.recipeUnit || "Recipe"}</option>
              </SearchableSelect>
              <SearchableSelect
                value={convTo}
                onChange={(e) => setConvTo(e.target.value)}
                className="rounded-xl border border-[#D8CFC2] bg-white px-2 py-2"
              >
                <option value="recipe">{activeConvRule?.recipeUnit || "Recipe"}</option>
                <option value="storage">{activeConvRule?.storageUnit || "Store"}</option>
                <option value="purchase">{activeConvRule?.purchaseUnit || "Buy"}</option>
              </SearchableSelect>
            </div>
            <div className="rounded-xl bg-[#FEF9C3]/75 border border-[#F59E0B]/40 p-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#B45309] flex items-center gap-1">
                Converted <ArrowRight className="h-3.5 w-3.5" />
              </span>
              <span className="font-mono text-base font-extrabold text-[#1E1B18]">
                {convertedVal}{" "}
                {convTo === "purchase"
                  ? activeConvRule?.purchaseUnit
                  : convTo === "storage"
                  ? activeConvRule?.storageUnit
                  : activeConvRule?.recipeUnit}
              </span>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ==================== SCREEN 18: BATCH & EXPIRY TRACKER (FEFO / FIFO) ====================
  if (screen === "batch-expiry") {
    const todayIso = new Date().toISOString();
    const rotationMode = erp?.batchRotationConfig?.mode || "FEFO";
    const allBatches = (erp?.batches || []).map((b) => ({
      ...b,
      computedStatus: getBatchLifecycleStatus(b, todayIso)
    }));
    const priorityBatchIds = getPriorityBatchIdsByMode(allBatches, rotationMode, todayIso);

    const sortedBatches = [...allBatches]
      .filter((b) => batchStatusFilter === "All" || b.computedStatus === batchStatusFilter)
      .sort((a, b) => {
        if (rotationMode === "FIFO") {
          const r = String(a.receivedDate || "").localeCompare(String(b.receivedDate || ""));
          if (r !== 0) return r;
        }
        return String(a.expiryDate || "").localeCompare(String(b.expiryDate || ""));
      });

    const selectedConsumeMaterial = invById.get(consumeInvId);
    const consumeMaterialBatches = allBatches.filter((b) => b.inventoryItemId === consumeInvId);
    const consumptionLogs = erp?.batchConsumptionLogs || [];
    const supplierNotifications = erp?.supplierNotifications || [];

    const handleConsumeSubmit = async (e) => {
      e.preventDefault();
      if (!onConsumeInventoryBatch) return;
      setConsumeBusy(true);
      setConsumeFeedback(null);
      try {
        const res = await onConsumeInventoryBatch({
          inventoryItemId: consumeInvId,
          quantity: Number(consumeQty),
          mode: rotationMode,
          overrideBatchId: overrideEnabled ? overrideBatchId : "",
          overrideReason: overrideEnabled ? overrideReason : "",
          allowExpiredException,
          transactionId: `tx-ui-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          actorName: adminUser?.name || "Admin",
          source: "Batch & Expiry Console"
        });
        if (res?.ok) {
          const notifText =
            res.newNotifications?.length > 0
              ? ` Automatic Supplier Notification triggered for ${res.newNotifications.map((n) => `${n.batchNumber} (${n.supplierName})`).join(", ")}.`
              : "";
          setConsumeFeedback({
            tone: "success",
            title: `Deducted ${res.totalDeducted} ${selectedConsumeMaterial?.unit || "units"} via ${overrideEnabled ? "Authorized Override" : rotationMode}`,
            detail: `Updated ${res.newLogs?.length || 1} batch(es).${notifText}`
          });
          setOverrideReason("");
        } else {
          setConsumeFeedback({
            tone: "error",
            title: "Stock Deduction Blocked",
            detail: res?.error || "Unable to consume stock."
          });
        }
      } finally {
        setConsumeBusy(false);
      }
    };

    const statusBadgeClass = (st) => {
      if (st === "Depleted") return "bg-slate-100 text-slate-700 border border-slate-300";
      if (st === "Expired" || st === "Quarantined") return "bg-red-50 text-[#B91C1C] border border-red-200";
      if (st === "Expiring Soon") return "bg-[#FEF9C3] text-[#B45309] border border-[#F59E0B]/40";
      return "bg-[#DCFCE7] text-[#15803D] border border-emerald-200";
    };

    return (
      <div className="space-y-5 animate-tab-enter" data-testid="batch-expiry-screen">
        {/* Header + FEFO / FIFO Rotation Switch */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
              Batch &amp; Expiry Management ({rotationMode})
            </h1>
            <p className="text-sm text-[#574E42] mt-1">
              Every delivery batch is tracked separately with strict expiry protection, automatic FEFO/FIFO deduction, and supplier depletion alerts.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl bg-white border border-[#E7E0D5] p-1 shrink-0">
            {["FEFO", "FIFO"].map((modeOption) => (
              <button
                key={modeOption}
                type="button"
                data-testid={`rotation-mode-${modeOption}`}
                onClick={() =>
                  onUpdateBatchRotationConfig?.({
                    ...(erp?.batchRotationConfig || {}),
                    mode: modeOption
                  })
                }
                className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                  rotationMode === modeOption
                    ? "bg-[#1E1B18] text-[#FDE047]"
                    : "text-[#574E42] hover:bg-[#FAF6EC]"
                }`}
              >
                {modeOption === "FEFO" ? "FEFO (Expiry First)" : "FIFO (Received First)"}
              </button>
            ))}
          </div>
        </div>

        {/* Sub-Tabs: Active Batches | Consumption History | Supplier Depletion Notifications */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "register", label: `Separate Batches (${allBatches.length})`, icon: Layers },
            { id: "history", label: `Consumption History (${consumptionLogs.length})`, icon: History },
            { id: "notifications", label: `Supplier Depletion Alerts (${supplierNotifications.length})`, icon: Bell }
          ].map((t) => {
            const Icon = t.icon;
            const active = batchSubTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`batch-subtab-${t.id}`}
                onClick={() => setBatchSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border cursor-pointer ${
                  active
                    ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                    : "bg-white text-[#4B4338] border-[#E7E0D5] hover:border-[#1E1B18]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Interactive FEFO/FIFO Consumption & Override Panel */}
        <section className="rounded-2xl bg-white border border-[#E7E0D5] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-2">
                <Play className="h-4 w-4 text-[#B45309]" />
                Consume / Deduct Stock ({rotationMode} Automated Deduction)
              </h2>
              <p className="text-[11px] text-[#6B6359]">
                Automatically depletes earliest valid batch first, updates master stock, marks depleted batches at 0, and triggers Supplier Notification.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#574E42] cursor-pointer">
              <input
                type="checkbox"
                checked={overrideEnabled}
                onChange={(e) => {
                  setOverrideEnabled(e.target.checked);
                  if (e.target.checked && consumeMaterialBatches[0]) {
                    setOverrideBatchId(consumeMaterialBatches[0].id);
                  }
                }}
                className="accent-[#1E1B18]"
              />
              Authorized Override
            </label>
          </div>

          <form onSubmit={handleConsumeSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-[#574E42] mb-1">Material / Product</label>
                <SearchableSelect
                  data-testid="consume-material-select"
                  value={consumeInvId}
                  onChange={(e) => {
                    setConsumeInvId(e.target.value);
                    setOverrideBatchId("");
                  }}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 font-semibold"
                >
                  {inventory.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} — Total: {i.currentStock} {i.unit}
                    </option>
                  ))}
                </SearchableSelect>
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">
                  Quantity ({selectedConsumeMaterial?.unit || "units"})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  data-testid="consume-qty-input"
                  value={consumeQty}
                  onChange={(e) => setConsumeQty(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-mono font-bold"
                />
              </div>
              <button
                type="submit"
                disabled={consumeBusy}
                data-testid="consume-submit-btn"
                className="rounded-xl bg-[#1E1B18] py-2.5 px-4 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer disabled:opacity-50"
              >
                {consumeBusy ? "Deducting..." : `Deduct via ${overrideEnabled ? "Override" : rotationMode}`}
              </button>
            </div>

            {overrideEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-[#FEF9C3]/55 border border-[#F59E0B]/40 p-3 text-xs">
                <div>
                  <label className="block font-bold text-[#B45309] mb-1">Target Batch Override</label>
                  <SearchableSelect
                    value={overrideBatchId}
                    onChange={(e) => setOverrideBatchId(e.target.value)}
                    className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5"
                  >
                    <option value="">-- Select Specific Batch --</option>
                    {consumeMaterialBatches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.batchNumber} ({b.remainingQuantity} {b.unit} · Exp {b.expiryDate} · {b.computedStatus})
                      </option>
                    ))}
                  </SearchableSelect>
                </div>
                <div>
                  <label className="block font-bold text-[#B45309] mb-1">
                    Override Reason <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Document reason for supervisor audit"
                    className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-[11px] font-bold text-[#B91C1C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowExpiredException}
                      onChange={(e) => setAllowExpiredException(e.target.checked)}
                      className="accent-red-600"
                    />
                    Authorized Expired Stock Exception
                  </label>
                </div>
              </div>
            )}
          </form>

          {consumeFeedback && (
            <div
              role="status"
              data-testid="batch-consume-feedback"
              className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start justify-between gap-2 ${
                consumeFeedback.tone === "error"
                  ? "bg-red-50 border-red-200 text-[#B91C1C]"
                  : "bg-[#DCFCE7] border-emerald-200 text-[#15803D]"
              }`}
            >
              <div>
                <p className="font-bold">{consumeFeedback.title}</p>
                <p className="mt-0.5 opacity-90">{consumeFeedback.detail}</p>
              </div>
              <button type="button" onClick={() => setConsumeFeedback(null)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>

        {batchSubTab === "register" && (
          <>
            {/* Add Separate Batch Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const item = invById.get(batchInvId);
                if (!item) return;
                onAddBatch({
                  inventoryItemId: item.id,
                  materialName: item.name,
                  supplierId: item.supplierId,
                  supplierName: item.supplierName,
                  quantity: Math.max(1, Number(batchQty) || 10),
                  initialQuantity: Math.max(1, Number(batchQty) || 10),
                  unit: item.unit,
                  storageLocation: batchLoc,
                  expiryDate: batchExpiry
                });
              }}
              className="rounded-2xl bg-white border border-[#E7E0D5] p-4 grid grid-cols-2 sm:grid-cols-5 gap-3 items-end text-xs"
            >
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Receive New Batch For</label>
                <SearchableSelect
                  value={batchInvId}
                  onChange={(e) => setBatchInvId(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-2"
                >
                  {inventory.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.unit})
                    </option>
                  ))}
                </SearchableSelect>
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Batch Qty</label>
                <input
                  type="number"
                  min={1}
                  value={batchQty}
                  onChange={(e) => setBatchQty(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Location</label>
                <SearchableSelect
                  value={batchLoc}
                  onChange={(e) => setBatchLoc(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
                >
                  <option value="Cold Storage">Cold Storage</option>
                  <option value="Dry Store">Dry Store</option>
                  <option value="Kitchen Line">Kitchen Line</option>
                </SearchableSelect>
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={batchExpiry}
                  onChange={(e) => setBatchExpiry(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F59E0B] py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Register Separate Batch
              </button>
            </form>

            {/* Status Filters */}
            <div className="flex flex-wrap gap-1.5">
              {["All", "Available", "Expiring Soon", "Expired", "Depleted", "Quarantined"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setBatchStatusFilter(st)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                    batchStatusFilter === st
                      ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                      : "bg-white text-[#574E42] border-[#E7E0D5]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* Separate Batches Register Table */}
            <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs" data-testid="batches-table">
                  <thead className="bg-[#FAF6EC] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                    <tr>
                      <th className="px-4 py-3">Batch # &amp; Priority</th>
                      <th className="px-4 py-3">Product / Material</th>
                      <th className="px-4 py-3">Supplier</th>
                      <th className="px-4 py-3 text-right">Available Qty</th>
                      <th className="px-4 py-3">Received Date</th>
                      <th className="px-4 py-3">Expiry Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EEE6]">
                    {sortedBatches.map((b) => {
                      const isNextPriority = priorityBatchIds.has(b.id);
                      return (
                        <tr
                          key={b.id}
                          data-testid={`batch-row-${b.batchNumber}`}
                          className={`hover:bg-[#FAF6EC]/50 ${isNextPriority ? "bg-[#FEF9C3]/25" : ""}`}
                        >
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-[#1E1B18] whitespace-nowrap">{b.batchNumber}</span>
                              {isNextPriority && (
                                <span className="rounded bg-[#1E1B18] px-1.5 py-0.5 text-[10px] font-bold text-[#FDE047] whitespace-nowrap">
                                  {rotationMode} Next
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-[#1E1B18]">{b.materialName}</p>
                            <p className="text-[10px] text-[#786F63]">{b.storageLocation}</p>
                          </td>
                          <td className="px-4 py-3 text-[#4B4338]">{b.supplierName || "Assigned Supplier"}</td>
                          <td
                            data-testid={`batch-qty-${b.batchNumber}`}
                            className="px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap"
                          >
                            {formatStockQuantity(b.remainingQuantity, b.unit)}
                          </td>
                          <td className="px-4 py-3 font-mono text-[#574E42] whitespace-nowrap">{b.receivedDate || "—"}</td>
                          <td className="px-4 py-3 font-mono font-semibold text-[#1E1B18] whitespace-nowrap">{b.expiryDate}</td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              data-testid={`batch-status-${b.batchNumber}`}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${statusBadgeClass(
                                b.computedStatus
                              )}`}
                            >
                              {b.computedStatus === "Expiring Soon" && <AlertTriangle className="h-3 w-3" />}
                              {(b.computedStatus === "Quarantined" || b.computedStatus === "Expired") && (
                                <ShieldAlert className="h-3 w-3" />
                              )}
                              {b.computedStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setInspectBatch(b)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#D8CFC2] bg-white px-2 py-1 text-[11px] font-semibold hover:border-[#1E1B18] cursor-pointer"
                              >
                                <Eye className="h-3 w-3" />
                                Details
                              </button>
                              {b.computedStatus !== "Depleted" && (
                                <button
                                  type="button"
                                  onClick={() => onToggleBatchQuarantine(b.id)}
                                  className="rounded-lg border border-[#D8CFC2] bg-white px-2 py-1 text-[11px] font-bold hover:border-[#1E1B18] cursor-pointer"
                                >
                                  {b.qualityStatus === "Quarantined" ? "Release" : "Quarantine"}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* Batch Consumption History Table */}
        {batchSubTab === "history" && (
          <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden" data-testid="batch-consumption-history">
            <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC]">
              <h3 className="font-display text-sm font-bold text-[#1E1B18]">
                Batch Consumption Audit Trail ({consumptionLogs.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                  <tr>
                    <th className="px-4 py-3">Date &amp; Time</th>
                    <th className="px-4 py-3">Material &amp; Batch #</th>
                    <th className="px-4 py-3 text-right">Deducted</th>
                    <th className="px-4 py-3 text-right">Remaining After</th>
                    <th className="px-4 py-3">Mode &amp; Reason</th>
                    <th className="px-4 py-3">Actor / Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6]">
                  {consumptionLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FAF6EC]/50">
                      <td className="px-4 py-3 font-mono text-[11px] text-[#574E42]">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#1E1B18]">{log.materialName}</p>
                        <p className="font-mono text-[11px] text-[#7A6F5D]">{log.batchNumber}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#B91C1C] tabular-nums">
                        -{log.quantityDeducted} {log.unit}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {log.remainingAfter} {log.unit}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-[#FEF9C3] px-1.5 py-0.5 text-[10px] font-bold text-[#B45309]">
                          {log.mode}
                        </span>
                        {log.overrideReason && (
                          <p className="text-[11px] text-[#574E42] mt-0.5">Reason: {log.overrideReason}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#574E42]">
                        {log.actorName} · <span className="text-[11px]">{log.source}</span>
                      </td>
                    </tr>
                  ))}
                  {consumptionLogs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#786F63]">
                        No batch deductions recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Automatic Supplier Depletion Notifications Table */}
        {batchSubTab === "notifications" && (
          <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden" data-testid="supplier-notifications-table">
            <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#1E1B18]">
                  Automatic Supplier Batch Depletion Notifications ({supplierNotifications.length})
                </h3>
                <p className="text-[11px] text-[#6B6359]">
                  Triggered automatically once per batch when available quantity hits 0 (Depleted).
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                  <tr>
                    <th className="px-4 py-3">Notified At</th>
                    <th className="px-4 py-3">Product &amp; Batch #</th>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3 text-right">Remaining Qty</th>
                    <th className="px-4 py-3">Depletion Status</th>
                    <th className="px-4 py-3">Delivery Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6]">
                  {supplierNotifications.map((n) => (
                    <tr key={n.id} className="hover:bg-[#FAF6EC]/50" data-testid={`supplier-notif-${n.batchNumber}`}>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#574E42]">
                        {new Date(n.notifiedAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#1E1B18]">{n.materialName}</p>
                        <p className="font-mono text-[11px] text-[#7A6F5D]">{n.batchNumber}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1E1B18]">{n.supplierName}</p>
                        <p className="font-mono text-[10px] text-[#7A6F5D]">{n.supplierPhone}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#B91C1C]">
                        {n.remainingQuantity}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-lg bg-slate-100 border border-slate-300 px-2 py-0.5 text-[11px] font-bold text-slate-800">
                          {n.depletionStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-block rounded-lg bg-[#FEF9C3] border border-[#F59E0B]/40 px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
                          {n.deliveryStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {supplierNotifications.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#786F63]">
                        No batches have been depleted yet. Deduct a batch down to 0 to trigger an automatic supplier notification.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Detailed Batch View Modal */}
        {inspectBatch && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setInspectBatch(null)} />
            <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-[#E7E0D5] p-5 shadow-2xl space-y-4">
              <div className="flex items-start justify-between border-b border-[#EFE9DF] pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#1E1B18]">
                    Batch Details · {inspectBatch.batchNumber}
                  </h3>
                  <p className="text-xs text-[#6B6359]">{inspectBatch.materialName}</p>
                </div>
                <button type="button" onClick={() => setInspectBatch(null)} className="cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs bg-[#FAF8F4] rounded-xl p-3.5 border border-[#EFE9DF]">
                <div>
                  <span className="text-[#7A6F5D] block text-[10px] font-bold uppercase">Supplier</span>
                  <strong className="text-[#1E1B18]">{inspectBatch.supplierName}</strong>
                </div>
                <div>
                  <span className="text-[#7A6F5D] block text-[10px] font-bold uppercase">Status</span>
                  <strong className="text-[#1E1B18]">{inspectBatch.computedStatus}</strong>
                </div>
                <div>
                  <span className="text-[#7A6F5D] block text-[10px] font-bold uppercase">Available / Initial</span>
                  <strong className="font-mono text-[#1E1B18]">
                    {inspectBatch.remainingQuantity} / {inspectBatch.initialQuantity || inspectBatch.remainingQuantity} {inspectBatch.unit}
                  </strong>
                </div>
                <div>
                  <span className="text-[#7A6F5D] block text-[10px] font-bold uppercase">Location</span>
                  <strong className="text-[#1E1B18]">{inspectBatch.storageLocation}</strong>
                </div>
                <div>
                  <span className="text-[#7A6F5D] block text-[10px] font-bold uppercase">Received Date</span>
                  <strong className="font-mono text-[#1E1B18]">{inspectBatch.receivedDate || "—"}</strong>
                </div>
                <div>
                  <span className="text-[#7A6F5D] block text-[10px] font-bold uppercase">Expiry Date</span>
                  <strong className="font-mono text-[#1E1B18]">{inspectBatch.expiryDate}</strong>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setInspectBatch(null)}
                  className="rounded-xl bg-[#1E1B18] px-4 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== SCREEN 19: WASTAGE & SCRAP LOG ====================
  if (screen === "wastage-log") {
    const totalWastageValue = wastageLogs.reduce((sum, w) => {
      const inv = invById.get(w.inventoryItemId);
      const rate = erp?.planningMeta?.[w.inventoryItemId]?.avgUnitCostPkr ?? inv?.unitCostEstimatePkr ?? 0;
      return sum + Math.round(w.quantityLost * rate);
    }, 0);

    return (
      <div className="space-y-5 animate-tab-enter">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
              Wastage &amp; Scrap Log
            </h1>
            <p className="text-sm text-[#574E42] mt-1">
              Log spoilage, kitchen burn, or prep trim with standardized reason codes. Automatically deducts stock and posts Wastage Expense to P&amp;L.
            </p>
          </div>
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-right">
            <p className="text-[11px] font-bold text-[#B91C1C]">Total Wastage Expense</p>
            <p className="font-mono text-lg font-extrabold text-[#B91C1C]">{formatPKR(totalWastageValue)}</p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = Number(wasteQty) || 0;
            if (!wasteInvId || q <= 0) return;
            onLogWastage(wasteInvId, q, wasteReason);
            setWasteQty("1");
          }}
          className="rounded-2xl bg-white border border-[#E7E0D5] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs"
        >
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Raw Material</label>
            <SearchableSelect
              value={wasteInvId}
              onChange={(e) => setWasteInvId(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2"
            >
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({formatStockQuantity(i.currentStock, i.unit)})
                </option>
              ))}
            </SearchableSelect>
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Quantity Lost</label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={wasteQty}
              onChange={(e) => setWasteQty(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] px-3 py-2 font-mono font-bold"
            />
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Standardized Reason Code</label>
            <SearchableSelect
              value={wasteReason}
              onChange={(e) => setWasteReason(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2"
            >
              {WASTAGE_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </SearchableSelect>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-600 cursor-pointer"
          >
            Log Wastage &amp; Deduct Stock
          </button>
        </form>

        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF6EC] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-3">Ingredient</th>
                  <th className="px-4 py-3">Reason Code</th>
                  <th className="px-4 py-3 text-right">Qty Lost</th>
                  <th className="px-4 py-3 text-right">Financial Loss</th>
                  <th className="px-4 py-3 text-right">Logged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {wastageLogs.map((w) => {
                  const inv = invById.get(w.inventoryItemId);
                  const rate = erp?.planningMeta?.[w.inventoryItemId]?.avgUnitCostPkr ?? inv?.unitCostEstimatePkr ?? 0;
                  return (
                    <tr key={w.id}>
                      <td className="px-4 py-3 font-bold text-[#1E1B18]">{w.inventoryItemName}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-lg bg-red-50 border border-red-200 px-2 py-0.5 font-semibold text-[#B91C1C]">
                          {w.reason}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#B91C1C]">
                        -{formatStockQuantity(w.quantityLost, w.unit)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold">
                        {formatPKR(Math.round(w.quantityLost * rate))}
                      </td>
                      <td className="px-4 py-3 text-right text-[#6B6359]">
                        {formatRelativeTime(w.loggedAt)}
                      </td>
                    </tr>
                  );
                })}
                {wastageLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#786F63]">
                      No wastage entries logged yet. Zero kitchen scrap recorded!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ==================== SCREEN 20: PHYSICAL STOCK-TAKE ====================
  const allVarianceLines = computeStockTakeVariances(
    inventory,
    erp?.planningMeta || {},
    countsByItem
  );
  const filteredLines =
    stLocation === "All Locations"
      ? allVarianceLines
      : allVarianceLines.filter((l) => l.location === stLocation);
  const varianceResult = {
    lines: filteredLines,
    changedCount: filteredLines.filter((l) => l.varianceQty !== 0).length,
    totalVarianceValuePkr: filteredLines.reduce((sum, l) => sum + l.varianceValuePkr, 0)
  };
  const stockTakes = erp?.stockTakes || [];

  return (
    <div className="space-y-5 animate-tab-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Physical Stock-Take &amp; Reconciliation
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Count actual shelf stock, review variance vs system book quantity, and post automatic inventory &amp; GL reconciliation.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <SearchableSelect
            value={stLocation}
            onChange={(e) => setStLocation(e.target.value)}
            className="rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-bold"
          >
            <option value="All Locations">All Locations</option>
            <option value="Dry Store">Dry Store</option>
            <option value="Cold Storage">Cold Storage</option>
            <option value="Kitchen Line">Kitchen Line</option>
          </SearchableSelect>
          <button
            type="button"
            disabled={varianceResult.changedCount === 0}
            onClick={() => setConfirmStockTake(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-4 py-2 text-xs font-bold text-[#FDE047] disabled:opacity-40 cursor-pointer"
          >
            <ClipboardCheck className="h-4 w-4" />
            Post Reconciliation ({varianceResult.changedCount} changes)
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF6EC] border-b border-[#E7E0D5] text-[#574E42] font-bold">
              <tr>
                <th className="px-4 py-3">SKU &amp; Material</th>
                <th className="px-4 py-3 text-right">System Qty</th>
                <th className="px-4 py-3 text-center">Physical Count</th>
                <th className="px-4 py-3 text-right">Variance Qty</th>
                <th className="px-4 py-3 text-right">Variance Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EEE6]">
              {varianceResult.lines.map((line) => (
                <tr key={line.inventoryItemId} className="hover:bg-[#FAF6EC]/50">
                  <td className="px-4 py-3 font-bold text-[#1E1B18]">{line.name}</td>
                  <td className="px-4 py-3 text-right font-mono">
                    {formatStockQuantity(line.systemQty, line.unit)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={countsByItem[line.inventoryItemId] ?? line.systemQty}
                      onChange={(e) =>
                        setCountsByItem((prev) => ({
                          ...prev,
                          [line.inventoryItemId]: Number(e.target.value)
                        }))
                      }
                      className="w-24 rounded-lg border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-1 text-center font-mono font-bold"
                    />
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-bold ${
                      line.varianceQty < 0
                        ? "text-[#B91C1C]"
                        : line.varianceQty > 0
                        ? "text-[#15803D]"
                        : "text-[#786F63]"
                    }`}
                  >
                    {line.varianceQty > 0 ? `+${line.varianceQty}` : line.varianceQty} {line.unit}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-bold ${
                      line.varianceValuePkr < 0
                        ? "text-[#B91C1C]"
                        : line.varianceValuePkr > 0
                        ? "text-[#15803D]"
                        : "text-[#786F63]"
                    }`}
                  >
                    {line.varianceValuePkr > 0 ? "+" : ""}
                    {formatPKR(line.varianceValuePkr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-[#EFE9DF] bg-[#FAF6EC] flex items-center justify-between text-xs font-bold">
          <span>Net Physical Stock Variance Value</span>
          <span
            className={`font-mono text-sm ${
              varianceResult.totalVarianceValuePkr < 0 ? "text-[#B91C1C]" : "text-[#15803D]"
            }`}
          >
            {varianceResult.totalVarianceValuePkr > 0 ? "+" : ""}
            {formatPKR(varianceResult.totalVarianceValuePkr)}
          </span>
        </div>
      </div>

      {/* Historical Stock-Takes */}
      <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
        <div className="px-5 py-3 border-b border-[#EFE9DF] bg-[#FAF6EC]">
          <h3 className="font-display text-xs font-bold text-[#1E1B18]">
            Completed Stock-Take Audits ({stockTakes.length})
          </h3>
        </div>
        <div className="divide-y divide-[#F3EEE6] text-xs">
          {stockTakes.map((st) => (
            <div key={st.id} className="px-5 py-3 flex items-center justify-between">
              <div>
                <span className="font-mono font-bold text-[#1E1B18] mr-2">{st.stockTakeNumber}</span>
                <span className="text-[#574E42]">
                  {st.location} · Counted by {st.countedBy} ({st.date})
                </span>
              </div>
              <span className="font-mono font-bold text-[#B45309]">
                Net Variance: {formatPKR(st.netVariancePkr)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {confirmStockTake && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setConfirmStockTake(false)} />
          <div className="relative z-10 max-w-md w-full rounded-2xl bg-white p-5 border border-[#E7E0D5] shadow-2xl space-y-4">
            <h3 className="font-display text-base font-bold text-[#1E1B18]">
              Confirm Physical Stock-Take Posting
            </h3>
            <p className="text-xs text-[#574E42]">
              This will adjust <strong>{varianceResult.changedCount}</strong> SKU(s) in {stLocation} and post a net inventory variance of{" "}
              <strong className="font-mono">{formatPKR(varianceResult.totalVarianceValuePkr)}</strong> to the General Ledger.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmStockTake(false)}
                className="rounded-xl border border-[#D8CFC2] px-4 py-2 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onPostStockTake(stLocation, varianceResult);
                  setCountsByItem({});
                  setConfirmStockTake(false);
                }}
                className="rounded-xl bg-[#1E1B18] px-4 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
              >
                Post Reconciliation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { InventoryExtendedModule };
