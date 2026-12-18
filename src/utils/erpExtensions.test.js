import test from "node:test";
import assert from "node:assert/strict";
import { INITIAL_ERP_STATE } from "../data/erpSeedData.js";
import { createInitialState } from "../data/seedData.js";
import {
  buildMrpBreakdownBuckets,
  buildSystemAlerts,
  calculatePosTotals,
  calculateZoneDeliveryFee,
  canRoleAccessModule,
  computeShiftClosingSummary,
  computeStockTakeVariances,
  convertQuantityByUom,
  deductFefoBatches,
  evaluateAutoPoTriggers,
  extractPoInvoiceAutofill,
  generateNextTokenNumber,
  generateUniqueInvoiceNumber,
  getPendingDraftPurchasesSummary,
  runDateRangeMrp,
  syncMaterialEntriesBatchToStockMaster,
  syncMaterialEntryToInventoryAndAutoPo,
  validateAndApplyPromoCode,
  validateSplitPayment
} from "./erpExtensions.js";
import { validateSingleMaterialEntry } from "./erpAdvancedLogic.js";

test("RBAC enforces module permissions across all 4 staff roles", () => {
  assert.equal(canRoleAccessModule("Owner/Admin", "finance"), true);
  assert.equal(canRoleAccessModule("Owner/Admin", "system"), true);
  assert.equal(canRoleAccessModule("Cashier", "pos"), true);
  assert.equal(canRoleAccessModule("Cashier", "finance"), false);
  assert.equal(canRoleAccessModule("Chef", "kitchen"), true);
  assert.equal(canRoleAccessModule("Chef", "purchasing"), false);
  assert.equal(canRoleAccessModule("Storekeeper", "purchasing"), true);
  assert.equal(canRoleAccessModule("Storekeeper", "pos"), false);
});

test("POS checkout calculates modifiers, promo discount, tax, and split payment accurately", () => {
  const totals = calculatePosTotals({
    items: [
      {
        menuItemId: "burger-classic-zinger",
        pricePkr: 690,
        quantity: 2,
        modifiers: [{ name: "Extra Cheese", pricePkr: 90 }]
      }
    ],
    discountPkr: 160,
    taxRatePct: 16,
    taxInclusive: false
  });
  // (690 + 90) * 2 = 1560; net = 1400; tax 16% = 224; total = 1624
  assert.equal(totals.subtotalPkr, 1560);
  assert.equal(totals.netSubtotalPkr, 1400);
  assert.equal(totals.taxPkr, 224);
  assert.equal(totals.grandTotalPkr, 1624);

  const badSplit = validateSplitPayment(1624, "Split", 1000, 500);
  assert.equal(badSplit.valid, false);
  const goodSplit = validateSplitPayment(1624, "Split", 1000, 624);
  assert.equal(goodSplit.valid, true);
  assert.equal(goodSplit.cashPortion, 1000);
  assert.equal(goodSplit.cardPortion, 624);
});

test("Promo code engine validates percent, fixed, minimum spend, and free delivery", () => {
  const ok = validateAndApplyPromoCode("BITE15", INITIAL_ERP_STATE.promoCodes, 1200, 150);
  assert.equal(ok.valid, true);
  assert.equal(ok.discountPkr, 180);

  const tooLow = validateAndApplyPromoCode("BITE15", INITIAL_ERP_STATE.promoCodes, 500, 150);
  assert.equal(tooLow.valid, false);

  const freeDel = validateAndApplyPromoCode("FREEDEL", INITIAL_ERP_STATE.promoCodes, 600, 180);
  assert.equal(freeDel.valid, true);
  assert.equal(freeDel.freeDelivery, true);
  assert.equal(freeDel.discountPkr, 180);
});

test("Delivery zone fee respects free-above threshold and pickup exemption", () => {
  const dha = INITIAL_ERP_STATE.deliveryZones.find((z) => z.id === "zone-dha");
  assert.equal(calculateZoneDeliveryFee(dha, 900, "Delivery"), 180);
  assert.equal(calculateZoneDeliveryFee(dha, 1600, "Delivery"), 0);
  assert.equal(calculateZoneDeliveryFee(dha, 900, "Pickup"), 0);
});

test("UoM conversions accurately convert between Purchase, Storage, and Recipe units", () => {
  const chickenRule = INITIAL_ERP_STATE.uomRules.find((r) => r.inventoryItemId === "inv-chicken");
  assert.equal(convertQuantityByUom(2, "purchase", "storage", chickenRule), 20); // 2 cartons = 20 kg
  assert.equal(convertQuantityByUom(1.5, "storage", "recipe", chickenRule), 1500); // 1.5 kg = 1500 g
  assert.equal(convertQuantityByUom(500, "recipe", "storage", chickenRule), 0.5); // 500 g = 0.5 kg
});

