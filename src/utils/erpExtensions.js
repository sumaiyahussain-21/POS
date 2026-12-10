import { calculateReorderPoint, runMrpCalculation } from "./erpLogic.js";

export const ROLE_MODULE_ACCESS = {
  "Owner/Admin": ["dashboard", "pos", "ecommerce", "kitchen", "inventory", "purchasing", "finance", "ai", "system"],
  "Owner & Admin": ["dashboard", "pos", "ecommerce", "kitchen", "inventory", "purchasing", "finance", "ai", "system"],
  "Cashier": ["dashboard", "pos", "ecommerce", "kitchen"],
  "POS Cashier": ["dashboard", "pos", "ecommerce", "kitchen"],
  "Chef": ["dashboard", "kitchen", "inventory", "ai"],
  "Head Chef": ["dashboard", "kitchen", "inventory", "ai"],
  "Storekeeper": ["dashboard", "inventory", "purchasing"],
  "Inventory Officer": ["dashboard", "inventory", "purchasing"]
};

export function normalizeRole(role) {
  if (!role) return "Owner/Admin";
  const lower = role.toLowerCase();
  if (lower.includes("owner") || lower.includes("admin") || lower.includes("manager")) return "Owner/Admin";
  if (lower.includes("cashier") || lower.includes("pos")) return "Cashier";
  if (lower.includes("chef") || lower.includes("kitchen")) return "Chef";
  if (lower.includes("store") || lower.includes("inventory")) return "Storekeeper";
  return "Owner/Admin";
}

export function canRoleAccessModule(role, moduleKey, customRolePermissions) {
  const normalized = normalizeRole(role);
  const canonicalKey = moduleKey === "admin" ? "system" : moduleKey;
  const perms = customRolePermissions?.[normalized] ?? ROLE_MODULE_ACCESS[normalized] ?? ROLE_MODULE_ACCESS["Owner/Admin"];
  return perms.includes(canonicalKey) || perms.includes(moduleKey);
}

export function generateNextTokenNumber(orders) {
  let maxToken = 100;
  for (const o of orders) {
    if (o.tokenNumber) {
      const m = String(o.tokenNumber).match(/(\d+)$/);
      if (m) {
        const val = Number.parseInt(m[1], 10);
        if (val > maxToken) maxToken = val;
      }
    }
  }
  return `T-${maxToken + 1}`;
}

export function validateAndApplyPromoCode(codeInput, arg2, arg3, deliveryFeePkr = 0) {
  const promoCodes = Array.isArray(arg2) ? arg2 : Array.isArray(arg3) ? arg3 : [];
  const subtotalPkr = Array.isArray(arg2) ? Number(arg3) || 0 : Number(arg2) || 0;
  const clean = (codeInput || "").trim().toUpperCase();
  if (!clean) {
    return { valid: false, discountPkr: 0, freeDelivery: false, message: "Enter a promo code.", reason: "Enter a promo code." };
  }
  const promo = promoCodes.find((p) => (p.code || "").toUpperCase() === clean);
  if (!promo) {
    const msg = `Promo code "${clean}" not found.`;
    return { valid: false, discountPkr: 0, freeDelivery: false, message: msg, reason: msg };
  }
  if (promo.active === false) {
    const msg = `Promo code "${clean}" is currently inactive.`;
    return { valid: false, discountPkr: 0, freeDelivery: false, message: msg, reason: msg };
  }
  if (subtotalPkr < (promo.minOrderPkr || 0)) {
    const msg = `Minimum order of PKR ${(promo.minOrderPkr || 0).toLocaleString()} required for ${clean}.`;
    return {
      valid: false,
      discountPkr: 0,
      freeDelivery: false,
      message: msg,
      reason: msg
    };
  }
  const promoType = promo.type || promo.discountType || "Percent";
  if (promoType === "FreeDelivery") {
    return {
      valid: true,
      promo,
      discountPkr: deliveryFeePkr,
      freeDelivery: true,
      message: `${promo.code} applied — Free delivery unlocked!`
    };
  }
  const rawDiscount =
    promoType === "Percent"
      ? Math.round((subtotalPkr * promo.value) / 100)
      : Math.round(promo.value);
  const discountPkr = Math.min(subtotalPkr, Math.max(0, rawDiscount));
  return {
    valid: true,
    promo,
    discountPkr,
    freeDelivery: false,
    message: `${promo.code} applied — Saved PKR ${discountPkr.toLocaleString()}!`
  };
}

