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

export function isAutomaticProcurementType(type) {
  const normalized = String(type || "").trim().toLowerCase();
  return (
    normalized === "automatic purchasing" ||
    normalized === "automatic purchase order to supplier" ||
    normalized === "full_auto_dispatch" ||
    normalized === "full-auto"
  );
}

export function isDraftProcurementType(type) {
  const normalized = String(type || "").trim().toLowerCase();
  return (
    normalized === "draft purchasing (draft po)" ||
    normalized === "draft purchasing" ||
    normalized === "draft po" ||
    normalized === "draft_approval"
  );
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
  if (!autoPoConfig?.enabled) return { createdPos: [], logs: [], dispatchNotifications: [] };
  const today = nowIso.slice(0, 10);
  const createdPos = [];
  const logs = [];
  const dispatchNotifications = [];

  for (const item of inventory) {
    const meta = planningMeta?.[item.id];
    const avgDaily = meta?.avgDailyConsumption ?? 5;
    const leadDays = meta?.planningLeadTimeDays ?? item.leadDays ?? 2;
    const safetyBuffer = meta?.safetyBufferValue ?? 1.25;
    const computedRop = calculateReorderPoint(avgDaily, leadDays, safetyBuffer);
    const hasOverrideRop =
      meta?.reorderPointOverride !== undefined &&
      meta?.reorderPointOverride !== null &&
      Number(meta.reorderPointOverride) > 0;
    const rop = hasOverrideRop
      ? Number(meta.reorderPointOverride)
      : computedRop > 0
        ? computedRop
        : item.reorderLevel;

    const openIncoming = (purchaseOrders || [])
      .filter(
        (po) =>
          po.inventoryItemId === item.id &&
          ["Draft", "Draft (Pending Approval)", "Approved", "Sent", "Dispatched", "Supplier Confirmed", "Partially Received"].includes(po.status)
      )
      .reduce((s, po) => s + Math.max(0, po.orderedQuantity - po.receivedQuantity), 0);

    const effectiveStock = item.currentStock + openIncoming;
    if (effectiveStock > rop) continue;

    const explicitSupplierId = meta?.autoPoSupplierId || item.supplierId || null;
    const mapping =
      (explicitSupplierId
        ? (supplierMappings || []).find(
            (m) => m.inventoryItemId === item.id && m.supplierId === explicitSupplierId
          )
        : null) ??
      (supplierMappings || []).find((m) => m.inventoryItemId === item.id && m.preferred) ??
      (supplierMappings || []).find((m) => m.inventoryItemId === item.id);
    const supplier =
      (explicitSupplierId ? (suppliers || []).find((s) => s.id === explicitSupplierId) : null) ??
      (suppliers || []).find((s) => s.id === (mapping?.supplierId ?? item.supplierId)) ??
      suppliers?.[0];
    const safetyFallbackQty = meta?.safetyStock ?? Math.ceil(rop * 0.3);
    const orderQty = Math.max(
      mapping?.moq ?? meta?.moq ?? item.reorderQuantity ?? 10,
      Math.ceil(rop - effectiveStock + safetyFallbackQty)
    );
    const unitPrice = mapping?.contractedPricePkr ?? meta?.avgUnitCostPkr ?? item.unitCostEstimatePkr;
    const poNum = `PO-A${(Date.now() + createdPos.length).toString().slice(-5)}`;

    // Support explicit material procurementType, Per-Material Override Table, and Global Mode
    const metaProcurementMode = isAutomaticProcurementType(meta?.procurementType)
      ? "full_auto_dispatch"
      : isDraftProcurementType(meta?.procurementType)
        ? "draft_approval"
        : null;
    const itemOverrideMode =
      metaProcurementMode ??
      (autoPoConfig.applyMode === "per-material"
        ? autoPoConfig.perMaterialModes?.[item.id] ?? autoPoConfig.mode
        : autoPoConfig.mode);
    const isFullAuto = isAutomaticProcurementType(itemOverrideMode);
    const status = isFullAuto ? "Dispatched" : "Draft (Pending Approval)";
    const etaDate = new Date(Date.parse(nowIso) + (mapping?.leadTimeDays ?? leadDays) * 86400000).toISOString().slice(0, 10);
    const totalPkr = Math.round(orderQty * unitPrice);
    const supplierPhone = supplier?.whatsappNumber || supplier?.phoneNumber || "";
    const supplierEmail = supplier?.email || "";
    const cleanPhone = supplierPhone.replace(/[^\d]/g, "");
    const dispatchMsg = `Assalam-o-Alaikum ${supplier?.name || "Supplier"}! Auto Purchase Order ${poNum} from BiteFlow Burgers:\n- ${item.name}: ${orderQty} ${item.unit}\n- Expected Delivery: ${etaDate}\n- Estimated Total: PKR ${totalPkr.toLocaleString()}\nPlease confirm dispatch.`;
    const whatsappUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(dispatchMsg)}`
      : "";
    const mailtoUrl = `mailto:${supplierEmail}?subject=${encodeURIComponent(
      `BiteFlow Burgers Auto Purchase Order ${poNum} — ${item.name}`
    )}&body=${encodeURIComponent(dispatchMsg)}`;

    createdPos.push({
      id: `po-auto-${Date.now()}-${createdPos.length}`,
      poNumber: poNum,
      linkedPrNumber: "AUTO-ROP",
      supplierId: supplier?.id ?? item.supplierId,
      supplierName: supplier?.name ?? meta?.autoPoSupplierName ?? item.supplierName,
      supplierWhatsapp: supplierPhone,
      supplierEmail,
      inventoryItemId: item.id,
      materialName: item.name,
      orderedQuantity: orderQty,
      receivedQuantity: 0,
      unit: item.unit,
      unitPricePkr: unitPrice,
      totalPkr,
      dispatchDate: today,
      expectedDeliveryDate: etaDate,
      paymentTerms: "Net 7 Days",
      status,
      autoGenerated: true,
      autoDispatched: isFullAuto,
      procurementType: isFullAuto ? "Automatic Purchasing" : "Draft Purchasing (Draft PO)",
      dispatchChannel: isFullAuto
        ? autoPoConfig.dispatchWhatsApp !== false
          ? "WhatsApp & Email (Auto-Sent)"
          : "Email (Auto-Sent)"
        : "Draft Only — Not Auto-Sent",
      whatsappUrl: isFullAuto ? whatsappUrl : "",
      mailtoUrl: isFullAuto ? mailtoUrl : "",
      createdBy: isFullAuto ? "Auto-PO (Automatic Purchasing)" : "Auto-PO (Draft Purchasing)",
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

    if (isFullAuto) {
      dispatchNotifications.push({
        id: `sup-po-notif-${Date.now()}-${createdPos.length}`,
        timestamp: nowIso,
        type: "auto_po_dispatch",
        poNumber: poNum,
        inventoryItemId: item.id,
        materialName: item.name,
        supplierId: supplier?.id ?? item.supplierId ?? "",
        supplierName: supplier?.name ?? meta?.autoPoSupplierName ?? item.supplierName ?? "Supplier",
        supplierContact: supplierPhone || "N/A",
        supplierEmail: supplierEmail || "N/A",
        channel: autoPoConfig.dispatchWhatsApp !== false ? "WhatsApp & Email" : "Email",
        status: "Auto-Dispatched",
        whatsappUrl,
        mailtoUrl,
        message: `Auto-PO ${poNum} generated & sent for ${item.name} (${orderQty} ${item.unit}, stock ${item.currentStock} <= ROP ${rop}).`
      });
    }

    logs.push({
      id: `apolog-${Date.now()}-${createdPos.length}`,
      timestamp: nowIso,
      trigger: `Stock ${item.currentStock} ${item.unit} <= ROP ${rop}`,
      mode: itemOverrideMode,
      poNumber: poNum,
      materialName: item.name,
      supplierName: supplier?.name ?? meta?.autoPoSupplierName ?? item.supplierName ?? "",
      quantity: orderQty,
      status
    });
  }

  return { createdPos, logs, dispatchNotifications };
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

export function syncMaterialEntryToInventoryAndAutoPo({
  entry,
  inventory = [],
  suppliers = [],
  erp = {},
  nowIso = new Date().toISOString()
}) {
  const matchedSupplier =
    (entry.supplierId ? suppliers.find((s) => s.id === entry.supplierId) : null) ||
    (entry.supplierName
      ? suppliers.find((s) => s.name.trim().toLowerCase() === String(entry.supplierName).trim().toLowerCase())
      : null) ||
    null;

  const isAutoPo = isAutomaticProcurementType(entry.procurementType);
  const rop = Number.isFinite(Number(entry.reorderPoint)) ? Number(entry.reorderPoint) : 10;
  const lead = Math.max(1, Math.round(Number(entry.leadDays) || 2));
  const qty = Number(entry.quantity) || 0;
  const unitCost = qty > 0 && Number(entry.netPricePkr) > 0
    ? Math.max(1, Math.round(Number(entry.netPricePkr) / qty))
    : 450;

  const existingInv = inventory.find(
    (inv) =>
      (entry.inventoryItemId && inv.id === entry.inventoryItemId) ||
      inv.name.trim().toLowerCase() === String(entry.material || "").trim().toLowerCase()
  );

  let syncedInvItem;
  let nextInventory;
  let nextLocationBreakdown;
  if (existingInv) {
    const prevBreakdown = erp.planningMeta?.[existingInv.id]?.locationBreakdown || {
      "Dry Store": existingInv.currentStock,
      "Cold Storage": 0,
      "Kitchen Line": 0
    };
    const nextStock = Number(((Number(existingInv.currentStock) || 0) + (qty > 0 ? qty : 0)).toFixed(2));
    nextLocationBreakdown = {
      ...prevBreakdown,
      "Dry Store": Number(((Number(prevBreakdown["Dry Store"]) || 0) + (qty > 0 ? qty : 0)).toFixed(2))
    };
    syncedInvItem = {
      ...existingInv,
      name: entry.material || existingInv.name,
      currentStock: nextStock,
      unit: entry.unit || existingInv.unit,
      reorderLevel: rop,
      reorderQuantity: Math.max(existingInv.reorderQuantity || 10, Math.round(rop * 2)),
      leadDays: lead,
      procurementType: entry.procurementType,
      supplierId: matchedSupplier?.id || entry.supplierId || existingInv.supplierId,
      supplierName: matchedSupplier?.name || entry.supplierName || existingInv.supplierName,
      unitCostEstimatePkr: unitCost || existingInv.unitCostEstimatePkr,
      lastUpdated: nowIso
    };
    nextInventory = inventory.map((inv) => (inv.id === existingInv.id ? syncedInvItem : inv));
  } else {
    nextLocationBreakdown = {
      "Dry Store": Number(qty.toFixed(2)),
      "Cold Storage": 0,
      "Kitchen Line": 0
    };
    syncedInvItem = {
      id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      sku: `RM-${String(inventory.length + 1).padStart(3, "0")}`,
      name: entry.material,
      currentStock: Number(qty.toFixed(2)),
      unit: entry.unit || "kg",
      reorderLevel: rop,
      reorderQuantity: Math.max(10, Math.round(rop * 2)),
      leadDays: lead,
      procurementType: entry.procurementType,
      supplierId: matchedSupplier?.id || entry.supplierId || "",
      supplierName: matchedSupplier?.name || entry.supplierName || "Unassigned Supplier",
      unitCostEstimatePkr: unitCost,
      lastUpdated: nowIso
    };
    nextInventory = [syncedInvItem, ...inventory];
  }

  const avgDaily = Math.max(1, Number((Math.max(1, rop) / (lead * 1.25)).toFixed(2)));
  const prevMeta = erp.planningMeta?.[syncedInvItem.id] || {};
  const nextPlanningMeta = {
    ...(erp.planningMeta || {}),
    [syncedInvItem.id]: {
      ...prevMeta,
      inventoryItemId: syncedInvItem.id,
      avgUnitCostPkr: syncedInvItem.unitCostEstimatePkr,
      avgDailyConsumption: prevMeta.avgDailyConsumption ?? avgDaily,
      planningLeadTimeDays: lead,
      safetyBufferValue: prevMeta.safetyBufferValue ?? 1.25,
      safetyStock: Math.round(rop * 0.4),
      reorderPointOverride: rop,
      moq: syncedInvItem.reorderQuantity,
      reservedStock: prevMeta.reservedStock ?? 0,
      blockedStock: prevMeta.blockedStock ?? 0,
      procurementType: entry.procurementType,
      autoPoSupplierId: syncedInvItem.supplierId,
      autoPoSupplierName: syncedInvItem.supplierName,
      storageLocation: prevMeta.storageLocation || "Dry Store",
      locationBreakdown: nextLocationBreakdown
    }
  };

  let nextSupplierMappings = Array.isArray(erp.supplierMappings) ? [...erp.supplierMappings] : [];
  if (syncedInvItem.supplierId) {
    const existingMapIdx = nextSupplierMappings.findIndex(
      (m) => m.inventoryItemId === syncedInvItem.id && m.supplierId === syncedInvItem.supplierId
    );
    if (existingMapIdx >= 0) {
      nextSupplierMappings[existingMapIdx] = {
        ...nextSupplierMappings[existingMapIdx],
        contractedPricePkr: syncedInvItem.unitCostEstimatePkr,
        leadTimeDays: lead,
        preferred: true
      };
    } else {
      nextSupplierMappings = [
        {
          id: `smap-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          inventoryItemId: syncedInvItem.id,
          supplierId: syncedInvItem.supplierId,
          contractedPricePkr: syncedInvItem.unitCostEstimatePkr,
          leadTimeDays: lead,
          moq: syncedInvItem.reorderQuantity,
          preferred: true
        },
        ...nextSupplierMappings
      ];
    }
  }

  const nextAutoPoConfig = {
    enabled: true,
    mode: "draft_approval",
    dispatchWhatsApp: true,
    ...(erp.autoPoConfig || {}),
    applyMode: "per-material",
    perMaterialModes: {
      ...(erp.autoPoConfig?.perMaterialModes || {}),
      [syncedInvItem.id]: isAutoPo ? "full_auto_dispatch" : "draft_approval"
    }
  };

  const triggerOut = evaluateAutoPoTriggers({
    inventory: [syncedInvItem],
    planningMeta: nextPlanningMeta,
    purchaseOrders: erp.purchaseOrders || [],
    suppliers,
    supplierMappings: nextSupplierMappings,
    autoPoConfig: nextAutoPoConfig,
    nowIso
  });

  const triggeredPos = triggerOut.createdPos || [];
  const dispatchNotifications = triggerOut.dispatchNotifications || [];
  const nextExecutionLog =
    triggeredPos.length > 0
      ? [
          ...triggeredPos.map((p) => ({
            id: `log-${Date.now()}-${p.id}`,
            poNumber: p.poNumber,
            summary: `${p.materialName} (${p.orderedQuantity} ${p.unit}) → ${p.supplierName} [${p.status}]`,
            timestamp: nowIso
          })),
          ...(nextAutoPoConfig.executionLog || [])
        ].slice(0, 25)
      : nextAutoPoConfig.executionLog || [];

  const linkedEntry = {
    ...entry,
    inventoryItemId: syncedInvItem.id,
    supplierId: syncedInvItem.supplierId,
    supplierName: syncedInvItem.supplierName
  };

  const nextErp = {
    ...erp,
    planningMeta: nextPlanningMeta,
    supplierMappings: nextSupplierMappings,
    purchaseOrders: [...triggeredPos, ...(erp.purchaseOrders || [])],
    supplierNotifications: [...dispatchNotifications, ...(erp.supplierNotifications || [])],
    autoPoConfig: {
      ...nextAutoPoConfig,
      lastRunAt: triggeredPos.length > 0 ? nowIso : nextAutoPoConfig.lastRunAt,
      executionLog: nextExecutionLog
    }
  };

  return {
    entry: linkedEntry,
    inventoryItem: syncedInvItem,
    inventory: nextInventory,
    erp: nextErp,
    triggeredPos,
    dispatchNotifications
  };
}

