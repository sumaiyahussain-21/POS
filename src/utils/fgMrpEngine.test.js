import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDraftPurchaseOrdersFromMrp,
  convertDraftPoToOfficialPo,
  KITCHEN_PLANTS,
  runFgBasedMrp
} from "./fgMrpEngine.js";

const mockSuppliers = [
  {
    id: "sup-poultry",
    name: "Punjab Fresh Poultry Co.",
    leadTimeDays: 1,
    paymentTerms: "Net 7 Days"
  },
  {
    id: "sup-bakery",
    name: "Lahore Artisan Bakehouse",
    leadTimeDays: 2,
    paymentTerms: "Net 7 Days"
  },
  {
    id: "sup-dairy",
    name: "Al-Fajar Dairy",
    leadTimeDays: 5,
    paymentTerms: "Net 15 Days"
  }
];

const mockInventory = [
  {
    id: "inv-chicken",
    sku: "RM-001",
    name: "Chicken Fillets",
    currentStock: 80,
    unit: "kg",
    reorderLevel: 20,
    reorderQuantity: 25,
    leadDays: 1,
    supplierId: "sup-poultry",
    supplierName: "Punjab Fresh Poultry Co.",
    unitCostEstimatePkr: 880
  },
  {
    id: "inv-buns",
    sku: "RM-002",
    name: "Brioche Burger Buns",
    currentStock: 500,
    unit: "pcs",
    reorderLevel: 100,
    reorderQuantity: 100,
    leadDays: 2,
    supplierId: "sup-bakery",
    supplierName: "Lahore Artisan Bakehouse",
    unitCostEstimatePkr: 55
  },
  {
    id: "inv-spice",
    sku: "RM-009",
    name: "Secret Truffle Glaze",
    currentStock: 2,
    unit: "L",
    reorderLevel: 5,
    reorderQuantity: 10,
    leadDays: 3,
    supplierId: "unassigned",
    supplierName: "Unassigned",
    unitCostEstimatePkr: 0
  }
];

const mockMenu = [
  {
    id: "dish-zinger",
    name: "Classic Crispy Zinger",
    category: "Signature Burgers",
    pricePkr: 690,
    recipe: [
      { inventoryItemId: "inv-chicken", quantity: 0.2, unit: "kg" },
      { inventoryItemId: "inv-buns", quantity: 1, unit: "pcs" }
    ]
  },
  {
    id: "dish-tower",
    name: "Double Crunch Tower",
    category: "Signature Burgers",
    pricePkr: 950,
    recipe: [
      { inventoryItemId: "inv-chicken", quantity: 0.4, unit: "kg" },
      { inventoryItemId: "inv-buns", quantity: 1, unit: "pcs" },
      { subAssemblyId: "sfg-glaze", quantity: 0.1, unit: "L" }
    ]
  }
];

const mockSubAssemblies = [
  {
    id: "sfg-glaze",
    name: "Truffle Signature Glaze Batch",
    yieldQty: 2,
    yieldUnit: "L",
    ingredients: [{ inventoryItemId: "inv-spice", quantity: 2, unit: "L" }]
  }
];

const mockPlanningMeta = {
  "inv-chicken": {
    avgUnitCostPkr: 880,
    safetyStock: 10,
    reservedStock: 5,
    blockedStock: 5,
    moq: 20,
    planningLeadTimeDays: 1,
    locationBreakdown: { "Dry Store": 0, "Cold Storage": 60, "Kitchen Line": 20 }
  },
  "inv-buns": {
    avgUnitCostPkr: 55,
    safetyStock: 50,
    reservedStock: 0,
    blockedStock: 0,
    moq: 100,
    planningLeadTimeDays: 2,
    locationBreakdown: { "Dry Store": 450, "Cold Storage": 0, "Kitchen Line": 50 }
  },
  "inv-spice": {
    avgUnitCostPkr: 0,
    safetyStock: 1,
    reservedStock: 0,
    blockedStock: 0,
    moq: 5,
    planningLeadTimeDays: 3
  }
};