export function calculateZoneDeliveryFee(arg1, arg2, arg3 = "Delivery") {
  let zone;
  let subtotalPkr;
  let fulfillmentType;
  if (typeof arg1 === "number") {
    subtotalPkr = arg1;
    fulfillmentType = arg2 || "Delivery";
    zone = arg3 && typeof arg3 === "object" ? arg3 : null;
  } else {
    zone = arg1;
    subtotalPkr = Number(arg2) || 0;
    fulfillmentType = arg3 || "Delivery";
  }
  if (fulfillmentType === "Pickup" || subtotalPkr <= 0) return 0;
  if (!zone) return subtotalPkr >= 1000 ? 0 : 150;
  if (zone.freeAbovePkr && subtotalPkr >= zone.freeAbovePkr) return 0;
  return Math.max(0, Math.round(zone.feePkr ?? zone.deliveryFeePkr ?? 0));
}

export function calculatePosTotals(arg1, arg2 = {}) {
  const opts = Array.isArray(arg1) ? { items: arg1, ...(arg2 || {}) } : arg1 || {};
  const {
    items = [],
    discountPkr = 0,
    deliveryFeePkr = 0,
    taxRatePct = 16,
    taxInclusive = false,
    serviceChargePct = 0,
    loyaltyRedeemPkr = 0
  } = opts;

  const subtotalPkr = items.reduce((sum, item) => {
    const modSum = item.baseName
      ? 0
      : (item.modifiers || []).reduce((ms, m) => ms + (m.pricePkr || 0), 0);
    return sum + (item.pricePkr + modSum) * item.quantity;
  }, 0);
  const safeDiscount = Math.min(subtotalPkr, Math.max(0, Math.round(discountPkr + loyaltyRedeemPkr)));
  const netSubtotalPkr = Math.max(0, subtotalPkr - safeDiscount);
  const serviceChargePkr = Math.round((netSubtotalPkr * Math.max(0, serviceChargePct)) / 100);
  const taxableBase = netSubtotalPkr + serviceChargePkr;
  const taxPkr = taxRatePct > 0
    ? taxInclusive
      ? Math.round(taxableBase - taxableBase / (1 + taxRatePct / 100))
      : Math.round((taxableBase * taxRatePct) / 100)
    : 0;
  const grandTotal = Math.max(
    0,
    Math.round(taxInclusive ? taxableBase + deliveryFeePkr : taxableBase + taxPkr + deliveryFeePkr)
  );

  return {
    subtotalPkr,
    subtotal: subtotalPkr,
    discountPkr: safeDiscount,
    discount: safeDiscount,
    netSubtotalPkr,
    serviceChargePkr,
    taxPkr,
    tax: taxPkr,
    deliveryFeePkr,
    grandTotalPkr: grandTotal,
    grandTotal
  };
}

