import test from "node:test";
import assert from "node:assert/strict";
import {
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
  parseAndValidateCsv,
  runMrpCalculation
} from "./erpLogic.js";
import { createInitialState } from "../data/seedData.js";
import { INITIAL_ERP_STATE } from "../data/erpSeedData.js";
const INITIAL_BITEFLOW_STATE = createInitialState();
test("calculateReorderPoint follows Safety Buffer Value × Lead Time (Days) × Average Daily Usage", () => {
  assert.equal(calculateReorderPoint(5, 1, 2.0), 10);
  assert.equal(calculateReorderPoint(6, 2, 1.5), 18);
  assert.equal(calculateReorderPoint(4, 2, 1.25), 10);
});
test("calculateStockPosition computes available and projected stock accurately", () => {
  const res = calculateStockPosition({
    onHand: 30,
    reserved: 4,
    blocked: 1,
    incoming: 20,
    outstandingDemand: 10
  });
  assert.equal(res.available, 25);
  assert.equal(res.projected, 35);
});
test("calculateMovingWeightedAverageCost updates weighted unit cost on GRN receipt", () => {
  const mwac = calculateMovingWeightedAverageCost(10, 800, 30, 920);
  assert.equal(mwac, 890);
});
test("evaluateThreeWayMatch detects matched invoices and flags quantity/price exceptions", () => {
  const matched = evaluateThreeWayMatch({
    poQuantity: 30,
    poUnitPricePkr: 880,
    grnAcceptedQuantity: 30,
    invoiceQuantity: 30,
    invoiceUnitPricePkr: 880
  });
  assert.equal(matched.matchStatus, "Matched");
  const qtyMismatch = evaluateThreeWayMatch({
    poQuantity: 50,
    poUnitPricePkr: 175,
    grnAcceptedQuantity: 45,
    invoiceQuantity: 50,
    invoiceUnitPricePkr: 175
  });
  assert.equal(qtyMismatch.matchStatus, "Exception");
  assert.match(qtyMismatch.exceptionReason ?? "", /Qty variance/);
  const priceMismatch = evaluateThreeWayMatch({
    poQuantity: 20,
    poUnitPricePkr: 800,
    grnAcceptedQuantity: 20,
    invoiceQuantity: 20,
    invoiceUnitPricePkr: 900
  });
  assert.equal(priceMismatch.matchStatus, "Exception");
  assert.match(priceMismatch.exceptionReason ?? "", /Price variance/);
});
test("computeApAgingBuckets categorizes current and overdue payables accurately", () => {
  const aging = computeApAgingBuckets(INITIAL_ERP_STATE.invoices, "2026-11-26T12:00:00.000Z");
  assert.equal(aging.currentPkr, 14400);
  assert.equal(aging.days1To30Pkr, 8750);
  assert.equal(aging.totalOutstandingPkr, 23150);
});
test("runMrpCalculation calculates gross requirements and net shortages considering open POs", () => {
  const zinger = INITIAL_BITEFLOW_STATE.menu.find(
    (m) => m.category === "Signature Burgers" && m.name.toLowerCase().includes("zinger")
  );
  const rows = runMrpCalculation(
    [{ menuItemId: zinger.id, plannedUnits: 200 }],
    INITIAL_BITEFLOW_STATE.menu,
    INITIAL_BITEFLOW_STATE.inventory,
    INITIAL_ERP_STATE.purchaseOrders,
    INITIAL_ERP_STATE.planningMeta,
    INITIAL_BITEFLOW_STATE.suppliers
  );
  const chickenRow = rows.find((r) => r.inventoryItemId === "inv-chicken");
  assert.ok(chickenRow);
  assert.equal(chickenRow.openPoIncoming, 20);
  assert.ok(chickenRow.grossRequirement > 0);
  assert.ok(chickenRow.netShortage > 0);
  assert.ok(chickenRow.suggestedOrderQty >= 20);
});
test("calculateProductionYieldAndVariance reports yield percentage and cost overrun/favorable variance", () => {
  const res = calculateProductionYieldAndVariance({
    plannedQuantity: 100,
    acceptedQuantity: 96,
    rejectedQuantity: 4,
    plannedMaterialCostPkr: 13200,
    actualMaterialCostPkr: 14080
  });
  assert.equal(res.yieldPct, 96);
  assert.equal(res.costVariancePkr, 880);
  assert.equal(res.statusLabel, "Overrun");
});
test("calculateProductCosting computes Gross Product Contribution Before Other Expenses", () => {
  const zinger = INITIAL_BITEFLOW_STATE.menu.find(
    (m) => m.category === "Signature Burgers" && m.name.toLowerCase().includes("zinger")
  );
  const breakdown = calculateProductCosting(
    zinger,
    INITIAL_BITEFLOW_STATE.inventory,
    INITIAL_ERP_STATE.planningMeta
  );
  assert.ok(breakdown.sellingPricePkr > 0);
  assert.ok(breakdown.rawMaterialCostPkr > 0);
  assert.equal(
    breakdown.grossContributionBeforeExpensesPkr,
    breakdown.sellingPricePkr - breakdown.totalRecipeCostPkr
  );
});
test("computeFinancialPnl aggregates revenue, COGS, operating expenses, and cash/bank balances", () => {
  const pnl = computeFinancialPnl(
    INITIAL_BITEFLOW_STATE.orders,
    INITIAL_BITEFLOW_STATE.menu,
    INITIAL_BITEFLOW_STATE.inventory,
    INITIAL_ERP_STATE
  );
  assert.ok(pnl.totalRevenuePkr > 0);
  assert.equal(pnl.grossProfitPkr, pnl.totalRevenuePkr - pnl.estimatedCogsPkr);
  assert.equal(pnl.netOperatingResultPkr, pnl.grossProfitPkr - pnl.operatingExpensesPkr);
  assert.ok(pnl.inventoryValuePkr > 0);
});
test("parseAndValidateCsv parses valid rows and reports missing columns or incomplete rows", () => {
  const valid = parseAndValidateCsv(
    "sku,name,stock,unit,reorderLevel,unitCost\nRM-010,Crispy Wings,25,kg,10,650\nRM-011,Garlic Mayo,18,bottles,6,420",
    ["sku", "name", "stock", "unit"]
  );
  assert.equal(valid.validRows.length, 2);
  assert.equal(valid.errors.length, 0);
  const invalid = parseAndValidateCsv("sku,name\nRM-010,Wings", ["sku", "name", "stock"]);
  assert.equal(invalid.validRows.length, 0);
  assert.match(invalid.errors[0] ?? "", /Missing required columns/);
});
test("PR and PO unit price/quantity minus & plus adjustments recalculate totals safely", async () => {
  const {
    getSmartPriceStep,
    adjustNumericValue,
    updatePurchaseRequisitionRecord,
    updatePurchaseOrderRecord
  } = await import("./erpLogic.js");
  assert.equal(getSmartPriceStep(880), 50);
  assert.equal(getSmartPriceStep(175), 10);
  assert.equal(getSmartPriceStep(45), 5);
  assert.equal(adjustNumericValue(880, -50, 1), 830);
  assert.equal(adjustNumericValue(10, -50, 1), 1);
  const samplePr = INITIAL_ERP_STATE.requisitions[0];
  const loweredPr = updatePurchaseRequisitionRecord(samplePr, {
    estimatedUnitCostPkr: samplePr.estimatedUnitCostPkr - 50,
    quantity: Math.max(1, samplePr.quantity - 5)
  });
  assert.equal(loweredPr.estimatedUnitCostPkr, samplePr.estimatedUnitCostPkr - 50);
  assert.equal(
    loweredPr.estimatedTotalPkr,
    Math.round(loweredPr.quantity * loweredPr.estimatedUnitCostPkr)
  );
  const samplePo = INITIAL_ERP_STATE.purchaseOrders[0];
  const loweredPo = updatePurchaseOrderRecord(samplePo, {
    unitPricePkr: samplePo.unitPricePkr - 50
  });
  assert.equal(loweredPo.unitPricePkr, samplePo.unitPricePkr - 50);
  assert.equal(loweredPo.totalPkr, Math.round(loweredPo.orderedQuantity * loweredPo.unitPricePkr));
});
test("calculatePoTotalAmount sums clean PO line Net Prices without tax or discount", () => {
  const total = calculatePoTotalAmount([
    { materialName: "Chicken Fillets", quantity: 20, unit: "kg", netPricePkr: 17600 },
    { materialName: "Brioche Burger Buns", quantity: 100, unit: "pcs", netPricePkr: 5500 }
  ]);
  assert.equal(total, 23100);
});
test("calculateSupplierInvoiceTotals computes Subtotal - Discount + Tax = Final Bill accurately", () => {
  // Flat discount + percent tax: 20,000 - 2,000 = 18,000; 10% tax = 1,800; final = 19,800
  const res1 = calculateSupplierInvoiceTotals({
    subtotalPkr: 20000,
    discountType: "flat",
    discountValue: 2000,
    taxType: "percent",
    taxValue: 10
  });
  assert.equal(res1.discountPkr, 2000);
  assert.equal(res1.taxableAmountPkr, 18000);
  assert.equal(res1.taxPkr, 1800);
  assert.equal(res1.finalBillPkr, 19800);

  // Percent discount + flat tax: 10,000 - 15% (1,500) = 8,500; + 750 tax = 9,250
  const res2 = calculateSupplierInvoiceTotals({
    subtotalPkr: 10000,
    discountType: "percent",
    discountValue: 15,
    taxType: "flat",
    taxValue: 750
  });
  assert.equal(res2.discountPkr, 1500);
  assert.equal(res2.taxPkr, 750);
  assert.equal(res2.finalBillPkr, 9250);
});