test("FG-MRP: Net FG production excludes blocked/reserved FG stock, prevents double-counting sales orders, and ignores cancelled production plans", () => {
  const res = runFgBasedMrp({
    mrpRunDate: "2026-12-10",
    planningHorizonDays: 10,
    kitchenPlant: KITCHEN_PLANTS[0],
    includeScrap: false,
    menu: mockMenu,
    inventory: mockInventory,
    suppliers: mockSuppliers,
    planningMeta: mockPlanningMeta,
    subAssemblies: mockSubAssemblies,
    fgInventory: {
      "dish-zinger": { onHand: 250, reserved: 30, blocked: 20 }, // Usable = 200
      "dish-tower": { onHand: 100, reserved: 0, blocked: 0 } // Usable = 100
    },
    fgProductionPlans: [
      {
        id: "p1",
        planNumber: "FGP-1",
        menuItemId: "dish-zinger",
        kitchenPlant: KITCHEN_PLANTS[0],
        sourceType: "Confirmed Production Order",
        plannedQuantity: 1000,
        requirementDate: "2026-12-15",
        bomVersion: "v1.0",
        status: "Active",
        coversOrderIds: ["ord-covered"]
      },
      {
        id: "p-cancelled",
        planNumber: "FGP-CANCELLED",
        menuItemId: "dish-zinger",
        kitchenPlant: KITCHEN_PLANTS[0],
        sourceType: "Planned Production Order",
        plannedQuantity: 500,
        requirementDate: "2026-12-15",
        bomVersion: "v1.0",
        status: "Cancelled"
      },
      {
        id: "p2",
        planNumber: "FGP-2",
        menuItemId: "dish-tower",
        kitchenPlant: KITCHEN_PLANTS[0],
        sourceType: "Planned Production Order",
        plannedQuantity: 500,
        requirementDate: "2026-12-16",
        bomVersion: "v1.0",
        status: "Active"
      }
    ],
    orders: [
      {
        id: "ord-covered",
        status: "Preparing",
        createdAt: "2026-12-10T10:00:00Z",
        items: [{ menuItemId: "dish-zinger", quantity: 50 }]
      },
      {
        id: "ord-uncovered",
        status: "Pending",
        createdAt: "2026-12-11T10:00:00Z",
        items: [{ menuItemId: "dish-zinger", quantity: 20 }]
      }
    ]
  });

  const zinger = res.fgRequirements.find((r) => r.menuItemId === "dish-zinger");
  const tower = res.fgRequirements.find((r) => r.menuItemId === "dish-tower");

  // 1000 confirmed + 20 uncovered order (50 covered skipped, 500 cancelled skipped) = 1020 required
  assert.equal(zinger.totalRequired, 1020);
  assert.equal(zinger.usableFgStock, 200);
  assert.equal(zinger.netFgProduction, 820);
  assert.equal(res.summary.cancelledPlansCount, 1);
  assert.equal(res.summary.excludedDoubleCountOrders, 1);

  // 500 required - 100 usable = 400 net
  assert.equal(tower.netFgProduction, 400);
});

test("FG-MRP: Multi-level BOM explosion consolidates common materials, applies scrap %, builds drill-down, respects partial GR & date-gated Open POs and Open PRs", () => {
  const res = runFgBasedMrp({
    mrpRunDate: "2026-12-10",
    planningHorizonDays: 10,
    kitchenPlant: KITCHEN_PLANTS[0],
    includeScrap: true,
    defaultScrapPct: 5,
    grProcessingDays: 1,
    menu: mockMenu,
    inventory: mockInventory,
    suppliers: mockSuppliers,
    planningMeta: mockPlanningMeta,
    subAssemblies: mockSubAssemblies,
    fgInventory: {
      "dish-zinger": { onHand: 200, reserved: 0, blocked: 0 },
      "dish-tower": { onHand: 100, reserved: 0, blocked: 0 }
    },
    fgProductionPlans: [
      {
        id: "p1",
        planNumber: "FGP-1",
        menuItemId: "dish-zinger",
        kitchenPlant: KITCHEN_PLANTS[0],
        sourceType: "Confirmed Production Order",
        plannedQuantity: 1000, // net = 800 -> chicken base = 160kg (+5% = 168kg)
        requirementDate: "2026-12-15",
        bomVersion: "v1.0",
        status: "Active"
      },
      {
        id: "p2",
        planNumber: "FGP-2",
        menuItemId: "dish-tower",
        kitchenPlant: KITCHEN_PLANTS[0],
        sourceType: "Confirmed Production Order",
        plannedQuantity: 500, // net = 400 -> chicken base = 160kg (+5% = 168kg), sfg-glaze -> 40L spice (+5% = 42L)
        requirementDate: "2026-12-15",
        bomVersion: "v1.0",
        status: "Active"
      }
    ],
    purchaseOrders: [
      {
        id: "po-early-partial",
        poNumber: "PO-101",
        inventoryItemId: "inv-chicken",
        supplierName: "Punjab Fresh Poultry Co.",
        orderedQuantity: 100,
        receivedQuantity: 40, // Partial GR -> only 60 remaining!
        expectedDeliveryDate: "2026-12-14", // <= 2026-12-15 -> ELIGIBLE
        status: "Partially Received"
      },
      {
        id: "po-late",
        poNumber: "PO-102",
        inventoryItemId: "inv-chicken",
        supplierName: "Punjab Fresh Poultry Co.",
        orderedQuantity: 50,
        receivedQuantity: 0,
        expectedDeliveryDate: "2026-12-20", // > 2026-12-15 -> LATE, NOT ELIGIBLE
        status: "Sent"
      }
    ],
    requisitions: [
      {
        id: "pr-1",
        prNumber: "PR-101",
        inventoryItemId: "inv-chicken",
        quantity: 20,
        status: "Pending Approval"
      }
    ]
  });

  const chicken = res.materialAnalysis.find((m) => m.inventoryItemId === "inv-chicken");
  // Consolidated gross chicken: (800*0.2 + 400*0.4) * 1.05 = 320 * 1.05 = 336 kg
  assert.equal(chicken.grossRequired, 336);
  assert.equal(chicken.contributions.length, 2);
  // Available stock: 80 onHand - 5 reserved - 5 blocked = 70
  assert.equal(chicken.availableStock, 70);
  // Eligible Open PO = 60 (partial remaining), Late PO = 50 (excluded)
  assert.equal(chicken.eligibleOpenPoQty, 60);
  assert.equal(chicken.lateOpenPoQty, 50);
  // Open PR = 20
  assert.equal(chicken.openPrQty, 20);
  // Purchase Req: 336 + 10 (safety) - 70 (avail) - 60 (openPO) - 20 (openPR) = 196 kg
  assert.equal(chicken.purchaseRequirement, 196);
  assert.equal(chicken.leadTimeFeasible, true); // 2026-12-10 + 1 lead + 1 GR = 2026-12-12 <= 2026-12-15

  // Multi-level SFG explosion into inv-spice (no supplier -> procurement exception!)
  const spice = res.materialAnalysis.find((m) => m.inventoryItemId === "inv-spice");
  assert.equal(spice.grossRequired, 42);
  assert.equal(spice.hasException, true);
  assert.equal(res.procurementExceptions.length, 1);
  assert.equal(res.procurementExceptions[0].inventoryItemId, "inv-spice");
});