export function validateSplitPayment(grandTotalPkr, arg2, arg3, arg4) {
  let paymentMethod = arg2;
  let cashAmountPkr = arg3;
  let cardAmountPkr = arg4;
  if (typeof arg2 === "number") {
    paymentMethod = "Split";
    cashAmountPkr = arg2;
    cardAmountPkr = arg3;
  }
  if (paymentMethod === "Cash") {
    const tendered = Number(cashAmountPkr) || grandTotalPkr;
    if (tendered < grandTotalPkr) {
      const msg = "Cash received cannot be less than total payable.";
      return { valid: false, changeDuePkr: 0, error: msg, reason: msg };
    }
    return { valid: true, cashPortion: grandTotalPkr, cardPortion: 0, changeDuePkr: tendered - grandTotalPkr };
  }
  if (paymentMethod === "Card") {
    return { valid: true, cashPortion: 0, cardPortion: grandTotalPkr, changeDuePkr: 0 };
  }
  const cash = Math.max(0, Math.round(Number(cashAmountPkr) || 0));
  const card = Math.max(0, Math.round(Number(cardAmountPkr) || 0));
  if (cash + card !== grandTotalPkr) {
    const msg = `Split payment (Cash PKR ${cash.toLocaleString()} + Card PKR ${card.toLocaleString()}) must equal Total PKR ${grandTotalPkr.toLocaleString()}.`;
    return {
      valid: false,
      changeDuePkr: 0,
      error: msg,
      reason: msg
    };
  }
  return { valid: true, cashPortion: cash, cardPortion: card, changeDuePkr: 0 };
}

export function convertQuantityByUom(quantity, fromLevel, toLevel, rule) {
  if (!rule || !Number.isFinite(quantity)) return 0;
  const pToS = Math.max(0.0001, Number(rule.purchaseToStorageFactor) || 1);
  const sToR = Math.max(0.0001, Number(rule.storageToRecipeFactor) || 1);
  let storageQty = quantity;
  if (fromLevel === "purchase") storageQty = quantity * pToS;
  else if (fromLevel === "recipe") storageQty = quantity / sToR;

  let out = storageQty;
  if (toLevel === "purchase") out = storageQty / pToS;
  else if (toLevel === "recipe") out = storageQty * sToR;
  return Number(out.toFixed(4));
}

export function getKdsStationForItem(menuItem) {
  if (!menuItem) return "Burger Assembly";
  const cat = (menuItem.category || "").toLowerCase();
  const name = (menuItem.name || "").toLowerCase();
  if (cat.includes("beverage") || name.includes("cola") || name.includes("cooler")) return "Cold & Drinks";
  if (cat.includes("fries") || name.includes("strip") || name.includes("fries")) return "Fryer & Grill";
  if (name.includes("grill") || name.includes("zinger")) return "Fryer & Grill";
  return "Burger Assembly";
}

export function getKdsDelayTier(createdAtIso, nowMs = Date.now()) {
  const start = Date.parse(createdAtIso);
  if (Number.isNaN(start)) return { elapsedMins: 0, tier: "on-time", label: "On Time" };
  const elapsedMins = Math.max(0, Math.floor((nowMs - start) / 60000));
  if (elapsedMins >= 14) return { elapsedMins, tier: "delayed", label: "Delayed" };
  if (elapsedMins >= 8) return { elapsedMins, tier: "warning", label: "Rush" };
  return { elapsedMins, tier: "on-time", label: "On Time" };
}

export function deductFefoBatches(batches, inventoryItemId, deductQty) {
  let remainingToDeduct = Math.max(0, Number(deductQty) || 0);
  if (remainingToDeduct <= 0) return batches;

  const eligibleIds = [...batches]
    .filter((b) => b.inventoryItemId === inventoryItemId && b.qualityStatus !== "Quarantined" && b.remainingQuantity > 0)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
    .map((b) => b.id);

  const deductionByBatch = new Map();
  for (const id of eligibleIds) {
    if (remainingToDeduct <= 0) break;
    const batch = batches.find((b) => b.id === id);
    if (!batch) continue;
    const take = Math.min(batch.remainingQuantity, remainingToDeduct);
    deductionByBatch.set(id, take);
    remainingToDeduct = Number((remainingToDeduct - take).toFixed(3));
  }

  return batches.map((b) => {
    const taken = deductionByBatch.get(b.id);
    if (!taken) return b;
    const nextRem = Math.max(0, Number((b.remainingQuantity - taken).toFixed(2)));
    return { ...b, remainingQuantity: nextRem };
  });
}