export function syncMaterialEntriesBatchToStockMaster({
  entries = [],
  inventory = [],
  suppliers = [],
  erp = {},
  nowIso = new Date().toISOString()
}) {
  let currentInventory = Array.isArray(inventory) ? inventory : [];
  let currentErp = erp || {};
  const linkedEntries = [];
  const triggeredPos = [];
  const dispatchNotifications = [];

  for (const entry of entries) {
    const out = syncMaterialEntryToInventoryAndAutoPo({
      entry,
      inventory: currentInventory,
      suppliers,
      erp: currentErp,
      nowIso
    });
    currentInventory = out.inventory;
    currentErp = out.erp;
    linkedEntries.push(out.entry);
    if (out.triggeredPos?.length) triggeredPos.push(...out.triggeredPos);
    if (out.dispatchNotifications?.length) dispatchNotifications.push(...out.dispatchNotifications);
  }

  return {
    entries: linkedEntries,
    inventory: currentInventory,
    erp: currentErp,
    triggeredPos,
    dispatchNotifications
  };
}

export function buildMrpBreakdownBuckets(materialRows = [], allInventory = []) {
  const rows = Array.isArray(materialRows) ? materialRows : [];
  const analyzedIds = new Set();

  const itemsRequired = [];
  const itemsAvailable = [];
  const itemsUsed = [];
  const itemsShort = [];
  const itemsNotUsed = [];

  for (const row of rows) {
    const id = row.inventoryItemId || row.id;
    if (id) analyzedIds.add(id);
    const name = row.materialName || row.name || id || "Material";
    const unit = row.unit || "units";
    const gross = Number(row.grossRequired ?? row.grossRequirement ?? 0) || 0;
    const avail = Number(row.availableStock ?? row.onHandStock ?? 0) || 0;
    const shortage = Number(row.purchaseRequirement ?? row.netShortage ?? 0) || 0;
    const suggestedQty = Number(row.suggestedOrderQty ?? shortage) || 0;
    const usedQty = Number(Math.min(gross, Math.max(0, avail)).toFixed(2));
    const remainingQty = Number(Math.max(0, avail - gross).toFixed(2));

    if (gross > 0) {
      itemsRequired.push({
        inventoryItemId: id,
        materialName: name,
        unit,
        quantity: Number(gross.toFixed(2)),
        supplierId: row.supplierId || row.preferredSupplierId || "",
        supplierName: row.supplierName || row.preferredSupplierName || "Unassigned Supplier",
        unitPricePkr: Number(row.unitPricePkr ?? row.estimatedUnitCostPkr ?? 0) || 0
      });
    }

    if (avail > 0) {
      itemsAvailable.push({
        inventoryItemId: id,
        materialName: name,
        unit,
        quantity: Number(avail.toFixed(2))
      });
    }

    if (usedQty > 0) {
      itemsUsed.push({
        inventoryItemId: id,
        materialName: name,
        unit,
        quantity: usedQty
      });
    }

    if (shortage > 0) {
      itemsShort.push({
        inventoryItemId: id,
        materialName: name,
        unit,
        quantity: Number(shortage.toFixed(2)),
        suggestedOrderQty: suggestedQty > 0 ? suggestedQty : Math.ceil(shortage),
        supplierId: row.supplierId || row.preferredSupplierId || "",
        supplierName: row.supplierName || row.preferredSupplierName || "Unassigned Supplier",
        unitPricePkr: Number(row.unitPricePkr ?? row.estimatedUnitCostPkr ?? 0) || 0,
        estimatedCostPkr: Number(row.estimatedCostPkr || 0) || 0,
        requirementDate: row.requirementDate || ""
      });
    } else if (avail > 0 && remainingQty > 0 && gross === 0) {
      itemsNotUsed.push({
        inventoryItemId: id,
        materialName: name,
        unit,
        quantity: remainingQty,
        reason: "Not required in current MRP run"
      });
    }
  }

  for (const inv of allInventory || []) {
    if (analyzedIds.has(inv.id)) continue;
    itemsNotUsed.push({
      inventoryItemId: inv.id,
      materialName: inv.name,
      unit: inv.unit || "units",
      quantity: Number((inv.currentStock || 0).toFixed(2)),
      reason: "Not used in current MRP run"
    });
  }

  return {
    itemsRequired,
    itemsAvailable,
    itemsUsed,
    itemsShort,
    itemsNotUsed
  };
}