test("FG-MRP: Draft POs consolidate per supplier, separate different suppliers, prevent duplicate runs, and convert to official PO", () => {
  const mrpRun1 = runFgBasedMrp({
    mrpRunDate: "2026-12-10",
    planningHorizonDays: 7,
    kitchenPlant: KITCHEN_PLANTS[0],
    includeScrap: false,
    menu: mockMenu,
    inventory: mockInventory,
    suppliers: mockSuppliers,
    planningMeta: mockPlanningMeta,
    subAssemblies: mockSubAssemblies,
    fgInventory: {},
    fgProductionPlans: [
      {
        id: "p1",
        planNumber: "FGP-1",
        menuItemId: "dish-zinger",
        kitchenPlant: KITCHEN_PLANTS[0],
        sourceType: "Confirmed Production Order",
        plannedQuantity: 1000, // Needs 200 kg chicken & 1000 buns
        requirementDate: "2026-12-15",
        bomVersion: "v1.0",
        status: "Active"
      }
    ]
  });

  const gen1 = buildDraftPurchaseOrdersFromMrp({ mrpResult: mrpRun1, existingDraftPos: [] });
  // Chicken (sup-poultry) and Buns (sup-bakery) MUST generate 2 separate Draft POs
  assert.equal(gen1.createdDraftPos.length, 2);
  assert.equal(gen1.createdDraftPos[0].dpoNumber, "DPO-00101");
  assert.equal(gen1.createdDraftPos[1].dpoNumber, "DPO-00102");
  assert.notEqual(gen1.createdDraftPos[0].supplierId, gen1.createdDraftPos[1].supplierId);

  // Running MRP again with those existing Draft POs MUST NOT create duplicate Draft POs
  const mrpRun2 = runFgBasedMrp({
    mrpRunDate: "2026-12-10",
    planningHorizonDays: 7,
    kitchenPlant: KITCHEN_PLANTS[0],
    includeScrap: false,
    menu: mockMenu,
    inventory: mockInventory,
    suppliers: mockSuppliers,
    planningMeta: mockPlanningMeta,
    subAssemblies: mockSubAssemblies,
    fgInventory: {},
    fgProductionPlans: [
      {
        id: "p1",
        planNumber: "FGP-1",
        menuItemId: "dish-zinger",
        kitchenPlant: KITCHEN_PLANTS[0],
        sourceType: "Confirmed Production Order",
        plannedQuantity: 1000,
        requirementDate: "2026-12-15",
        bomVersion: "v1.0",
        status: "Active"
      }
    ],
    mrpDraftPos: gen1.createdDraftPos
  });

  assert.equal(mrpRun2.eligibleForDraftPo.length, 0);
  const gen2 = buildDraftPurchaseOrdersFromMrp({
    mrpResult: mrpRun2,
    existingDraftPos: gen1.createdDraftPos
  });
  assert.equal(gen2.createdDraftPos.length, 0);

  // Convert first Draft PO into official PO
  const officialPo = convertDraftPoToOfficialPo(gen1.createdDraftPos[0], [], "Ahmed Raza");
  assert.equal(officialPo.status, "Sent");
  assert.equal(officialPo.source, "FG-Based MRP");
  assert.equal(officialPo.linkedPrNumber, "DPO-00101");
  assert.equal(officialPo.items.length, 1);
  assert.ok(officialPo.totalPkr > 0);
});