export function evaluateAutoPoTriggers({
  inventory,
  planningMeta,
  purchaseOrders,
  suppliers,
  supplierMappings,
  autoPoConfig,
  nowIso = new Date().toISOString()
}) {
  if (!autoPoConfig?.enabled) return { createdPos: [], logs: [] };
  const today = nowIso.slice(0, 10);
  const createdPos = [];
  const logs = [];

  for (const item of inventory) {
    const meta = planningMeta?.[item.id];
    const avgDaily = meta?.avgDailyConsumption ?? 5;
    const leadDays = meta?.planningLeadTimeDays ?? item.leadDays ?? 2;
    const safetyBuffer = meta?.safetyBufferValue ?? 1.25;
    const computedRop = calculateReorderPoint(avgDaily, leadDays, safetyBuffer);
    const rop = computedRop > 0 ? computedRop : item.reorderLevel;

    const openIncoming = (purchaseOrders || [])
      .filter(
        (po) =>
          po.inventoryItemId === item.id &&
          ["Draft", "Draft (Pending Approval)", "Approved", "Sent", "Dispatched", "Supplier Confirmed", "Partially Received"].includes(po.status)
      )
      .reduce((s, po) => s + Math.max(0, po.orderedQuantity - po.receivedQuantity), 0);

    const effectiveStock = item.currentStock + openIncoming;
    if (effectiveStock > rop) continue;

    const mapping = (supplierMappings || []).find((m) => m.inventoryItemId === item.id && m.preferred)
      ?? (supplierMappings || []).find((m) => m.inventoryItemId === item.id);
    const supplier = (suppliers || []).find((s) => s.id === (mapping?.supplierId ?? item.supplierId)) ?? suppliers?.[0];
    const safetyFallbackQty = meta?.safetyStock ?? Math.ceil(rop * 0.3);
    const orderQty = Math.max(mapping?.moq ?? meta?.moq ?? item.reorderQuantity ?? 10, Math.ceil(rop - effectiveStock + safetyFallbackQty));
    const unitPrice = mapping?.contractedPricePkr ?? meta?.avgUnitCostPkr ?? item.unitCostEstimatePkr;
    const poNum = `PO-A${(Date.now() + createdPos.length).toString().slice(-5)}`;

    // Support both Global Mode (applyMode === "global") and Granular Per-Material Override Table
    const itemOverrideMode =
      autoPoConfig.applyMode === "per-material"
        ? autoPoConfig.perMaterialModes?.[item.id] ?? autoPoConfig.mode
        : autoPoConfig.mode;
    const isFullAuto =
      itemOverrideMode === "full_auto_dispatch" ||
      itemOverrideMode === "full-auto" ||
      itemOverrideMode === "Automatic Purchase order to Supplier";
    const status = isFullAuto ? "Dispatched" : "Draft (Pending Approval)";
    const etaDate = new Date(Date.parse(nowIso) + (mapping?.leadTimeDays ?? leadDays) * 86400000).toISOString().slice(0, 10);

    createdPos.push({
      id: `po-auto-${Date.now()}-${createdPos.length}`,
      poNumber: poNum,
      linkedPrNumber: "AUTO-ROP",
      supplierId: supplier?.id ?? item.supplierId,
      supplierName: supplier?.name ?? item.supplierName,
      inventoryItemId: item.id,
      materialName: item.name,
      orderedQuantity: orderQty,
      receivedQuantity: 0,
      unit: item.unit,
      unitPricePkr: unitPrice,
      totalPkr: Math.round(orderQty * unitPrice),
      dispatchDate: today,
      expectedDeliveryDate: etaDate,
      paymentTerms: "Net 7 Days",
      status,
      autoGenerated: true,
      dispatchChannel: isFullAuto ? (autoPoConfig.dispatchWhatsApp ? "WhatsApp + PDF" : "Email PDF") : "Awaiting Admin",
      createdBy: isFullAuto ? "Auto-PO (Mode A)" : "Auto-PO (Mode B Draft)",
      items: [
        {
          inventoryItemId: item.id,
          materialName: item.name,
          orderedQuantity: orderQty,
          receivedQuantity: 0,
          unit: item.unit,
          unitPricePkr: unitPrice,
          batchNumber: `BCH-${item.sku || "RM"}-${today.replace(/-/g, "").slice(4)}`
        }
      ]
    });

    logs.push({
      id: `apolog-${Date.now()}-${createdPos.length}`,
      timestamp: nowIso,
      trigger: `Stock ${item.currentStock} ${item.unit} <= ROP ${rop}`,
      mode: itemOverrideMode,
      poNumber: poNum,
      materialName: item.name,
      quantity: orderQty,
      status
    });
  }

  return { createdPos, logs };
}