export function getPendingDraftPurchasesSummary(erp = {}) {
  const purchaseOrders = Array.isArray(erp?.purchaseOrders) ? erp.purchaseOrders : [];
  const mrpDraftPos = Array.isArray(erp?.mrpDraftPos) ? erp.mrpDraftPos : [];

  const pendingPos = purchaseOrders.filter((po) => {
    const st = String(po?.status || "").trim().toLowerCase();
    return st === "draft" || st === "draft (pending approval)" || st === "submitted for approval";
  });

  const pendingMrpDrafts = mrpDraftPos.filter((dpo) => {
    const st = String(dpo?.status || "").trim().toLowerCase();
    return st === "draft" || st === "submitted for approval";
  });

  const poValue = pendingPos.reduce((s, p) => s + (Number(p.totalPkr) || 0), 0);
  const dpoValue = pendingMrpDrafts.reduce((s, d) => s + (Number(d.estimatedValuePkr) || 0), 0);

  return {
    totalCount: pendingPos.length + pendingMrpDrafts.length,
    poCount: pendingPos.length,
    mrpDraftPoCount: pendingMrpDrafts.length,
    poNumbers: pendingPos.map((p) => p.poNumber).filter(Boolean),
    dpoNumbers: pendingMrpDrafts.map((d) => d.dpoNumber).filter(Boolean),
    totalEstimatedPkr: Math.round(poValue + dpoValue),
    previewItems: [
      ...pendingPos.slice(0, 3).map((p) => `${p.poNumber} · ${p.materialName || p.supplierName}`),
      ...pendingMrpDrafts.slice(0, 3).map((d) => `${d.dpoNumber} · ${d.supplierName}`)
    ].slice(0, 4)
  };
}