test("FEFO batch deduction depletes earliest-expiring non-quarantined batch first", () => {
  const batches = [
    { id: "b-late", inventoryItemId: "inv-chicken", expiryDate: "2026-12-20", remainingQuantity: 10, qualityStatus: "Active" },
    { id: "b-quar", inventoryItemId: "inv-chicken", expiryDate: "2026-12-06", remainingQuantity: 5, qualityStatus: "Quarantined" },
    { id: "b-early", inventoryItemId: "inv-chicken", expiryDate: "2026-12-08", remainingQuantity: 3, qualityStatus: "Near Expiry" }
  ];
  const next = deductFefoBatches(batches, "inv-chicken", 4.5);
  assert.equal(next.find((b) => b.id === "b-early").remainingQuantity, 0);
  assert.equal(next.find((b) => b.id === "b-quar").remainingQuantity, 5); // untouched
  assert.equal(next.find((b) => b.id === "b-late").remainingQuantity, 8.5);
});

test("Auto-PO engine supports Mode A (Full Auto-Dispatch) and Mode B (Draft Approval)", () => {
  const state = createInitialState();
  const baseParams = {
    inventory: state.inventory.filter((i) => i.id === "inv-chicken"),
    planningMeta: INITIAL_ERP_STATE.planningMeta,
    purchaseOrders: [],
    suppliers: state.suppliers,
    supplierMappings: INITIAL_ERP_STATE.supplierMappings
  };

  const modeA = evaluateAutoPoTriggers({
    ...baseParams,
    autoPoConfig: { enabled: true, mode: "full_auto_dispatch", dispatchWhatsApp: true }
  });
  assert.equal(modeA.createdPos.length, 1);
  assert.equal(modeA.createdPos[0].status, "Dispatched");

  const modeB = evaluateAutoPoTriggers({
    ...baseParams,
    autoPoConfig: { enabled: true, mode: "draft_approval" }
  });
  assert.equal(modeB.createdPos.length, 1);
  assert.equal(modeB.createdPos[0].status, "Draft (Pending Approval)");

  // Granular Per-Material Override Mode
  const perMaterial = evaluateAutoPoTriggers({
    ...baseParams,
    inventory: state.inventory.filter((i) => i.id === "inv-chicken" || i.id === "inv-cheese"),
    autoPoConfig: {
      enabled: true,
      mode: "draft_approval",
      applyMode: "per-material",
      perMaterialModes: {
        "inv-chicken": "full_auto_dispatch",
        "inv-cheese": "draft_approval"
      },
      dispatchWhatsApp: true
    }
  });
  assert.equal(perMaterial.createdPos.length, 2);
  const chickenPo = perMaterial.createdPos.find((p) => p.inventoryItemId === "inv-chicken");
  const cheesePo = perMaterial.createdPos.find((p) => p.inventoryItemId === "inv-cheese");
  assert.equal(chickenPo.status, "Dispatched");
  assert.equal(cheesePo.status, "Draft (Pending Approval)");

  // ROP modal per-material procurementType + explicit supplier + reorderPointOverride
  const altSupplier = state.suppliers[state.suppliers.length - 1];
  const ropConfigured = evaluateAutoPoTriggers({
    ...baseParams,
    inventory: state.inventory.filter((i) => i.id === "inv-buns" || i.id === "inv-chicken"),
    planningMeta: {
      ...INITIAL_ERP_STATE.planningMeta,
      "inv-buns": {
        ...(INITIAL_ERP_STATE.planningMeta["inv-buns"] || {}),
        reorderPointOverride: 999,
        planningLeadTimeDays: 3,
        procurementType: "Automatic Purchase Order to Supplier",
        autoPoSupplierId: altSupplier.id,
        autoPoSupplierName: altSupplier.name
      },
      "inv-chicken": {
        ...(INITIAL_ERP_STATE.planningMeta["inv-chicken"] || {}),
        procurementType: "Draft PO"
      }
    },
    autoPoConfig: { enabled: true, mode: "full_auto_dispatch" }
  });
  const bunsPo = ropConfigured.createdPos.find((p) => p.inventoryItemId === "inv-buns");
  const draftChickenPo = ropConfigured.createdPos.find((p) => p.inventoryItemId === "inv-chicken");
  assert.ok(bunsPo, "Manual ROP override 999 should trigger Auto-PO for buns");
  assert.equal(bunsPo.status, "Dispatched");
  assert.equal(bunsPo.supplierId, altSupplier.id);
  assert.equal(bunsPo.supplierName, altSupplier.name);
  assert.ok(draftChickenPo);
  assert.equal(draftChickenPo.status, "Draft (Pending Approval)");
});