export function runDateRangeMrp({
  startDate,
  endDate,
  selectedMenuIds,
  selectedMaterialIds,
  dailyDemandByMenu,
  dailyForecastByMenuId,
  menu = [],
  inventory = [],
  purchaseOrders,
  openPos,
  planningMeta = {},
  suppliers = []
}) {
  const demandMap = dailyDemandByMenu || dailyForecastByMenuId || {};
  const poList = purchaseOrders || openPos || [];
  const sMs = Date.parse(startDate);
  const eMs = Date.parse(endDate);
  const daysCount = !Number.isNaN(sMs) && !Number.isNaN(eMs) && eMs >= sMs
    ? Math.max(1, Math.floor((eMs - sMs) / 86400000) + 1)
    : 1;

  const activeMenuSet = new Set(selectedMenuIds && selectedMenuIds.length > 0 ? selectedMenuIds : menu.map((m) => m.id));
  const demands = menu
    .filter((m) => activeMenuSet.has(m.id))
    .map((m) => ({
      menuItemId: m.id,
      plannedUnits: Math.max(0, Math.round((demandMap?.[m.id] ?? 0) * daysCount))
    }))
    .filter((d) => d.plannedUnits > 0);

  let rows = runMrpCalculation(demands, menu, inventory, poList, planningMeta, suppliers);
  if (selectedMaterialIds && selectedMaterialIds.length > 0) {
    const matSet = new Set(selectedMaterialIds);
    rows = rows.filter((r) => matSet.has(r.inventoryItemId));
  }

  // Group consolidated shortages by supplier for direct consolidated PO generation
  const consolidatedBySupplier = new Map();
  for (const row of rows) {
    if (row.netShortage <= 0) continue;
    const key = row.preferredSupplierId;
    const existing = consolidatedBySupplier.get(key) ?? {
      supplierId: row.preferredSupplierId,
      supplierName: row.preferredSupplierName,
      items: [],
      totalCostPkr: 0
    };
    existing.items.push(row);
    existing.totalCostPkr += row.estimatedCostPkr;
    consolidatedBySupplier.set(key, existing);
  }

  return {
    daysCount,
    days: daysCount,
    horizonDays: daysCount,
    rows,
    consolidatedSuppliers: Array.from(consolidatedBySupplier.values())
  };
}