export function generateUniqueInvoiceNumber(existingInvoices = [], prefix = "INV-V") {
  const existingSet = new Set(
    (Array.isArray(existingInvoices) ? existingInvoices : [])
      .map((inv) => String(inv?.invoiceNumber || "").trim().toUpperCase())
      .filter(Boolean)
  );
  let maxNum = 1000;
  for (const numStr of existingSet) {
    if (numStr.startsWith(prefix.toUpperCase())) {
      const tail = numStr.slice(prefix.length).replace(/[^\d]/g, "");
      const parsed = Number.parseInt(tail, 10);
      if (Number.isFinite(parsed) && parsed > maxNum && parsed < 999999) {
        maxNum = parsed;
      }
    }
  }
  let candidateNum = maxNum + 1;
  let candidate = `${prefix}${candidateNum}`;
  while (existingSet.has(candidate.toUpperCase())) {
    candidateNum += 1;
    candidate = `${prefix}${candidateNum}`;
  }
  return candidate;
}

export function extractPoInvoiceAutofill(po, defaultTaxPct = 16) {
  if (!po) {
    return {
      poId: "",
      poNumber: "",
      supplierId: "",
      supplierName: "",
      materialName: "",
      items: [],
      qty: 0,
      unit: "units",
      unitRatePkr: 0,
      netPricePkr: 0,
      taxPct: defaultTaxPct,
      taxPkr: 0,
      totalPricePkr: 0
    };
  }

  const normalizedItems =
    Array.isArray(po.items) && po.items.length > 0
      ? po.items.map((line, idx) => {
          const lineQty = Number(line.orderedQuantity ?? line.quantity ?? 0) || 0;
          const lineRate = Number(line.unitPricePkr ?? 0) || 0;
          const lineNet = Number(line.netPricePkr ?? Math.round(lineQty * lineRate)) || 0;
          return {
            key: `${po.id}-item-${idx}`,
            inventoryItemId: line.inventoryItemId || po.inventoryItemId || "",
            materialName: line.materialName || po.materialName || "Material",
            quantity: lineQty,
            unit: line.unit || po.unit || "units",
            unitPricePkr: lineRate > 0 ? lineRate : lineQty > 0 ? Math.round(lineNet / lineQty) : 0,
            netPricePkr: lineNet
          };
        })
      : [
          {
            key: `${po.id}-single`,
            inventoryItemId: po.inventoryItemId || "",
            materialName: po.materialName || "Material",
            quantity:
              Number(po.receivedQuantity) > 0
                ? Number(po.receivedQuantity)
                : Number(po.orderedQuantity) || 0,
            unit: po.unit || "units",
            unitPricePkr: Number(po.unitPricePkr) || 0,
            netPricePkr: Number(
              po.totalPkr ??
                Math.round(
                  (Number(po.receivedQuantity) > 0
                    ? Number(po.receivedQuantity)
                    : Number(po.orderedQuantity) || 0) * (Number(po.unitPricePkr) || 0)
                )
            )
          }
        ];

  const totalQty = Number(normalizedItems.reduce((s, i) => s + (Number(i.quantity) || 0), 0).toFixed(2));
  const netPricePkr = Math.round(
    normalizedItems.reduce((s, i) => s + (Number(i.netPricePkr) || 0), 0) || Number(po.totalPkr) || 0
  );
  const effectiveUnitRate =
    normalizedItems.length === 1
      ? normalizedItems[0].unitPricePkr
      : totalQty > 0
        ? Math.round(netPricePkr / totalQty)
        : Number(po.unitPricePkr) || 0;
  const materialNameSummary =
    normalizedItems.length > 1
      ? normalizedItems.map((i) => i.materialName).join(", ")
      : normalizedItems[0]?.materialName || po.materialName || "";

  const explicitTax = Number(po.taxPkr);
  const taxPct =
    Number.isFinite(Number(po.taxRatePct)) && Number(po.taxRatePct) >= 0
      ? Number(po.taxRatePct)
      : defaultTaxPct;
  const taxPkr =
    Number.isFinite(explicitTax) && explicitTax > 0
      ? Math.round(explicitTax)
      : Math.round((netPricePkr * taxPct) / 100);

  return {
    poId: po.id || "",
    poNumber: po.poNumber || "",
    supplierId: po.supplierId || "",
    supplierName: po.supplierName || "",
    materialName: materialNameSummary,
    items: normalizedItems,
    qty: totalQty,
    unit: normalizedItems.length === 1 ? normalizedItems[0].unit : po.unit || "items",
    unitRatePkr: effectiveUnitRate,
    netPricePkr,
    taxPct,
    taxPkr,
    totalPricePkr: netPricePkr + taxPkr
  };
}