test("Date-range MRP multiplies daily demand by date span and consolidates by supplier", () => {
  const state = createInitialState();
  const result = runDateRangeMrp({
    startDate: "2026-12-07",
    endDate: "2026-12-09",
    selectedMenuIds: ["burger-classic-zinger"],
    selectedMaterialIds: ["inv-chicken", "inv-buns"],
    dailyDemandByMenu: { "burger-classic-zinger": 40 },
    menu: state.menu,
    inventory: state.inventory,
    purchaseOrders: [],
    planningMeta: INITIAL_ERP_STATE.planningMeta,
    suppliers: state.suppliers
  });
  assert.equal(result.daysCount, 3); // Dec 7, 8, 9
  const chk = result.rows.find((r) => r.inventoryItemId === "inv-chicken");
  assert.ok(chk);
  assert.equal(chk.grossRequirement, 18); // 40 * 3 * 0.15 kg
  assert.ok(result.consolidatedSuppliers.length >= 1);
});

test("Shift Closing Z-Report & Stock-Take Reconciliation calculate variances and generate alerts", () => {
  const shiftSummary = computeShiftClosingSummary(INITIAL_ERP_STATE.shifts[0], 18500);
  assert.equal(shiftSummary.expectedCashPkr, 18950);
  assert.equal(shiftSummary.cashVariancePkr, -450);
  assert.equal(shiftSummary.hasVarianceAlert, true);

  const state = createInitialState();
  const variances = computeStockTakeVariances(state.inventory, INITIAL_ERP_STATE.planningMeta, { "inv-chicken": 3.2 });
  const chkVar = variances.find((v) => v.inventoryItemId === "inv-chicken");
  assert.equal(chkVar.varianceQty, -1);
  assert.equal(chkVar.varianceValuePkr, -880);

  const alerts = buildSystemAlerts(state, INITIAL_ERP_STATE);
  assert.ok(alerts.some((a) => a.category === "Low Stock"));
  assert.ok(alerts.some((a) => a.category === "Expiry Warning"));
  assert.ok(alerts.some((a) => a.category === "Pending PO Approval"));
  assert.ok(alerts.some((a) => a.category === "Shift Cash Variance"));
  assert.equal(generateNextTokenNumber([{ tokenNumber: "T-104" }]), "T-105");
});