export function computeShiftClosingSummary(shift, ordersOrCash, maybeCountedCash) {
  let cashSalesPkr = shift?.cashSalesPkr || 0;
  let cardSalesPkr = shift?.cardSalesPkr || 0;
  const splitCashPkr = shift?.splitCashPkr || 0;
  const splitCardPkr = shift?.splitCardPkr || 0;
  let actualCashInput = ordersOrCash;

  if (Array.isArray(ordersOrCash)) {
    actualCashInput = maybeCountedCash;
    const shiftStart = shift?.openedAt ? new Date(shift.openedAt).getTime() : 0;
    const liveShiftOrders = ordersOrCash.filter((o) => {
      if (o.status === "Cancelled") return false;
      const ts = o.createdAt ? new Date(o.createdAt).getTime() : 0;
      return ts >= shiftStart;
    });
    if (liveShiftOrders.length > 0 && cashSalesPkr === 0 && cardSalesPkr === 0) {
      for (const o of liveShiftOrders) {
        if (o.paymentMethod === "Card") cardSalesPkr += o.totalPkr || 0;
        else if (o.paymentMethod === "Split") {
          cashSalesPkr += o.splitCashPkr || Math.round((o.totalPkr || 0) / 2);
          cardSalesPkr += o.splitCardPkr || Math.round((o.totalPkr || 0) / 2);
        } else {
          cashSalesPkr += o.totalPkr || 0;
        }
      }
    }
  }

  const expectedCashPkr = Math.round((shift?.openingFloatPkr || 0) + cashSalesPkr + splitCashPkr);
  const totalCardPkr = Math.round(cardSalesPkr + splitCardPkr);
  const totalSalesPkr = Math.round(cashSalesPkr + cardSalesPkr + splitCashPkr + splitCardPkr);
  const counted =
    actualCashInput === null || actualCashInput === undefined || actualCashInput === ""
      ? expectedCashPkr
      : Math.max(0, Math.round(Number(actualCashInput) || 0));
  const cashVariancePkr = counted - expectedCashPkr;
  return {
    expectedCashPkr,
    expectedCashInDrawerPkr: expectedCashPkr,
    actualCashPkr: counted,
    countedCashPkr: counted,
    cashVariancePkr,
    variancePkr: cashVariancePkr,
    cashSalesPkr: Math.round(cashSalesPkr + splitCashPkr),
    cardSalesPkr: totalCardPkr,
    totalCardPkr,
    totalSalesPkr,
    grossSalesPkr: totalSalesPkr,
    hasVarianceAlert: Math.abs(cashVariancePkr) >= 100
  };
}

export function computeStockTakeVariances(inventory, planningMeta, countedById) {
  return inventory.map((item) => {
    const systemQty = item.currentStock;
    const rawCount = countedById[item.id];
    const countedQty = rawCount !== undefined && rawCount !== "" ? Math.max(0, Number(rawCount)) : systemQty;
    const varianceQty = Number((countedQty - systemQty).toFixed(2));
    const unitCost = planningMeta?.[item.id]?.avgUnitCostPkr ?? item.unitCostEstimatePkr;
    const varianceValuePkr = Math.round(varianceQty * unitCost);
    return {
      inventoryItemId: item.id,
      sku: item.sku,
      name: item.name,
      unit: item.unit,
      location: planningMeta?.[item.id]?.storageLocation ?? "Dry Store",
      systemQty,
      countedQty,
      varianceQty,
      unitCost,
      varianceValuePkr
    };
  });
}

