// Production-Driven Multi-Level Finished Goods (FG) Based MRP Engine
// Adapted for Restaurant Operations (Menu Dishes = Finished Goods, Kitchen Prep = SFG, Ingredients = Raw Materials)

export const KITCHEN_PLANTS = [
  "Kitchen 01 – Gulberg III (Main)",
  "Kitchen 02 – DHA Phase 5",
  "Central Commissary Kitchen",
  "All Kitchen Branches"
];

export const WAREHOUSE_SCOPES = [
  "All Storage Zones",
  "Dry Store",
  "Cold Storage",
  "Kitchen Line"
];

export const FOOD_VARIANTS = [
  "Standard",
  "Extra Spicy",
  "Large Meal",
  "Family / Catering Pack"
];

export const BOM_VERSIONS = [
  { id: "v1.0", label: "v1.0 (Standard Recipe)", multiplier: 1.0 },
  { id: "v1.1", label: "v1.1 (Catering / Extra Garnish +10%)", multiplier: 1.1 },
  { id: "v1.2", label: "v1.2 (Lean Portion -5%)", multiplier: 0.95 }
];

export function addDaysToIsoDate(isoDateStr, days) {
  const baseMs = Date.parse(`${String(isoDateStr || "").slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(baseMs)) {
    return new Date(Date.now() + (Number(days) || 0) * 86400000).toISOString().slice(0, 10);
  }
  return new Date(baseMs + (Number(days) || 0) * 86400000).toISOString().slice(0, 10);
}

export function roundQty(val, decimals = 2) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Number(num.toFixed(decimals));
}

export function createDefaultFgInventory(menu = []) {
  const map = {};
  (menu || []).forEach((item, idx) => {
    // Realistic ready-to-serve / pre-prepped kitchen holding stock per dish
    const onHand = idx === 0 ? 18 : idx === 1 ? 10 : idx === 2 ? 14 : idx < 6 ? 6 : 4;
    const reserved = idx === 0 ? 4 : idx === 2 ? 2 : 0;
    const blocked = idx === 1 ? 2 : 0;
    map[item.id] = {
      menuItemId: item.id,
      onHand,
      reserved,
      blocked
    };
  });
  return map;
}

export function createDefaultFgProductionPlans(menu = [], baseDate = new Date().toISOString().slice(0, 10)) {
  const safeMenu = Array.isArray(menu) ? menu : [];
  if (safeMenu.length === 0) return [];
  const first = safeMenu[0];
  const second = safeMenu[1] || safeMenu[0];
  const third = safeMenu[2] || safeMenu[0];
  const fourth = safeMenu[3] || safeMenu[0];

  const plans = [
    {
      id: "fgp-seed-1",
      planNumber: "FGP-261201",
      menuItemId: first.id,
      dishName: first.name,
      category: first.category || "Signature Burgers",
      variant: "Standard",
      kitchenPlant: KITCHEN_PLANTS[0],
      sourceType: "Confirmed Production Order",
      plannedQuantity: 140,
      requirementDate: addDaysToIsoDate(baseDate, 3),
      bomVersion: "v1.0",
      status: "Active",
      coversOrderIds: []
    },
    {
      id: "fgp-seed-2",
      planNumber: "FGP-261202",
      menuItemId: second.id,
      dishName: second.name,
      category: second.category || "Signature Burgers",
      variant: "Extra Spicy",
      kitchenPlant: KITCHEN_PLANTS[0],
      sourceType: "Confirmed Production Order",
      plannedQuantity: 85,
      requirementDate: addDaysToIsoDate(baseDate, 4),
      bomVersion: "v1.0",
      status: "Active",
      coversOrderIds: []
    },
    {
      id: "fgp-seed-3",
      planNumber: "FGP-261203",
      menuItemId: third.id,
      dishName: third.name,
      category: third.category || "Crispy Box Deals",
      variant: "Large Meal",
      kitchenPlant: KITCHEN_PLANTS[0],
      sourceType: "Planned Production Order",
      plannedQuantity: 65,
      requirementDate: addDaysToIsoDate(baseDate, 5),
      bomVersion: "v1.1",
      status: "Active",
      coversOrderIds: []
    }
  ];

  if (fourth && fourth.id !== third.id) {
    plans.push({
      id: "fgp-seed-4",
      planNumber: "FGP-261204",
      menuItemId: fourth.id,
      dishName: fourth.name,
      category: fourth.category || "Sides",
      variant: "Standard",
      kitchenPlant: KITCHEN_PLANTS[1],
      sourceType: "Manual Plan",
      plannedQuantity: 50,
      requirementDate: addDaysToIsoDate(baseDate, 6),
      bomVersion: "v1.0",
      status: "Active",
      coversOrderIds: []
    });
  }

  return plans;
}

function getBomMultiplier(bomVersion, menuItem) {
  if (!bomVersion) return 1.0;
  if (Array.isArray(menuItem?.alternativeBoms)) {
    const alt = menuItem.alternativeBoms.find((b) => b.version === bomVersion || b.id === bomVersion);
    if (alt && Number.isFinite(Number(alt.multiplier))) return Number(alt.multiplier);
  }
  const found = BOM_VERSIONS.find((v) => v.id === bomVersion);
  return found ? found.multiplier : 1.0;
}

function getActiveRecipeLines(menuItem, bomVersion, requirementDate) {
  if (Array.isArray(menuItem?.alternativeBoms) && menuItem.alternativeBoms.length > 0) {
    const exact = menuItem.alternativeBoms.find(
      (b) =>
        (b.version === bomVersion || b.id === bomVersion) &&
        (!b.validFrom || !requirementDate || requirementDate >= b.validFrom) &&
        (!b.validTo || !requirementDate || requirementDate <= b.validTo)
    );
    if (exact && Array.isArray(exact.recipe)) {
      return { lines: exact.recipe, multiplier: 1.0, appliedBomVersion: exact.version || bomVersion };
    }
  }
  return {
    lines: Array.isArray(menuItem?.recipe) ? menuItem.recipe : [],
    multiplier: getBomMultiplier(bomVersion, menuItem),
    appliedBomVersion: bomVersion || "v1.0"
  };
}

function getUsableWarehouseStock(inv, planningMeta, warehouseScope) {
  const meta = planningMeta?.[inv.id] || {};
  const onHand =
    warehouseScope && warehouseScope !== "All Storage Zones"
      ? Number(meta.locationBreakdown?.[warehouseScope] ?? 0)
      : Number(inv.currentStock ?? 0);
  const reserved = Number(meta.reservedStock ?? 0);
  const blocked = Number(meta.blockedStock ?? 0);
  // If inspecting a single zone, cap reserved/blocked proportionally to that zone's onHand
  const effectiveReserved = warehouseScope && warehouseScope !== "All Storage Zones"
    ? Math.min(onHand, reserved)
    : reserved;
  const effectiveBlocked = warehouseScope && warehouseScope !== "All Storage Zones"
    ? Math.min(Math.max(0, onHand - effectiveReserved), blocked)
    : blocked;
  const usable = Math.max(0, onHand - effectiveReserved - effectiveBlocked);
  return {
    onHand: roundQty(onHand),
    reserved: roundQty(effectiveReserved),
    blocked: roundQty(effectiveBlocked),
    usable: roundQty(usable)
  };
}

function resolveSupplierForMaterial(inv, suppliers = [], supplierMappings = [], planningMeta = {}) {
  const supMap = new Map((suppliers || []).map((s) => [s.id, s]));
  const mappingsForItem = (supplierMappings || []).filter((m) => m.inventoryItemId === inv.id);
  const preferredMapping =
    mappingsForItem.find((m) => m.preferred && supMap.has(m.supplierId)) ||
    mappingsForItem.find((m) => supMap.has(m.supplierId)) ||
    null;

  let supplier = preferredMapping ? supMap.get(preferredMapping.supplierId) : null;
  if (!supplier && inv.supplierId && inv.supplierId !== "unassigned") {
    supplier = supMap.get(inv.supplierId) || null;
  }

  if (!supplier || supplier.status === "Inactive" || supplier.status === "Blocked") {
    return {
      ok: false,
      reason: !supplier
        ? "No approved supplier assigned to this ingredient"
        : `Assigned supplier (${supplier.name}) is ${supplier.status}`,
      supplier: null,
      unitPricePkr: 0,
      moq: planningMeta?.[inv.id]?.moq ?? inv.reorderQuantity ?? 1,
      lotSize: planningMeta?.[inv.id]?.lotSize ?? 1,
      leadTimeDays: planningMeta?.[inv.id]?.planningLeadTimeDays ?? inv.leadDays ?? 2
    };
  }

  const unitPricePkr = Number(
    preferredMapping?.contractedPricePkr ??
      planningMeta?.[inv.id]?.avgUnitCostPkr ??
      inv.unitCostEstimatePkr ??
      0
  );

  if (!Number.isFinite(unitPricePkr) || unitPricePkr <= 0) {
    return {
      ok: false,
      reason: `No valid contracted unit price configured for ${supplier.name}`,
      supplier,
      unitPricePkr: 0,
      moq: preferredMapping?.moq ?? planningMeta?.[inv.id]?.moq ?? inv.reorderQuantity ?? 1,
      lotSize: preferredMapping?.lotSize ?? planningMeta?.[inv.id]?.lotSize ?? 1,
      leadTimeDays:
        preferredMapping?.leadTimeDays ??
        planningMeta?.[inv.id]?.planningLeadTimeDays ??
        supplier.leadTimeDays ??
        inv.leadDays ??
        2
    };
  }

  return {
    ok: true,
    reason: null,
    supplier,
    mapping: preferredMapping,
    unitPricePkr: Math.round(unitPricePkr),
    moq: Math.max(1, Number(preferredMapping?.moq ?? planningMeta?.[inv.id]?.moq ?? inv.reorderQuantity ?? 1)),
    lotSize: Math.max(1, Number(preferredMapping?.lotSize ?? planningMeta?.[inv.id]?.lotSize ?? 1)),
    leadTimeDays: Math.max(
      0,
      Number(
        preferredMapping?.leadTimeDays ??
          planningMeta?.[inv.id]?.planningLeadTimeDays ??
          supplier.leadTimeDays ??
          inv.leadDays ??
          2
      )
    )
  };
}

/**
 * Execute complete 6-step Production-Driven Multi-Level FG-Based MRP.
 */
export function runFgBasedMrp({
  mrpRunDate = new Date().toISOString().slice(0, 10),
  planningHorizonDays = 7,
  kitchenPlant = KITCHEN_PLANTS[0],
  warehouseScope = WAREHOUSE_SCOPES[0],
  grProcessingDays = 1,
  includeScrap = true,
  defaultScrapPct = 3,
  includeConfirmedOrders = true,
  includePlannedOrders = true,
  includeSalesOrders = true,
  includeForecasts = false,
  includeManualPlans = true,
  dailyForecastByMenuId = {},
  menu = [],
  orders = [],
  inventory = [],
  suppliers = [],
  supplierMappings = [],
  planningMeta = {},
  subAssemblies = [],
  fgInventory = {},
  fgProductionPlans = [],
  purchaseOrders = [],
  requisitions = [],
  mrpDraftPos = []
}) {
  const safeHorizon = Math.max(1, Math.min(365, Math.round(Number(planningHorizonDays) || 7)));
  const horizonEndDate = addDaysToIsoDate(mrpRunDate, safeHorizon);
  const safeGrDays = Math.max(0, Math.round(Number(grProcessingDays) || 0));
  const safeScrapPct = includeScrap ? Math.max(0, Number(defaultScrapPct) || 0) : 0;

  const menuMap = new Map((menu || []).map((m) => [m.id, m]));
  const invMap = new Map((inventory || []).map((i) => [i.id, i]));
  const sfgMap = new Map((subAssemblies || []).map((s) => [s.id, s]));

  // -------------------------------------------------------------------------
  // STEP 1: FG Demand Aggregation (with Anti-Double-Counting & Cancellation Check)
  // -------------------------------------------------------------------------
  const coveredOrderIds = new Set();
  const demandByMenu = new Map();
  let cancelledPlansCount = 0;

  const ensureFgBucket = (menuItem) => {
    if (!demandByMenu.has(menuItem.id)) {
      demandByMenu.set(menuItem.id, {
        menuItemId: menuItem.id,
        dishName: menuItem.name,
        category: menuItem.category || "Menu Item",
        pricePkr: menuItem.pricePkr || 0,
        confirmedProdQty: 0,
        plannedProdQty: 0,
        salesOrderQty: 0,
        forecastQty: 0,
        manualPlanQty: 0,
        earliestRequirementDate: horizonEndDate,
        bomVersionsUsed: new Set(),
        planBreakdown: []
      });
    }
    return demandByMenu.get(menuItem.id);
  };

  // 1a. Active FG Production Plans (Confirmed, Planned, Manual) within date horizon & plant
  for (const plan of fgProductionPlans || []) {
    if (plan.status === "Cancelled") {
      cancelledPlansCount += 1;
      continue;
    }
    if (kitchenPlant && kitchenPlant !== "All Kitchen Branches" && plan.kitchenPlant && plan.kitchenPlant !== kitchenPlant) {
      continue;
    }
    const reqDate = String(plan.requirementDate || mrpRunDate).slice(0, 10);
    if (reqDate < mrpRunDate || reqDate > horizonEndDate) continue;

    const src = plan.sourceType || "Manual Plan";
    if (src === "Confirmed Production Order" && !includeConfirmedOrders) continue;
    if (src === "Planned Production Order" && !includePlannedOrders) continue;
    if (src === "Manual Plan" && !includeManualPlans) continue;

    let item = menuMap.get(plan.menuItemId);
    if (!item && plan.dishName) {
      const targetName = String(plan.dishName).trim().toLowerCase();
      item = (menu || []).find((m) => String(m.name || "").trim().toLowerCase() === targetName)
        || (menu || []).find((m) => String(m.name || "").toLowerCase().includes(targetName.split(" ")[0]));
    }
    if (!item) continue;
    const qty = Math.max(0, Number(plan.plannedQuantity) || 0);
    if (qty <= 0) continue;

    // Track covered customer orders to prevent double counting
    for (const oid of plan.coversOrderIds || []) {
      coveredOrderIds.add(oid);
    }

    const bucket = ensureFgBucket(item);
    if (src === "Confirmed Production Order") bucket.confirmedProdQty += qty;
    else if (src === "Planned Production Order") bucket.plannedProdQty += qty;
    else bucket.manualPlanQty += qty;

    if (reqDate < bucket.earliestRequirementDate) {
      bucket.earliestRequirementDate = reqDate;
    }
    bucket.bomVersionsUsed.add(plan.bomVersion || "v1.0");
    bucket.planBreakdown.push({
      planId: plan.id,
      planNumber: plan.planNumber,
      sourceType: src,
      variant: plan.variant || "Standard",
      quantity: qty,
      requirementDate: reqDate,
      bomVersion: plan.bomVersion || "v1.0"
    });
  }

  // 1b. Live Uncovered Customer Orders (Dine-In / Takeaway / Home Delivery)
  let excludedDoubleCountOrders = 0;
  if (includeSalesOrders) {
    for (const order of orders || []) {
      if (order.status === "Cancelled" || order.status === "Delivered") continue;
      if (coveredOrderIds.has(order.id) || coveredOrderIds.has(order.orderNumber) || order.coveredByProductionOrderId) {
        excludedDoubleCountOrders += 1;
        continue;
      }
      const orderDate = String(order.createdAt || mrpRunDate).slice(0, 10);
      const reqDate = orderDate >= mrpRunDate ? orderDate : mrpRunDate;
      if (reqDate > horizonEndDate) continue;

      for (const line of order.items || []) {
        const item = menuMap.get(line.menuItemId);
        if (!item) continue;
        const qty = Math.max(0, Number(line.quantity) || 0);
        if (qty <= 0) continue;
        const bucket = ensureFgBucket(item);
        bucket.salesOrderQty += qty;
        if (reqDate < bucket.earliestRequirementDate) {
          bucket.earliestRequirementDate = reqDate;
        }
        bucket.bomVersionsUsed.add("v1.0");
      }
    }
  }

  // 1c. Daily Kitchen Forecast (optional)
  if (includeForecasts) {
    for (const item of menu || []) {
      const daily = Math.max(0, Number(dailyForecastByMenuId?.[item.id]) || 0);
      if (daily <= 0) continue;
      const forecastTotal = Math.round(daily * safeHorizon);
      const bucket = ensureFgBucket(item);
      bucket.forecastQty += forecastTotal;
      bucket.bomVersionsUsed.add("v1.0");
    }
  }

  // -------------------------------------------------------------------------
  // STEP 2: FG Inventory Check & Net FG Production Calculation
  // Formula: Net FG Production = max(0, FG Requirement - Usable FG Stock)
  // Usable FG Stock = max(0, On-Hand - Reserved - Blocked)
  // -------------------------------------------------------------------------
  const fgRequirements = [];
  for (const bucket of demandByMenu.values()) {
    const totalRequired = roundQty(
      bucket.confirmedProdQty +
        bucket.plannedProdQty +
        bucket.salesOrderQty +
        bucket.forecastQty +
        bucket.manualPlanQty,
      0
    );
    if (totalRequired <= 0) continue;

    const fgInv = fgInventory?.[bucket.menuItemId] || { onHand: 0, reserved: 0, blocked: 0 };
    const fgOnHand = Math.max(0, Number(fgInv.onHand) || 0);
    const fgReserved = Math.max(0, Number(fgInv.reserved) || 0);
    const fgBlocked = Math.max(0, Number(fgInv.blocked) || 0);
    const usableFgStock = Math.max(0, fgOnHand - fgReserved - fgBlocked);
    const netFgProduction = Math.max(0, totalRequired - usableFgStock);

    const primaryBomVersion = Array.from(bucket.bomVersionsUsed)[0] || "v1.0";

    fgRequirements.push({
      menuItemId: bucket.menuItemId,
      dishName: bucket.dishName,
      category: bucket.category,
      confirmedProdQty: bucket.confirmedProdQty,
      plannedProdQty: bucket.plannedProdQty,
      salesOrderQty: bucket.salesOrderQty,
      forecastQty: bucket.forecastQty,
      manualPlanQty: bucket.manualPlanQty,
      totalRequired,
      fgOnHand,
      fgReserved,
      fgBlocked,
      usableFgStock,
      netFgProduction,
      earliestRequirementDate: bucket.earliestRequirementDate,
      bomVersion: primaryBomVersion,
      planBreakdown: bucket.planBreakdown
    });
  }

  fgRequirements.sort((a, b) => b.netFgProduction - a.netFgProduction);

  // -------------------------------------------------------------------------
  // STEP 3: Multi-Level BOM Explosion + Scrap Allowance + Consolidation + Drill-Down
  // -------------------------------------------------------------------------
  const grossByMaterial = new Map();
  const drilldownByMaterial = new Map();
  const earliestReqDateByMaterial = new Map();
  const sfgRequirements = new Map();

  const recordMaterialContribution = ({
    inventoryItemId,
    menuItemId,
    dishName,
    category,
    netFgProduction,
    qtyPerUnit,
    scrapPct,
    baseQty,
    totalQtyWithScrap,
    unit,
    bomVersion,
    viaSubAssemblyName = null,
    requirementDate
  }) => {
    grossByMaterial.set(
      inventoryItemId,
      roundQty((grossByMaterial.get(inventoryItemId) || 0) + totalQtyWithScrap, 3)
    );

    const prevEarliest = earliestReqDateByMaterial.get(inventoryItemId);
    if (!prevEarliest || (requirementDate && requirementDate < prevEarliest)) {
      earliestReqDateByMaterial.set(inventoryItemId, requirementDate || horizonEndDate);
    }

    const list = drilldownByMaterial.get(inventoryItemId) || [];
    list.push({
      menuItemId,
      dishName,
      category,
      netFgProduction,
      qtyPerUnit: roundQty(qtyPerUnit, 4),
      scrapPct,
      baseQty: roundQty(baseQty, 3),
      scrapQty: roundQty(totalQtyWithScrap - baseQty, 3),
      totalMaterialQty: roundQty(totalQtyWithScrap, 3),
      unit,
      bomVersion,
      viaSubAssemblyName,
      requirementDate
    });
    drilldownByMaterial.set(inventoryItemId, list);
  };

  for (const fg of fgRequirements) {
    if (fg.netFgProduction <= 0) continue;
    const menuItem = menuMap.get(fg.menuItemId);
    if (!menuItem) continue;

    const { lines, multiplier, appliedBomVersion } = getActiveRecipeLines(
      menuItem,
      fg.bomVersion,
      fg.earliestRequirementDate
    );

    for (const req of lines) {
      const lineScrapPct = includeScrap
        ? Number(req.scrapPct ?? safeScrapPct)
        : 0;
      const scrapFactor = 1 + Math.max(0, lineScrapPct) / 100;

      // Multi-level SFG (Sub-Assembly) explosion if line references a kitchen prep batch
      if (req.subAssemblyId && sfgMap.has(req.subAssemblyId)) {
        const sfg = sfgMap.get(req.subAssemblyId);
        const sfgQtyNeeded = fg.netFgProduction * (Number(req.quantity) || 0) * multiplier;
        const yieldQty = Math.max(0.0001, Number(sfg.yieldQty) || 1);
        const batchesNeeded = sfgQtyNeeded / yieldQty;

        sfgRequirements.set(sfg.id, {
          id: sfg.id,
          name: sfg.name,
          yieldUnit: sfg.yieldUnit || "kg",
          requiredQty: roundQty((sfgRequirements.get(sfg.id)?.requiredQty || 0) + sfgQtyNeeded, 2)
        });

        for (const subIng of sfg.ingredients || []) {
          const inv = invMap.get(subIng.inventoryItemId);
          if (!inv) continue;
          const baseQty = batchesNeeded * (Number(subIng.quantity) || 0);
          const totalWithScrap = baseQty * scrapFactor;
          recordMaterialContribution({
            inventoryItemId: inv.id,
            menuItemId: fg.menuItemId,
            dishName: fg.dishName,
            category: fg.category,
            netFgProduction: fg.netFgProduction,
            qtyPerUnit: baseQty / Math.max(1, fg.netFgProduction),
            scrapPct: lineScrapPct,
            baseQty,
            totalQtyWithScrap: totalWithScrap,
            unit: subIng.unit || inv.unit,
            bomVersion: appliedBomVersion,
            viaSubAssemblyName: sfg.name,
            requirementDate: fg.earliestRequirementDate
          });
        }
        continue;
      }

      const inv = invMap.get(req.inventoryItemId);
      if (!inv) continue;
      const effectiveQtyPerDish = (Number(req.quantity) || 0) * multiplier;
      const baseQty = fg.netFgProduction * effectiveQtyPerDish;
      const totalWithScrap = baseQty * scrapFactor;

      recordMaterialContribution({
        inventoryItemId: inv.id,
        menuItemId: fg.menuItemId,
        dishName: fg.dishName,
        category: fg.category,
        netFgProduction: fg.netFgProduction,
        qtyPerUnit: effectiveQtyPerDish,
        scrapPct: lineScrapPct,
        baseQty,
        totalQtyWithScrap: totalWithScrap,
        unit: req.unit || inv.unit,
        bomVersion: appliedBomVersion,
        viaSubAssemblyName: null,
        requirementDate: fg.earliestRequirementDate
      });
    }
  }

  // -------------------------------------------------------------------------
  // STEP 4 & 5: Inventory Analysis, Open PO (Partial GR + Date-Gated), Open PR,
  // Existing Draft PO Deduplication, Safety Stock & Purchase Requirement
  // -------------------------------------------------------------------------
  const openPoStatuses = new Set([
    "Approved",
    "Sent",
    "Dispatched",
    "Supplier Confirmed",
    "Partially Received"
  ]);

  const materialAnalysis = [];
  const procurementExceptions = [];

  for (const inv of inventory || []) {
    const grossRequired = roundQty(grossByMaterial.get(inv.id) || 0, 2);
    if (grossRequired <= 0) continue;

    const reqDate = earliestReqDateByMaterial.get(inv.id) || horizonEndDate;
    const stockPos = getUsableWarehouseStock(inv, planningMeta, warehouseScope);
    const meta = planningMeta?.[inv.id] || {};
    const safetyStock = roundQty(
      meta.safetyStock !== undefined ? Number(meta.safetyStock) : Math.round((inv.reorderLevel || 0) * 0.4),
      2
    );

    // Collect open PO incoming (remaining open qty only — Partial GR rule!)
    // Split into eligible (expectedDeliveryDate <= reqDate) vs late (expectedDeliveryDate > reqDate)
    let eligibleOpenPoQty = 0;
    let lateOpenPoQty = 0;
    const openPoDetails = [];

    for (const po of purchaseOrders || []) {
      if (!openPoStatuses.has(po.status)) continue;
      const eta = String(po.expectedDeliveryDate || po.dispatchDate || mrpRunDate).slice(0, 10);
      const isBeforeReqDate = eta <= reqDate;

      if (Array.isArray(po.items) && po.items.length > 0) {
        for (const line of po.items) {
          if (line.inventoryItemId !== inv.id) continue;
          const remaining = Math.max(0, (Number(line.orderedQuantity) || 0) - (Number(line.receivedQuantity) || 0));
          if (remaining <= 0) continue;
          const lineEta = String(line.deliveryDate || eta).slice(0, 10);
          const lineEligible = lineEta <= reqDate;
          if (lineEligible) eligibleOpenPoQty += remaining;
          else lateOpenPoQty += remaining;
          openPoDetails.push({
            poNumber: po.poNumber,
            supplierName: po.supplierName,
            remainingQty: roundQty(remaining, 2),
            expectedDeliveryDate: lineEta,
            eligible: lineEligible,
            status: po.status
          });
        }
      } else if (po.inventoryItemId === inv.id) {
        const remaining = Math.max(0, (Number(po.orderedQuantity) || 0) - (Number(po.receivedQuantity) || 0));
        if (remaining <= 0) continue;
        if (isBeforeReqDate) eligibleOpenPoQty += remaining;
        else lateOpenPoQty += remaining;
        openPoDetails.push({
          poNumber: po.poNumber,
          supplierName: po.supplierName,
          remainingQty: roundQty(remaining, 2),
          expectedDeliveryDate: eta,
          eligible: isBeforeReqDate,
          status: po.status
        });
      }
    }

    // Collect Open PRs to prevent duplicate procurement proposals
    let openPrQty = 0;
    const openPrDetails = [];
    for (const pr of requisitions || []) {
      if (pr.inventoryItemId !== inv.id) continue;
      if (!["Pending Approval", "Approved"].includes(pr.status)) continue;
      const qty = Math.max(0, Number(pr.quantity) || 0);
      if (qty <= 0) continue;
      openPrQty += qty;
      openPrDetails.push({
        prNumber: pr.prNumber,
        quantity: roundQty(qty, 2),
        status: pr.status
      });
    }

    // Collect existing active MRP Draft POs to prevent duplicate Draft POs across multiple MRP runs
    let existingDraftPoQty = 0;
    const existingDraftPoDetails = [];
    for (const dpo of mrpDraftPos || []) {
      if (!["Draft", "Submitted for Approval"].includes(dpo.status)) continue;
      for (const line of dpo.items || []) {
        if (line.inventoryItemId !== inv.id) continue;
        const qty = Math.max(0, Number(line.quantity) || 0);
        if (qty <= 0) continue;
        existingDraftPoQty += qty;
        existingDraftPoDetails.push({
          dpoNumber: dpo.dpoNumber,
          quantity: roundQty(qty, 2),
          status: dpo.status
        });
      }
    }

    eligibleOpenPoQty = roundQty(eligibleOpenPoQty, 2);
    lateOpenPoQty = roundQty(lateOpenPoQty, 2);
    openPrQty = roundQty(openPrQty, 2);
    existingDraftPoQty = roundQty(existingDraftPoQty, 2);

    const totalIncomingSupply = roundQty(eligibleOpenPoQty + openPrQty + existingDraftPoQty, 2);

    // Core ERP Formula: Gross Required + Safety Stock - Usable Available - Eligible Open PO - Open PR - Existing Draft PO
    const purchaseRequirement = roundQty(
      Math.max(0, grossRequired + safetyStock - stockPos.usable - totalIncomingSupply),
      2
    );

    const supInfo = resolveSupplierForMaterial(inv, suppliers, supplierMappings, planningMeta);
    const totalLeadTimeDays = supInfo.leadTimeDays + safeGrDays;
    const expectedArrivalDate = addDaysToIsoDate(mrpRunDate, totalLeadTimeDays);
    const leadTimeFeasible = expectedArrivalDate <= reqDate;

    let suggestedOrderQty = 0;
    let estimatedCostPkr = 0;
    let hasException = false;
    let exceptionReason = null;

    if (purchaseRequirement > 0) {
      if (!supInfo.ok) {
        hasException = true;
        exceptionReason = supInfo.reason;
        procurementExceptions.push({
          id: `exc-${inv.id}-${mrpRunDate}`,
          inventoryItemId: inv.id,
          sku: inv.sku,
          materialName: inv.name,
          unit: inv.unit,
          purchaseRequirement,
          requirementDate: reqDate,
          reason: supInfo.reason
        });
      } else {
        const rawQty = Math.max(Math.ceil(purchaseRequirement), supInfo.moq);
        suggestedOrderQty =
          supInfo.lotSize > 1
            ? Math.ceil(rawQty / supInfo.lotSize) * supInfo.lotSize
            : rawQty;
        estimatedCostPkr = Math.round(suggestedOrderQty * supInfo.unitPricePkr);
      }
    }

    const contributions = drilldownByMaterial.get(inv.id) || [];
    const baseGrossBeforeScrap = roundQty(
      contributions.reduce((sum, c) => sum + c.baseQty, 0),
      2
    );
    const scrapAddedQty = roundQty(Math.max(0, grossRequired - baseGrossBeforeScrap), 2);

    materialAnalysis.push({
      inventoryItemId: inv.id,
      sku: inv.sku,
      materialName: inv.name,
      unit: inv.unit,
      grossRequired,
      baseGrossBeforeScrap,
      scrapAddedQty,
      onHandStock: stockPos.onHand,
      reservedStock: stockPos.reserved,
      blockedStock: stockPos.blocked,
      availableStock: stockPos.usable,
      eligibleOpenPoQty,
      lateOpenPoQty,
      openPrQty,
      existingDraftPoQty,
      incomingSupplyQty: totalIncomingSupply,
      safetyStock,
      purchaseRequirement,
      suggestedOrderQty,
      moq: supInfo.moq,
      lotSize: supInfo.lotSize,
      unitPricePkr: supInfo.unitPricePkr,
      estimatedCostPkr,
      supplierId: supInfo.supplier?.id || null,
      supplierName: supInfo.supplier?.name || "Unassigned Supplier",
      paymentTerms: supInfo.supplier?.paymentTerms || "Net 7 Days",
      leadTimeDays: supInfo.leadTimeDays,
      grProcessingDays: safeGrDays,
      requirementDate: reqDate,
      expectedArrivalDate,
      leadTimeFeasible,
      hasException,
      exceptionReason,
      contributions,
      openPoDetails,
      openPrDetails,
      existingDraftPoDetails
    });
  }

  materialAnalysis.sort((a, b) => b.purchaseRequirement - a.purchaseRequirement);

  const materialsToPurchase = materialAnalysis.filter((m) => m.purchaseRequirement > 0);
  const eligibleForDraftPo = materialsToPurchase.filter((m) => !m.hasException);
  const totalFgRequired = fgRequirements.reduce((s, r) => s + r.totalRequired, 0);
  const totalNetFgProduction = fgRequirements.reduce((s, r) => s + r.netFgProduction, 0);
  const totalEstimatedProcurementPkr = eligibleForDraftPo.reduce((s, r) => s + r.estimatedCostPkr, 0);

  const hasActiveDraftPos = (mrpDraftPos || []).some(
    (d) => d.status === "Draft" || d.status === "Submitted for Approval"
  );

  // 6-Step MRP Process Status Pipeline (directly matching the ERP spec)
  const processSteps = [
    {
      step: 1,
      title: "FG Requirement Calculation",
      status: fgRequirements.length > 0 ? "Complete" : "Pending",
      detail: `${fgRequirements.length} dishes · ${totalFgRequired.toLocaleString()} gross units`
    },
    {
      step: 2,
      title: "FG Inventory Check",
      status: fgRequirements.length > 0 ? "Complete" : "Pending",
      detail: `${totalNetFgProduction.toLocaleString()} net units to cook/produce`
    },
    {
      step: 3,
      title: "BOM Explosion",
      status: materialAnalysis.length > 0 ? "Complete" : "Pending",
      detail: `${materialAnalysis.length} consolidated ingredients${includeScrap ? ` (+${safeScrapPct}% scrap)` : ""}`
    },
    {
      step: 4,
      title: "RM Inventory Analysis",
      status: materialAnalysis.length > 0 ? "Complete" : "Pending",
      detail: `Checked ${warehouseScope} + Open POs & PRs`
    },
    {
      step: 5,
      title: "Procurement Calculation",
      status: materialAnalysis.length > 0 ? "Complete" : "Pending",
      detail: `${materialsToPurchase.length} shortage(s)${procurementExceptions.length > 0 ? ` · ${procurementExceptions.length} exception(s)` : ""}`
    },
    {
      step: 6,
      title: "Draft PO Generation",
      status:
        materialsToPurchase.length === 0 && hasActiveDraftPos
          ? "Complete"
          : eligibleForDraftPo.length === 0 && materialsToPurchase.length === 0
          ? "Covered"
          : "Pending",
      detail:
        eligibleForDraftPo.length > 0
          ? `${eligibleForDraftPo.length} item(s) ready for Draft PO`
          : hasActiveDraftPos
          ? "All shortages covered by active Draft POs"
          : "No purchase required"
    }
  ];

  return {
    mrpRunDate,
    horizonEndDate,
    planningHorizonDays: safeHorizon,
    kitchenPlant,
    warehouseScope,
    grProcessingDays: safeGrDays,
    includeScrap,
    defaultScrapPct: safeScrapPct,
    fgRequirements,
    sfgRequirements: Array.from(sfgRequirements.values()),
    materialAnalysis,
    materialsToPurchase,
    eligibleForDraftPo,
    procurementExceptions,
    processSteps,
    summary: {
      fgProductsCount: fgRequirements.length,
      totalFgRequired,
      totalNetFgProduction,
      materialsCheckedCount: materialAnalysis.length,
      materialsToPurchaseCount: materialsToPurchase.length,
      exceptionsCount: procurementExceptions.length,
      leadTimeRiskCount: materialsToPurchase.filter((m) => !m.leadTimeFeasible).length,
      cancelledPlansCount,
      excludedDoubleCountOrders,
      totalEstimatedProcurementPkr
    }
  };
}

/**
 * Step 6: Group eligible shortage materials strictly by Supplier + Kitchen Plant + Currency + Payment Terms
 * and generate Consolidated Multi-Line Draft Purchase Orders (DPO-00101, DPO-00102, ...).
 */
export function buildDraftPurchaseOrdersFromMrp({
  mrpResult,
  existingDraftPos = [],
  currency = "PKR",
  createdBy = "MRP Engine"
}) {
  if (!mrpResult || !Array.isArray(mrpResult.eligibleForDraftPo) || mrpResult.eligibleForDraftPo.length === 0) {
    return {
      createdDraftPos: [],
      exceptions: mrpResult?.procurementExceptions || [],
      skippedDuplicatesCount: 0
    };
  }

  // Find next sequential DPO number
  let maxSeq = 100;
  for (const dpo of existingDraftPos || []) {
    const m = String(dpo.dpoNumber || "").match(/(\d+)$/);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }

  const grouped = new Map();
  let skippedDuplicatesCount = 0;

  for (const row of mrpResult.eligibleForDraftPo) {
    if (row.purchaseRequirement <= 0 || row.suggestedOrderQty <= 0) {
      skippedDuplicatesCount += 1;
      continue;
    }
    const groupKey = `${row.supplierId}::${mrpResult.kitchenPlant}::${currency}::${row.paymentTerms}`;
    if (!grouped.has(groupKey)) {
      grouped.set(groupKey, {
        supplierId: row.supplierId,
        supplierName: row.supplierName,
        kitchenPlant: mrpResult.kitchenPlant,
        currency,
        paymentTerms: row.paymentTerms,
        earliestRequirementDate: row.requirementDate,
        items: []
      });
    }
    const bucket = grouped.get(groupKey);
    if (row.requirementDate < bucket.earliestRequirementDate) {
      bucket.earliestRequirementDate = row.requirementDate;
    }
    bucket.items.push({
      inventoryItemId: row.inventoryItemId,
      sku: row.sku,
      materialName: row.materialName,
      netShortage: row.purchaseRequirement,
      quantity: row.suggestedOrderQty,
      unit: row.unit,
      unitPricePkr: row.unitPricePkr,
      lineTotalPkr: Math.round(row.suggestedOrderQty * row.unitPricePkr),
      leadTimeDays: row.leadTimeDays,
      requirementDate: row.requirementDate,
      expectedArrivalDate: row.expectedArrivalDate,
      leadTimeFeasible: row.leadTimeFeasible
    });
  }

  const nowIso = new Date().toISOString();
  const runId = `MRP-${mrpResult.mrpRunDate.replace(/-/g, "")}-${String(Date.now()).slice(-3)}`;
  const createdDraftPos = [];

  for (const bucket of grouped.values()) {
    maxSeq += 1;
    const dpoNumber = `DPO-${String(maxSeq).padStart(5, "0")}`;
    const estimatedValuePkr = bucket.items.reduce((sum, l) => sum + l.lineTotalPkr, 0);
    createdDraftPos.push({
      id: `dpo-${Date.now()}-${maxSeq}`,
      dpoNumber,
      mrpRunId: runId,
      mrpRunDate: mrpResult.mrpRunDate,
      requirementDate: bucket.earliestRequirementDate,
      kitchenPlant: bucket.kitchenPlant,
      supplierId: bucket.supplierId,
      supplierName: bucket.supplierName,
      currency: bucket.currency,
      paymentTerms: bucket.paymentTerms,
      status: "Draft",
      convertedPoNumber: null,
      createdBy,
      createdAt: nowIso,
      items: bucket.items,
      estimatedValuePkr: Math.round(estimatedValuePkr)
    });
  }

  return {
    createdDraftPos,
    exceptions: mrpResult.procurementExceptions || [],
    skippedDuplicatesCount
  };
}

/**
 * Convert an approved Draft PO into an official multi-line Purchase Order record
 * compatible with PurchasingModule & GRN Receiving.
 */
export function convertDraftPoToOfficialPo(draftPo, existingPurchaseOrders = [], approvedBy = "Admin") {
  const today = new Date().toISOString().slice(0, 10);
  let maxNum = 261300;
  for (const po of existingPurchaseOrders || []) {
    const m = String(po.poNumber || "").match(/(\d+)$/);
    if (m) {
      const val = Number.parseInt(m[1], 10);
      if (val > maxNum) maxNum = val;
    }
  }
  const poNumber = `PO-${maxNum + 1}`;
  const items = (draftPo.items || []).map((line) => ({
    inventoryItemId: line.inventoryItemId,
    materialName: line.materialName,
    orderedQuantity: Number(line.quantity) || 1,
    receivedQuantity: 0,
    deliveryDate: line.requirementDate || draftPo.requirementDate || today,
    unit: line.unit,
    unitPricePkr: Math.round(Number(line.unitPricePkr) || 0),
    netPricePkr: Math.round((Number(line.quantity) || 0) * (Number(line.unitPricePkr) || 0))
  }));
  const first = items[0] || {};
  const totalPkr = items.reduce((s, i) => s + i.netPricePkr, 0);
  const totalQty = items.reduce((s, i) => s + i.orderedQuantity, 0);

  return {
    id: `po-fgmrp-${Date.now()}`,
    poNumber,
    linkedPrNumber: draftPo.dpoNumber,
    mrpRunId: draftPo.mrpRunId,
    kitchenPlant: draftPo.kitchenPlant,
    supplierId: draftPo.supplierId,
    supplierName: draftPo.supplierName,
    inventoryItemId: first.inventoryItemId || "",
    materialName:
      items.length > 1
        ? `${first.materialName} (+${items.length - 1} more)`
        : first.materialName || "Consolidated MRP Items",
    orderedQuantity: roundQty(totalQty, 2),
    receivedQuantity: 0,
    unit: first.unit || "units",
    unitPricePkr: first.unitPricePkr || 0,
    totalPkr: Math.round(totalPkr),
    dispatchDate: today,
    expectedDeliveryDate: draftPo.requirementDate || addDaysToIsoDate(today, 2),
    paymentTerms: draftPo.paymentTerms || "Net 7 Days",
    status: "Sent",
    source: "FG-Based MRP",
    createdBy: approvedBy,
    items
  };
}
