import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Layers,
  Plus,
  Scale,
  ShieldAlert,
  Trash2
} from "lucide-react";
import { calculateReorderPoint } from "../../utils/erpLogic";
import { computeStockTakeVariances, convertQuantityByUom } from "../../utils/erpExtensions";
import { formatPKR, formatRelativeTime, formatStockQuantity } from "../../utils/storeLogic";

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
  onUpdateRopRule,
  onAddUomRule,
  onDeleteUomRule,
  onAddBatch,
  onToggleBatchQuarantine,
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

  // ---- Screen 18: Batch & Expiry State ----
  const [batchInvId, setBatchInvId] = useState(inventory[0]?.id || "");
  const [batchQty, setBatchQty] = useState("20");
  const [batchLoc, setBatchLoc] = useState("Cold Storage");
  const [batchExpiry, setBatchExpiry] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [batchStatusFilter, setBatchStatusFilter] = useState("All");

  // ---- Screen 19: Wastage & Scrap Log State ----
  const [wasteInvId, setWasteInvId] = useState(inventory[0]?.id || "");
  const [wasteQty, setWasteQty] = useState("1");
  const [wasteReason, setWasteReason] = useState(WASTAGE_REASONS[0]);

  // ---- Screen 20: Physical Stock-Take State ----
  const [stLocation, setStLocation] = useState("All Locations");
  const [countsByItem, setCountsByItem] = useState({});
  const [confirmStockTake, setConfirmStockTake] = useState(false);

  const invById = useMemo(() => new Map(inventory.map((i) => [i.id, i])), [inventory]);

  // ==================== SCREEN 17: ROP & UoM RULES ====================
  if (screen === "rop-uom") {
    const uomRules = erp?.uomRules || [];
    const activeConvRule = uomRules.find((r) => r.id === convRuleId) || uomRules[0];
    const convertedVal = activeConvRule
      ? convertQuantityByUom(Number(convQty) || 0, convFrom, convTo, activeConvRule)
      : 0;

    return (
      <div className="space-y-6 animate-tab-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Reorder Point (ROP) &amp; UoM Conversion Rules
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Exact ROP Formula preserved:{" "}
            <code className="rounded bg-[#FEF9C3] px-2 py-0.5 font-mono text-xs font-bold text-[#92400E]">
              ROP = (Avg Daily Consumption × Lead Time Days) + Safety Stock
            </code>
          </p>
        </div>

        {/* Editable ROP Rules Table */}
        <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC]">
            <h2 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[#B45309]" />
              Automatic Reorder Point (ROP) Parameters
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-3">Material</th>
                  <th className="px-4 py-3 text-right">Current Stock</th>
                  <th className="px-4 py-3 text-center">Avg Daily Usage</th>
                  <th className="px-4 py-3 text-center">Lead Time (Days)</th>
                  <th className="px-4 py-3 text-center">Safety Stock</th>
                  <th className="px-4 py-3 text-right">Computed ROP</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {inventory.map((item) => {
                  const meta = erp?.planningMeta?.[item.id] || {
                    avgDailyConsumption: 5,
                    planningLeadTimeDays: 2,
                    safetyStock: Math.round(item.reorderLevel * 0.4)
                  };
                  const rop = calculateReorderPoint(
                    meta.avgDailyConsumption,
                    meta.planningLeadTimeDays,
                    meta.safetyStock
                  );
                  const triggered = item.currentStock <= rop;
                  return (
                    <tr key={item.id} className="hover:bg-[#FAF6EC]/50">
                      <td className="px-4 py-3 font-bold text-[#1E1B18]">
                        {item.name}
                        <span className="ml-1.5 font-mono text-[10px] text-[#786F63]">({item.unit})</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold">
                        {formatStockQuantity(item.currentStock, item.unit)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={meta.avgDailyConsumption}
                          onChange={(e) =>
                            onUpdateRopRule(item.id, {
                              avgDailyConsumption: Math.max(0.5, Number(e.target.value) || 0.5)
                            })
                          }
                          className="w-20 rounded-lg border border-[#D8CFC2] bg-[#FAF6EC] px-2 py-1 text-center font-mono font-bold"
                        />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="number"
                          min={1}
                          value={meta.planningLeadTimeDays}
                          onChange={(e) =>
                            onUpdateRopRule(item.id, {
                              planningLeadTimeDays: Math.max(1, Number(e.target.value) || 1)
                            })
                          }
                          className="w-16 rounded-lg border border-[#D8CFC2] bg-[#FAF6EC] px-2 py-1 text-center font-mono font-bold"
                        />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="number"
                          min={0}
                          value={meta.safetyStock}
                          onChange={(e) =>
                            onUpdateRopRule(item.id, {
                              safetyStock: Math.max(0, Number(e.target.value) || 0)
                            })
                          }
                          className="w-20 rounded-lg border border-[#D8CFC2] bg-[#FAF6EC] px-2 py-1 text-center font-mono font-bold"
                        />
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-extrabold text-[#B45309]">
                        {rop} {item.unit}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                            triggered ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {triggered ? "Reorder Triggered" : "Healthy"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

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
              <select
                value={uomInvId}
                onChange={(e) => setUomInvId(e.target.value)}
                className="col-span-2 rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
              >
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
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
                      className="text-[#8C8275] hover:text-red-600 cursor-pointer"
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
            <select
              value={activeConvRule?.id || ""}
              onChange={(e) => setConvRuleId(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-semibold"
            >
              {uomRules.map((r) => (
                <option key={r.id} value={r.id}>
                  {invById.get(r.inventoryItemId)?.name || r.inventoryItemId}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <input
                type="number"
                value={convQty}
                onChange={(e) => setConvQty(e.target.value)}
                className="rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono font-bold"
              />
              <select
                value={convFrom}
                onChange={(e) => setConvFrom(e.target.value)}
                className="rounded-xl border border-[#D8CFC2] bg-white px-2 py-2"
              >
                <option value="purchase">{activeConvRule?.purchaseUnit || "Buy"}</option>
                <option value="storage">{activeConvRule?.storageUnit || "Store"}</option>
                <option value="recipe">{activeConvRule?.recipeUnit || "Recipe"}</option>
              </select>
              <select
                value={convTo}
                onChange={(e) => setConvTo(e.target.value)}
                className="rounded-xl border border-[#D8CFC2] bg-white px-2 py-2"
              >
                <option value="recipe">{activeConvRule?.recipeUnit || "Recipe"}</option>
                <option value="storage">{activeConvRule?.storageUnit || "Store"}</option>
                <option value="purchase">{activeConvRule?.purchaseUnit || "Buy"}</option>
              </select>
            </div>
            <div className="rounded-xl bg-[#FEF9C3]/75 border border-[#F59E0B]/40 p-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#92400E] flex items-center gap-1">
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

  // ==================== SCREEN 18: BATCH & EXPIRY TRACKER (FEFO) ====================
  if (screen === "batch-expiry") {
    const batches = [...(erp?.batches || [])]
      .filter((b) => batchStatusFilter === "All" || b.qualityStatus === batchStatusFilter)
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

    return (
      <div className="space-y-5 animate-tab-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Batch &amp; Expiry Tracker (FEFO)
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            First-Expired, First-Out (FEFO) stock rotation. Earliest-expiring batches are deducted first when KDS tickets are bumped.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const item = invById.get(batchInvId);
            if (!item) return;
            onAddBatch({
              inventoryItemId: item.id,
              materialName: item.name,
              supplierName: item.supplierName,
              quantity: Math.max(1, Number(batchQty) || 10),
              unit: item.unit,
              storageLocation: batchLoc,
              expiryDate: batchExpiry
            });
          }}
          className="rounded-2xl bg-white border border-[#E7E0D5] p-4 grid grid-cols-2 sm:grid-cols-5 gap-3 items-end text-xs"
        >
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Raw Material</label>
            <select
              value={batchInvId}
              onChange={(e) => setBatchInvId(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-2"
            >
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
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
            <select
              value={batchLoc}
              onChange={(e) => setBatchLoc(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
            >
              <option value="Cold Storage">Cold Storage</option>
              <option value="Dry Store">Dry Store</option>
              <option value="Kitchen Line">Kitchen Line</option>
            </select>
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
            Register Batch
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {["All", "Active", "Near Expiry", "Quarantined", "Expired"].map((st) => (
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

        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF6EC] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-3">FEFO Priority / Batch</th>
                  <th className="px-4 py-3">Material &amp; Supplier</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3 text-right">Remaining</th>
                  <th className="px-4 py-3">Expiry Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {batches.map((b, idx) => (
                  <tr key={b.id} className="hover:bg-[#FAF6EC]/50">
                    <td className="px-4 py-3">
                      <span className="inline-block rounded bg-[#FEF9C3] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#92400E] mr-1.5">
                        #{idx + 1}
                      </span>
                      <span className="font-mono font-bold text-[#1E1B18]">{b.batchNumber}</span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#1E1B18]">{b.materialName}</p>
                      <p className="text-[11px] text-[#786F63]">{b.supplierName}</p>
                    </td>
                    <td className="px-4 py-3">{b.storageLocation}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold">
                      {formatStockQuantity(b.remainingQuantity, b.unit)}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold">{b.expiryDate}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                          b.qualityStatus === "Quarantined" || b.qualityStatus === "Expired"
                            ? "bg-red-100 text-red-700"
                            : b.qualityStatus === "Near Expiry"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {b.qualityStatus === "Near Expiry" && <AlertTriangle className="h-3 w-3" />}
                        {b.qualityStatus === "Quarantined" && <ShieldAlert className="h-3 w-3" />}
                        {b.qualityStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleBatchQuarantine(b.id)}
                        className="rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1 text-xs font-bold hover:border-[#1E1B18] cursor-pointer"
                      >
                        {b.qualityStatus === "Quarantined" ? "Release" : "Quarantine"}
                      </button>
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
            <p className="text-[11px] font-bold text-red-700">Total Wastage Expense</p>
            <p className="font-mono text-lg font-extrabold text-red-800">{formatPKR(totalWastageValue)}</p>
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
            <select
              value={wasteInvId}
              onChange={(e) => setWasteInvId(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2"
            >
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({formatStockQuantity(i.currentStock, i.unit)})
                </option>
              ))}
            </select>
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
            <select
              value={wasteReason}
              onChange={(e) => setWasteReason(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2"
            >
              {WASTAGE_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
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
                        <span className="rounded-lg bg-red-50 border border-red-200 px-2 py-0.5 font-semibold text-red-700">
                          {w.reason}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-red-700">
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
          <select
            value={stLocation}
            onChange={(e) => setStLocation(e.target.value)}
            className="rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs font-bold"
          >
            <option value="All Locations">All Locations</option>
            <option value="Dry Store">Dry Store</option>
            <option value="Cold Storage">Cold Storage</option>
            <option value="Kitchen Line">Kitchen Line</option>
          </select>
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
                        ? "text-red-600"
                        : line.varianceQty > 0
                        ? "text-emerald-700"
                        : "text-[#786F63]"
                    }`}
                  >
                    {line.varianceQty > 0 ? `+${line.varianceQty}` : line.varianceQty} {line.unit}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-bold ${
                      line.varianceValuePkr < 0
                        ? "text-red-600"
                        : line.varianceValuePkr > 0
                        ? "text-emerald-700"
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
              varianceResult.totalVarianceValuePkr < 0 ? "text-red-700" : "text-emerald-700"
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