export function computeSalesAnalytics(orders, menu, inventory, erpOrPlanningMeta) {
  const safeOrders = (Array.isArray(orders) ? orders : []).filter((o) => o.status !== "Cancelled");
  const safeMenu = Array.isArray(menu) ? menu : [];
  const safeInventory = Array.isArray(inventory) ? inventory : [];
  const planningMeta = erpOrPlanningMeta?.planningMeta ?? erpOrPlanningMeta ?? {};
  const invMap = new Map(safeInventory.map((i) => [i.id, i]));

  const byDish = new Map();
  for (const m of safeMenu) {
    let unitRecipeCost = 0;
    for (const req of m.recipe || []) {
      const inv = invMap.get(req.inventoryItemId);
      if (!inv) continue;
      const unitCost = planningMeta?.[inv.id]?.avgUnitCostPkr ?? inv.unitCostEstimatePkr;
      unitRecipeCost += req.quantity * unitCost;
    }
    const marginPct =
      m.pricePkr > 0 ? Math.max(0, Math.round(((m.pricePkr - unitRecipeCost) / m.pricePkr) * 100)) : 0;
    byDish.set(m.id, {
      id: m.id,
      menuItemId: m.id,
      name: m.name,
      category: m.category,
      pricePkr: m.pricePkr,
      unitCostPkr: Math.round(unitRecipeCost),
      marginPct,
      qtySold: 0,
      unitsSold: 0,
      revenuePkr: 0
    });
  }

  const byChannel = { "Dine-In": 0, Takeaway: 0, Online: 0 };
  for (const o of safeOrders) {
    if (o.source === "Website") byChannel.Online += 1;
    else if (o.source?.toLowerCase().includes("dine")) byChannel["Dine-In"] += 1;
    else byChannel.Takeaway += 1;

    for (const line of o.items || []) {
      const entry = byDish.get(line.menuItemId);
      if (entry) {
        entry.qtySold += line.quantity;
        entry.unitsSold += line.quantity;
        entry.revenuePkr += line.pricePkr * line.quantity;
      }
    }
  }
  const ranked = Array.from(byDish.values()).sort((a, b) => b.qtySold - a.qtySold);
  const topSellers = ranked.slice(0, 6);
  const slowMovers = [...ranked].sort((a, b) => a.qtySold - b.qtySold).slice(0, 6);

  const totalWastageCostPkr = erpOrPlanningMeta?.wastageCostTotalPkr || 0;
  const grossSalesPkr = safeOrders.reduce((s, o) => s + (o.totalPkr || 0), 0);
  let theoreticalFoodCostPkr = 0;
  for (const o of safeOrders) {
    for (const line of o.items || []) {
      const m = safeMenu.find((x) => x.id === line.menuItemId);
      if (!m) continue;
      for (const req of m.recipe || []) {
        const inv = invMap.get(req.inventoryItemId);
        if (!inv) continue;
        const unitCost = planningMeta?.[inv.id]?.avgUnitCostPkr ?? inv.unitCostEstimatePkr;
        theoreticalFoodCostPkr += req.quantity * unitCost * line.quantity;
      }
    }
  }
  theoreticalFoodCostPkr = Math.round(theoreticalFoodCostPkr);
  const foodCostPct = grossSalesPkr > 0 ? Number(((theoreticalFoodCostPkr / grossSalesPkr) * 100).toFixed(1)) : 0;

  return {
    byChannel,
    topSellers,
    slowMovers,
    menuProfitability: [...ranked].sort((a, b) => b.marginPct - a.marginPct),
    grossSalesPkr,
    totalRevenuePkr: grossSalesPkr,
    orderCount: safeOrders.length,
    theoreticalFoodCostPkr,
    foodCostPct,
    liveFoodCostPct: foodCostPct,
    totalWastageCostPkr
  };
}

