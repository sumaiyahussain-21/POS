function calculateReorderPoint(avgDailyUsage, planningLeadTimeDays, safetyBufferValue = 1.25) {
  const safeUsage = Math.max(0, Number(avgDailyUsage) || 0);
  const safeLead = Math.max(0, Number(planningLeadTimeDays) || 0);
  const safeBuffer = Math.max(0, Number(safetyBufferValue) || 0);
  const value = safeBuffer * safeLead * safeUsage;
  return Number(Math.max(0, value).toFixed(2));
}
function calculateStockPosition(params) {
  const available = Number(
    Math.max(0, params.onHand - params.reserved - params.blocked).toFixed(2)
  );
  const projected = Number(
    (available + params.incoming - params.outstandingDemand).toFixed(2)
  );
  return { available, projected };
}
function calculateMovingWeightedAverageCost(existingQty, existingAvgCost, incomingQty, incomingUnitCost) {
  const totalQty = existingQty + incomingQty;
  if (totalQty <= 0) return Math.max(0, incomingUnitCost);
  const totalValue = existingQty * existingAvgCost + incomingQty * incomingUnitCost;
  return Number((totalValue / totalQty).toFixed(2));
}
function evaluateThreeWayMatch(params) {
  const tolerance = params.priceTolerancePct ?? 2;
  const reasons = [];
  if (Math.abs(params.invoiceQuantity - params.grnAcceptedQuantity) > 1e-3) {
    reasons.push(
      `Qty variance: Invoice (${params.invoiceQuantity}) \u2260 GRN Accepted (${params.grnAcceptedQuantity})`
    );
  }
  if (params.grnAcceptedQuantity > params.poQuantity + 1e-3) {
    reasons.push(`Over-receipt vs PO (${params.poQuantity})`);
  }
  const priceDiffPct = params.poUnitPricePkr > 0 ? Math.abs(params.invoiceUnitPricePkr - params.poUnitPricePkr) / params.poUnitPricePkr * 100 : 0;
  if (priceDiffPct > tolerance) {
    reasons.push(
      `Price variance ${priceDiffPct.toFixed(1)}% (PO PKR ${params.poUnitPricePkr} vs Inv PKR ${params.invoiceUnitPricePkr})`
    );
  }
  if (reasons.length > 0) {
    return { matchStatus: "Exception", exceptionReason: reasons.join(" \xB7 ") };
  }
  return { matchStatus: "Matched" };
}
function computeApAgingBuckets(invoices, referenceDateIso = (/* @__PURE__ */ new Date()).toISOString()) {
  const refMs = Date.parse(referenceDateIso);
  const summary = {
    currentPkr: 0,
    days1To30Pkr: 0,
    days31To60Pkr: 0,
    days61To90Pkr: 0,
    over90DaysPkr: 0,
    totalOutstandingPkr: 0
  };
  for (const inv of invoices) {
    const outstanding = Math.max(0, inv.totalPayablePkr - inv.paidAmountPkr);
    if (outstanding <= 0) continue;
    summary.totalOutstandingPkr += outstanding;
    const dueMs = Date.parse(inv.dueDate);
    const overdueDays = Math.floor((refMs - dueMs) / (1e3 * 60 * 60 * 24));
    if (overdueDays <= 0) summary.currentPkr += outstanding;
    else if (overdueDays <= 30) summary.days1To30Pkr += outstanding;
    else if (overdueDays <= 60) summary.days31To60Pkr += outstanding;
    else if (overdueDays <= 90) summary.days61To90Pkr += outstanding;
    else summary.over90DaysPkr += outstanding;
  }
  return summary;
}
function runMrpCalculation(demands, menu, inventory, purchaseOrders, planningMeta, suppliers) {
  const menuMap = new Map(menu.map((m) => [m.id, m]));
  const grossByMaterial = /* @__PURE__ */ new Map();
  for (const demand of demands) {
    if (demand.plannedUnits <= 0) continue;
    const item = menuMap.get(demand.menuItemId);
    if (!item) continue;
    for (const req of item.recipe) {
      grossByMaterial.set(
        req.inventoryItemId,
        Number(((grossByMaterial.get(req.inventoryItemId) ?? 0) + req.quantity * demand.plannedUnits).toFixed(3))
      );
    }
  }
  const incomingByMaterial = /* @__PURE__ */ new Map();
  for (const po of purchaseOrders) {
    if (["Approved", "Sent", "Supplier Confirmed", "Partially Received"].includes(po.status)) {
      const remaining = Math.max(0, po.orderedQuantity - po.receivedQuantity);
      incomingByMaterial.set(
        po.inventoryItemId,
        Number(((incomingByMaterial.get(po.inventoryItemId) ?? 0) + remaining).toFixed(2))
      );
    }
  }
  return inventory.filter((inv) => (grossByMaterial.get(inv.id) ?? 0) > 0).map((inv) => {
    const meta = planningMeta[inv.id];
    const grossRequirement = Number((grossByMaterial.get(inv.id) ?? 0).toFixed(2));
    const reserved = meta?.reservedStock ?? 0;
    const blocked = meta?.blockedStock ?? 0;
    const safetyStock = meta?.safetyStock ?? Math.round(inv.reorderLevel * 0.4);
    const availableStock = Number(Math.max(0, inv.currentStock - reserved - blocked).toFixed(2));
    const openPoIncoming = incomingByMaterial.get(inv.id) ?? 0;
    const netShortage = Number(
      Math.max(0, grossRequirement + safetyStock - availableStock - openPoIncoming).toFixed(2)
    );
    const moq = meta?.moq ?? inv.reorderQuantity;
    const suggestedOrderQty = netShortage > 0 ? Math.max(Math.ceil(netShortage), moq) : 0;
    const supplier = suppliers.find((s) => s.id === inv.supplierId);
    const unitCost = meta?.avgUnitCostPkr ?? inv.unitCostEstimatePkr;
    return {
      inventoryItemId: inv.id,
      sku: inv.sku,
      materialName: inv.name,
      unit: inv.unit,
      grossRequirement,
      availableStock,
      safetyStock,
      openPoIncoming,
      netShortage,
      suggestedOrderQty,
      planningLeadTimeDays: meta?.planningLeadTimeDays ?? 2,
      preferredSupplierName: supplier?.name ?? inv.supplierName,
      preferredSupplierId: inv.supplierId,
      estimatedCostPkr: Math.round(suggestedOrderQty * unitCost)
    };
  }).sort((a, b) => b.netShortage - a.netShortage);
}
function calculateProductionYieldAndVariance(params) {
  const yieldPct = params.plannedQuantity > 0 ? Number((params.acceptedQuantity / params.plannedQuantity * 100).toFixed(1)) : 0;
  const costVariancePkr = Math.round(
    params.actualMaterialCostPkr - params.plannedMaterialCostPkr
  );
  const statusLabel = costVariancePkr > 0 ? "Overrun" : costVariancePkr < 0 ? "Favorable" : "On Target";
  return { yieldPct, costVariancePkr, statusLabel };
}
function calculateProductCosting(item, inventory, planningMeta) {
  const invMap = new Map(inventory.map((i) => [i.id, i]));
  let rawMaterialCostPkr = 0;
  for (const req of item.recipe) {
    const inv = invMap.get(req.inventoryItemId);
    if (!inv) continue;
    const unitCost = planningMeta[inv.id]?.avgUnitCostPkr ?? inv.unitCostEstimatePkr;
    rawMaterialCostPkr += req.quantity * unitCost;
  }
  rawMaterialCostPkr = Math.round(rawMaterialCostPkr);
  const packagingCostPkr = item.category === "Crispy Box Deals" ? 45 : item.category === "Beverages" ? 12 : 25;
  const totalRecipeCostPkr = rawMaterialCostPkr + packagingCostPkr;
  const grossContributionBeforeExpensesPkr = item.pricePkr - totalRecipeCostPkr;
  const contributionMarginPct = item.pricePkr > 0 ? Number((grossContributionBeforeExpensesPkr / item.pricePkr * 100).toFixed(1)) : 0;
  return {
    menuItemId: item.id,
    name: item.name,
    category: item.category,
    sellingPricePkr: item.pricePkr,
    rawMaterialCostPkr,
    packagingCostPkr,
    totalRecipeCostPkr,
    grossContributionBeforeExpensesPkr,
    contributionMarginPct
  };
}
function computeFinancialPnl(orders, menu, inventory, erp) {
  const activeOrders = (orders || []).filter((o) => o.status !== "Cancelled");
  const menuMap = new Map(menu.map((m) => [m.id, m]));
  const totalRevenuePkr = activeOrders.reduce((sum, o) => sum + o.totalPkr, 0);
  let estimatedCogsPkr = 0;
  for (const order of activeOrders) {
    for (const line of order.items) {
      const m = menuMap.get(line.menuItemId);
      if (!m) continue;
      const costing = calculateProductCosting(m, inventory, erp.planningMeta);
      estimatedCogsPkr += costing.totalRecipeCostPkr * line.quantity;
    }
  }
  const grossProfitPkr = totalRevenuePkr - estimatedCogsPkr;
  const operatingExpensesPkr = erp.expenses.reduce((sum, e) => sum + e.amountPkr, 0);
  const netOperatingResultPkr = grossProfitPkr - operatingExpensesPkr;
  const cashExpenses = erp.expenses.filter((e) => e.paymentMethod === "Cash").reduce((s, e) => s + e.amountPkr, 0);
  const bankExpenses = erp.expenses.filter((e) => e.paymentMethod !== "Cash").reduce((s, e) => s + e.amountPkr, 0);
  const cashSupplierPayments = erp.payments.filter((p) => p.account === "Cash Drawer").reduce((s, p) => s + p.amountPkr, 0);
  const bankSupplierPayments = erp.payments.filter((p) => p.account === "Meezan Bank Main").reduce((s, p) => s + p.amountPkr, 0);
  const cashBalancePkr = erp.openingCashPkr + totalRevenuePkr - cashExpenses - cashSupplierPayments;
  const bankBalancePkr = erp.openingBankPkr - bankExpenses - bankSupplierPayments;
  const inventoryValuePkr = Math.round(
    inventory.reduce((sum, inv) => {
      const cost = erp.planningMeta[inv.id]?.avgUnitCostPkr ?? inv.unitCostEstimatePkr;
      return sum + inv.currentStock * cost;
    }, 0)
  );
  const apAging = computeApAgingBuckets(erp.invoices);
  return {
    totalRevenuePkr,
    estimatedCogsPkr,
    cogsPkr: estimatedCogsPkr,
    grossProfitPkr,
    operatingExpensesPkr,
    netOperatingResultPkr,
    netProfitPkr: netOperatingResultPkr,
    cashBalancePkr,
    bankBalancePkr,
    inventoryValuePkr,
    accountsPayablePkr: apAging.totalOutstandingPkr,
    apAging
  };
}
function parseAndValidateCsv(csvText, requiredColumns) {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  if (lines.length < 2) {
    return { headers: [], validRows: [], errors: ["CSV must include a header row and at least one data row."] };
  }
  const headers = lines[0].split(",").map((h) => h.trim());
  const missingCols = requiredColumns.filter(
    (req) => !headers.some((h) => h.toLowerCase() === req.toLowerCase())
  );
  if (missingCols.length > 0) {
    return {
      headers,
      validRows: [],
      errors: [`Missing required columns: ${missingCols.join(", ")}`]
    };
  }
  const validRows = [];
  const errors = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(",").map((v) => v.trim());
    if (values.length < headers.length) {
      errors.push(`Row ${i + 1}: Incomplete column count.`);
      continue;
    }
    const rowObj = {};
    headers.forEach((h, idx) => {
      rowObj[h] = values[idx] ?? "";
    });
    const emptyReq = requiredColumns.find((col) => {
      const matchedKey = headers.find((h) => h.toLowerCase() === col.toLowerCase());
      return !matchedKey || !rowObj[matchedKey];
    });
    if (emptyReq) {
      errors.push(`Row ${i + 1}: Missing required value for "${emptyReq}".`);
      continue;
    }
    validRows.push(rowObj);
  }
  return { headers, validRows, errors };
}
function getSmartPriceStep(currentPricePkr) {
  if (currentPricePkr >= 500) return 50;
  if (currentPricePkr >= 100) return 10;
  return 5;
}
function adjustNumericValue(current, delta, min = 1) {
  const next = Number((current + delta).toFixed(2));
  return Math.max(min, next);
}
function updatePurchaseRequisitionRecord(pr, updates) {
  const nextQty = updates.quantity !== void 0 ? Math.max(1, Number(updates.quantity)) : pr.quantity;
  const nextUnitCost = updates.estimatedUnitCostPkr !== void 0 ? Math.max(1, Math.round(updates.estimatedUnitCostPkr)) : pr.estimatedUnitCostPkr;
  return {
    ...pr,
    quantity: nextQty,
    estimatedUnitCostPkr: nextUnitCost,
    estimatedTotalPkr: Math.round(nextQty * nextUnitCost),
    priority: updates.priority ?? pr.priority
  };
}
function updatePurchaseOrderRecord(po, updates) {
  const minQty = Math.max(1, po.receivedQuantity);
  const nextQty = updates.orderedQuantity !== void 0 ? Math.max(minQty, Number(updates.orderedQuantity)) : po.orderedQuantity;
  const nextUnitPrice = updates.unitPricePkr !== void 0 ? Math.max(1, Math.round(updates.unitPricePkr)) : po.unitPricePkr;
  const nextTotal = updates.netPricePkr !== void 0 ? Math.max(0, Math.round(Number(updates.netPricePkr))) : Math.round(nextQty * nextUnitPrice);
  const nextDeliveryDate = updates.expectedDeliveryDate !== void 0 ? updates.expectedDeliveryDate : po.expectedDeliveryDate;
  const nextUnit = updates.unit !== void 0 ? updates.unit : po.unit;
  return {
    ...po,
    orderedQuantity: nextQty,
    unit: nextUnit,
    unitPricePkr: nextQty > 0 ? Math.round(nextTotal / nextQty) : nextUnitPrice,
    totalPkr: nextTotal,
    expectedDeliveryDate: nextDeliveryDate,
    status: po.receivedQuantity >= nextQty ? "Fully Received" : po.receivedQuantity > 0 ? "Partially Received" : po.status
  };
}
function calculatePoTotalAmount(rows) {
  return Math.round(
    (rows || []).reduce((sum, row) => {
      const val = Number(row?.netPricePkr ?? row?.totalPkr ?? 0);
      return sum + (Number.isFinite(val) ? Math.max(0, val) : 0);
    }, 0)
  );
}
function calculateSupplierInvoiceTotals({
  subtotalPkr = 0,
  discountType = "flat",
  discountValue = 0,
  taxType = "percent",
  taxValue = 0
}) {
  const safeSubtotal = Math.max(0, Math.round(Number(subtotalPkr) || 0));
  const rawDiscVal = Math.max(0, Number(discountValue) || 0);
  const discountPkr = Math.min(
    safeSubtotal,
    Math.round(discountType === "percent" ? (safeSubtotal * Math.min(100, rawDiscVal)) / 100 : rawDiscVal)
  );
  const taxableAmountPkr = Math.max(0, safeSubtotal - discountPkr);
  const rawTaxVal = Math.max(0, Number(taxValue) || 0);
  const taxPkr = Math.round(
    taxType === "percent" ? (taxableAmountPkr * Math.min(100, rawTaxVal)) / 100 : rawTaxVal
  );
  const finalBillPkr = Math.max(0, taxableAmountPkr + taxPkr);
  return {
    subtotalPkr: safeSubtotal,
    discountPkr,
    taxableAmountPkr,
    taxPkr,
    finalBillPkr
  };
}
export {
  adjustNumericValue,
  calculateMovingWeightedAverageCost,
  calculatePoTotalAmount,
  calculateProductCosting,
  calculateProductionYieldAndVariance,
  calculateReorderPoint,
  calculateStockPosition,
  calculateSupplierInvoiceTotals,
  computeApAgingBuckets,
  computeFinancialPnl,
  evaluateThreeWayMatch,
  getSmartPriceStep,
  parseAndValidateCsv,
  runMrpCalculation,
  updatePurchaseOrderRecord,
  updatePurchaseRequisitionRecord
};