test("Material Creation Reorder Feature links supplier and triggers Automatic Purchasing vs Draft Purchasing (Draft PO)", () => {
  const state = createInitialState();
  const chosenSupplier = state.suppliers[1] || state.suppliers[0];

  // 1. Automatic Purchasing hitting Reorder Point -> Dispatched PO + WhatsApp/Email dispatch notification
  const autoValid = validateSingleMaterialEntry(
    {
      material: "Smoked Chipotle Sauce",
      quantity: 8,
      unit: "L",
      deliveryDate: "2026-12-20",
      netPricePkr: 6400,
      reorderPoint: 12,
      leadDays: 3,
      procurementType: "Automatic Purchasing",
      supplierId: chosenSupplier.id
    },
    [],
    state.suppliers
  );
  assert.equal(autoValid.valid, true);
  assert.equal(autoValid.entry.supplierId, chosenSupplier.id);
  assert.equal(autoValid.entry.supplierName, chosenSupplier.name);
  assert.equal(autoValid.entry.reorderPoint, 12);
  assert.equal(autoValid.entry.leadDays, 3);
  assert.equal(autoValid.entry.procurementType, "Automatic Purchasing");

  const autoSynced = syncMaterialEntryToInventoryAndAutoPo({
    entry: autoValid.entry,
    inventory: state.inventory,
    suppliers: state.suppliers,
    erp: INITIAL_ERP_STATE
  });
  assert.equal(autoSynced.triggeredPos.length, 1);
  assert.equal(autoSynced.triggeredPos[0].status, "Dispatched");
  assert.equal(autoSynced.triggeredPos[0].autoDispatched, true);
  assert.equal(autoSynced.triggeredPos[0].supplierId, chosenSupplier.id);
  assert.equal(autoSynced.triggeredPos[0].supplierName, chosenSupplier.name);
  assert.equal(autoSynced.dispatchNotifications.length, 1);
  assert.ok(autoSynced.dispatchNotifications[0].whatsappUrl.includes("wa.me/"));
  assert.ok(autoSynced.dispatchNotifications[0].mailtoUrl.startsWith("mailto:"));

  // 2. Draft Purchasing (Draft PO) hitting Reorder Point -> Draft PO linked to supplier, NOT auto-sent
  const draftValid = validateSingleMaterialEntry(
    {
      material: "Pickled Jalapenos",
      quantity: 5,
      unit: "kg",
      deliveryDate: "2026-12-21",
      netPricePkr: 3500,
      reorderPoint: 10,
      leadDays: 4,
      procurementType: "Draft Purchasing (Draft PO)",
      supplierId: chosenSupplier.id
    },
    [],
    state.suppliers
  );
  assert.equal(draftValid.valid, true);
  assert.equal(draftValid.entry.procurementType, "Draft Purchasing (Draft PO)");

  const draftSynced = syncMaterialEntryToInventoryAndAutoPo({
    entry: draftValid.entry,
    inventory: state.inventory,
    suppliers: state.suppliers,
    erp: INITIAL_ERP_STATE
  });
  assert.equal(draftSynced.triggeredPos.length, 1);
  assert.equal(draftSynced.triggeredPos[0].status, "Draft (Pending Approval)");
  assert.equal(draftSynced.triggeredPos[0].autoDispatched, false);
  assert.equal(draftSynced.triggeredPos[0].supplierId, chosenSupplier.id);
  assert.equal(draftSynced.triggeredPos[0].supplierName, chosenSupplier.name);
  assert.equal(draftSynced.dispatchNotifications.length, 0);

  // 3. Stock above Reorder Point -> no PO yet; drops to ROP -> triggers Draft PO cleanly
  const healthyValid = validateSingleMaterialEntry(
    {
      material: "Brioche Sesame Glaze",
      quantity: 25,
      unit: "L",
      deliveryDate: "2026-12-22",
      netPricePkr: 9000,
      reorderPoint: 10,
      leadDays: 2,
      procurementType: "Draft Purchasing (Draft PO)",
      supplierId: chosenSupplier.id
    },
    [],
    state.suppliers
  );
  const healthySynced = syncMaterialEntryToInventoryAndAutoPo({
    entry: healthyValid.entry,
    inventory: state.inventory,
    suppliers: state.suppliers,
    erp: INITIAL_ERP_STATE
  });
  assert.equal(healthySynced.triggeredPos.length, 0);

  // Simulate stock hitting Reorder Point (10 <= 10)
  const depletedInv = healthySynced.inventory.map((i) =>
    i.id === healthySynced.inventoryItem.id ? { ...i, currentStock: 10 } : i
  );
  const laterTrigger = evaluateAutoPoTriggers({
    inventory: depletedInv.filter((i) => i.id === healthySynced.inventoryItem.id),
    planningMeta: healthySynced.erp.planningMeta,
    purchaseOrders: healthySynced.erp.purchaseOrders,
    suppliers: state.suppliers,
    supplierMappings: healthySynced.erp.supplierMappings,
    autoPoConfig: healthySynced.erp.autoPoConfig
  });
  assert.equal(laterTrigger.createdPos.length, 1);
  assert.equal(laterTrigger.createdPos[0].status, "Draft (Pending Approval)");
  assert.equal(laterTrigger.createdPos[0].supplierId, chosenSupplier.id);
  assert.equal(laterTrigger.dispatchNotifications.length, 0);
});

test("Material Creation batch sync updates Stock Master inventory and existing stock quantities", () => {
  const state = createInitialState();
  const sup = state.suppliers[0];
  const existingName = state.inventory[0].name;
  const startingQty = state.inventory[0].currentStock;

  const synced = syncMaterialEntriesBatchToStockMaster({
    entries: [
      {
        id: "mat-csv-1",
        material: "Sriracha Glaze Bottle",
        quantity: 18,
        unit: "litre",
        deliveryDate: "2026-12-25",
        netPricePkr: 9000,
        reorderPoint: 8,
        leadDays: 2,
        procurementType: "Draft Purchasing (Draft PO)",
        supplierId: sup.id,
        supplierName: sup.name
      },
      {
        id: "mat-csv-2",
        material: existingName,
        quantity: 5,
        unit: state.inventory[0].unit,
        deliveryDate: "2026-12-25",
        netPricePkr: 4000,
        reorderPoint: state.inventory[0].reorderLevel,
        leadDays: 2,
        procurementType: "Draft Purchasing (Draft PO)",
        supplierId: sup.id,
        supplierName: sup.name
      }
    ],
    inventory: state.inventory,
    suppliers: state.suppliers,
    erp: INITIAL_ERP_STATE
  });

  const newInv = synced.inventory.find((i) => i.name === "Sriracha Glaze Bottle");
  assert.ok(newInv);
  assert.equal(newInv.currentStock, 18);
  assert.equal(synced.entries[0].inventoryItemId, newInv.id);
  assert.equal(synced.erp.planningMeta[newInv.id].locationBreakdown["Dry Store"], 18);

  const updatedExisting = synced.inventory.find((i) => i.name === existingName);
  assert.equal(updatedExisting.currentStock, Number((startingQty + 5).toFixed(2)));
});