export function buildSystemAlerts(stateOrOpts, maybeErp) {
  const isTwoArg = Boolean(maybeErp);
  const inventory = isTwoArg ? stateOrOpts?.inventory || [] : stateOrOpts?.inventory || [];
  const batches = isTwoArg ? maybeErp?.batches || [] : stateOrOpts?.batches || [];
  const purchaseOrders = isTwoArg ? maybeErp?.purchaseOrders || [] : stateOrOpts?.purchaseOrders || [];
  const shifts = isTwoArg ? maybeErp?.shifts || [] : stateOrOpts?.shifts || [];
  const invoices = isTwoArg ? maybeErp?.invoices || [] : stateOrOpts?.invoices || [];
  const dismissedIds = isTwoArg ? maybeErp?.dismissedAlertIds || [] : stateOrOpts?.dismissedIds || [];

  const alerts = [];
  const dismissed = new Set(dismissedIds);

  // 1. Low Stock & Out of Stock
  for (const item of inventory) {
    if (item.currentStock <= item.reorderLevel) {
      const id = `alert-stock-${item.id}`;
      alerts.push({
        id,
        category: "Low Stock",
        severity: item.currentStock <= 0 ? "critical" : "warning",
        title: item.currentStock <= 0 ? `${item.name} is OUT OF STOCK` : `${item.name} below Reorder Point`,
        detail: `Current: ${item.currentStock} ${item.unit} (Reorder level: ${item.reorderLevel} ${item.unit}) · Supplier: ${item.supplierName}`,
        targetTab: "purchase-orders",
        targetScreen: "purchase-orders",
        relatedId: item.id,
        targetId: item.id,
        dismissed: dismissed.has(id)
      });
    }
  }

  // 2. Expiry Warnings (FEFO Batches)
  for (const b of batches) {
    if (b.qualityStatus === "Near Expiry" || b.qualityStatus === "Expired") {
      const id = `alert-exp-${b.id}`;
      alerts.push({
        id,
        category: "Expiry Warning",
        severity: b.qualityStatus === "Expired" ? "critical" : "warning",
        title: `Batch ${b.batchNumber} (${b.materialName}) — ${b.qualityStatus}`,
        detail: `${b.remainingQuantity} ${b.unit} in ${b.storageLocation} · Expires ${b.expiryDate}`,
        targetTab: "batch-expiry",
        targetScreen: "batch-expiry",
        relatedId: b.id,
        targetId: b.id,
        dismissed: dismissed.has(id)
      });
    }
  }

  // 3. Pending PO Approvals (Draft Auto-POs)
  for (const po of purchaseOrders) {
    if (po.status === "Draft" || po.status === "Draft (Pending Approval)") {
      const id = `alert-po-${po.id}`;
      alerts.push({
        id,
        category: "Pending PO Approval",
        severity: "info",
        title: `${po.poNumber} awaits Admin Approval (${po.materialName})`,
        detail: `${po.orderedQuantity} ${po.unit} from ${po.supplierName} · Est. PKR ${(po.totalPkr || 0).toLocaleString()}`,
        targetTab: "purchase-orders",
        targetScreen: "purchase-orders",
        relatedId: po.id,
        targetId: po.id,
        dismissed: dismissed.has(id)
      });
    }
  }

  // 4. Shift Cash Variance Alerts
  for (const shift of shifts) {
    const variance = shift.variancePkr ?? shift.cashVariancePkr ?? 0;
    const counted = shift.countedCashPkr ?? shift.actualCashPkr ?? 0;
    if (shift.status === "Closed" && Math.abs(variance) >= 100) {
      const id = `alert-shift-${shift.id}`;
      alerts.push({
        id,
        category: "Shift Cash Variance",
        severity: "critical",
        title: `Shift ${shift.shiftNumber} Cash Variance: PKR ${variance.toLocaleString()}`,
        detail: `Cashier: ${shift.cashierName} · Expected PKR ${(shift.expectedCashPkr || 0).toLocaleString()} vs Counted PKR ${counted.toLocaleString()}`,
        targetTab: "shift-zreport",
        targetScreen: "shift-zreport",
        relatedId: shift.id,
        targetId: shift.id,
        dismissed: dismissed.has(id)
      });
    }
  }

  // 5. 3-Way Match Exceptions
  for (const inv of invoices) {
    if (inv.matchStatus === "Exception") {
      const id = `alert-inv-${inv.id}`;
      alerts.push({
        id,
        category: "3-Way Match Exception",
        severity: "warning",
        title: `Invoice ${inv.invoiceNumber} mismatch (${inv.supplierName})`,
        detail: inv.exceptionReason || "Quantity or unit price variance vs PO/GRN",
        targetTab: "supplier-bills",
        targetScreen: "supplier-bills",
        relatedId: inv.id,
        targetId: inv.id,
        dismissed: dismissed.has(id)
      });
    }
  }

  return isTwoArg ? alerts : alerts.filter((a) => !a.dismissed);
}