test("MRP breakdown buckets separate Required, Available, Used, Short, and Not Used items", () => {
  const buckets = buildMrpBreakdownBuckets(
    [
      {
        inventoryItemId: "inv-a",
        materialName: "Chicken Fillet",
        unit: "kg",
        grossRequired: 30,
        availableStock: 12,
        purchaseRequirement: 18,
        suggestedOrderQty: 20,
        supplierId: "sup-1",
        supplierName: "K&Ns"
      },
      {
        inventoryItemId: "inv-b",
        materialName: "Brioche Bun",
        unit: "pcs",
        grossRequired: 20,
        availableStock: 50,
        purchaseRequirement: 0
      }
    ],
    [
      { id: "inv-a", name: "Chicken Fillet", unit: "kg", currentStock: 12 },
      { id: "inv-b", name: "Brioche Bun", unit: "pcs", currentStock: 50 },
      { id: "inv-c", name: "Cola Syrup", unit: "L", currentStock: 14 }
    ]
  );

  assert.equal(buckets.itemsRequired.length, 2);
  assert.equal(buckets.itemsAvailable.length, 2);
  assert.equal(buckets.itemsUsed.length, 2);
  assert.equal(buckets.itemsUsed[0].quantity, 12);
  assert.equal(buckets.itemsUsed[1].quantity, 20);
  assert.equal(buckets.itemsShort.length, 1);
  assert.equal(buckets.itemsShort[0].materialName, "Chicken Fillet");
  assert.equal(buckets.itemsNotUsed.length, 1);
  assert.equal(buckets.itemsNotUsed[0].materialName, "Cola Syrup");
});

test("Draft Purchase summary detects Draft POs and MRP Draft POs immediately", () => {
  const summary = getPendingDraftPurchasesSummary({
    purchaseOrders: [
      { id: "po-1", poNumber: "PO-101", status: "Draft", materialName: "Oil", totalPkr: 5000 },
      { id: "po-2", poNumber: "PO-102", status: "Draft (Pending Approval)", materialName: "Buns", totalPkr: 3000 },
      { id: "po-3", poNumber: "PO-103", status: "Fully Received", materialName: "Cheese", totalPkr: 4000 }
    ],
    mrpDraftPos: [
      { id: "dpo-1", dpoNumber: "DPO-201", status: "Draft", supplierName: "Fresh Farms", estimatedValuePkr: 2500 },
      { id: "dpo-2", dpoNumber: "DPO-202", status: "Converted to PO", supplierName: "Old Co", estimatedValuePkr: 900 }
    ]
  });

  assert.equal(summary.totalCount, 3);
  assert.equal(summary.poCount, 2);
  assert.equal(summary.mrpDraftPoCount, 1);
  assert.equal(summary.totalEstimatedPkr, 10500);
});

test("Unique invoice number generator never collides and PO autofill computes exact totals", () => {
  const nextInv = generateUniqueInvoiceNumber(
    [
      { invoiceNumber: "INV-V1001" },
      { invoiceNumber: "INV-V1005" }
    ],
    "INV-V"
  );
  assert.equal(nextInv, "INV-V1006");

  const af = extractPoInvoiceAutofill(
    {
      id: "po-9",
      poNumber: "PO-900",
      supplierId: "sup-1",
      supplierName: "Prime Poultry",
      unit: "kg",
      items: [
        { inventoryItemId: "inv-1", materialName: "Chicken Fillet", orderedQuantity: 10, unit: "kg", unitPricePkr: 900, netPricePkr: 9000 },
        { inventoryItemId: "inv-2", materialName: "Wings", orderedQuantity: 5, unit: "kg", unitPricePkr: 600, netPricePkr: 3000 }
      ]
    },
    16
  );

  assert.equal(af.supplierName, "Prime Poultry");
  assert.equal(af.materialName, "Chicken Fillet, Wings");
  assert.equal(af.qty, 15);
  assert.equal(af.netPricePkr, 12000);
  assert.equal(af.taxPkr, 1920);
  assert.equal(af.totalPricePkr, 13920);
});


