import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState } from "../data/seedData.js";
import { INITIAL_ERP_STATE } from "../data/erpSeedData.js";
import {
  buildOrderDeductionPopupPayload,
  buildRecipesExcelRows,
  calculateItemWiseSalesAnalysis,
  consumeInventoryBatches,
  createLinkedSalesInvoiceFromOrder,
  getBatchLifecycleStatus,
  parseAndImportJournalEntriesRows,
  parseAndImportMaterialsCsv,
  parseAndImportRecipesRows,
  parseAndImportSalesOrdersRows,
  parseAndImportSupplierCsv,
  RECIPE_BOM_EXCEL_HEADERS,
  syncAllDeliveredOrdersToSalesInvoices,
  syncDeliveredOrderToSalesInvoice,
  validateNewRecipePayload,
  validateSingleMaterialEntry
} from "./erpAdvancedLogic.js";
import { buildSalesInvoicePdfBytes } from "./invoicePdf.js";
import { buildStyledExcelBytes, buildStyledExcelWorkbook } from "./excelExport.js";

test("Module 2: validateNewRecipePayload requires Component, Quantity, and Unit of Measurement", () => {
  const state = createInitialState();

  const missingComp = validateNewRecipePayload(
    {
      name: "Spicy Smash Burger",
      pricePkr: 790,
      components: [{ inventoryItemId: "", quantity: 1, unit: "" }]
    },
    state.inventory
  );
  assert.equal(missingComp.valid, false);
  assert.ok(missingComp.errors.some((e) => e.includes("Component")));
  assert.ok(missingComp.errors.some((e) => e.includes("Unit of Measurement")));

  const valid = validateNewRecipePayload(
    {
      name: "Spicy Smash Burger",
      category: "Signature Burgers",
      pricePkr: 790,
      description: "Double smashed crispy patty",
      components: [
        { inventoryItemId: "inv-chicken", quantity: 0.18, unit: "kg" },
        { inventoryItemId: "inv-buns", quantity: 1, unit: "pcs" }
      ]
    },
    state.inventory
  );
  assert.equal(valid.valid, true);
  assert.equal(valid.normalized.name, "Spicy Smash Burger");
  assert.equal(valid.normalized.recipe.length, 2);
});

test("Module 3: parseAndImportSupplierCsv validates columns, imports suppliers & mappings, and prevents duplicates", () => {
  const state = createInitialState();

  const badCsv = parseAndImportSupplierCsv("Category,Email\nBakery,test@example.com", state.suppliers, [], state.inventory);
  assert.equal(badCsv.ok, false);
  assert.match(badCsv.errors[0], /Missing required CSV column/);

  const goodCsv = [
    "Supplier Name,Category,Contact Person,Phone,Email,Lead Time Days,Material,Contracted Price,MOQ",
    "Karachi Spice Traders,Spices,Zafar Ali,+92 300 1231231,sales@kspices.pk,2,Seasoned Flour / Maida,165,30",
    "Karachi Spice Traders,Spices,Zafar Ali,+92 300 1231231,sales@kspices.pk,2,Seasoned Flour / Maida,165,30",
    "Punjab Fresh Poultry Co.,Poultry,Tariq,+92 300 4112233,orders@punjabpoultry.pk,1,Brioche Burger Buns,52,100"
  ].join("\n");

  const res = parseAndImportSupplierCsv(goodCsv, state.suppliers, INITIAL_ERP_STATE.supplierMappings, state.inventory);
  assert.equal(res.ok, true);
  assert.equal(res.newSuppliers.length, 1);
  assert.equal(res.newMappings.length, 2);
  assert.equal(res.skippedDuplicates, 1);
});

test("Module 5: parseAndImportMaterialsCsv validates all 4 mandatory columns and rejects missing columns", () => {
  const bad = parseAndImportMaterialsCsv("Material,Quantity\nBrioche Buns,100", []);
  assert.equal(bad.ok, false);
  assert.match(bad.errors[0], /Delivery Date/);
  assert.match(bad.errors[0], /Net Price/);

  const goodCsv = [
    "Material,Quantity,Delivery Date,Net Price,Unit,Supplier",
    "Smoked Chipotle Glaze,12,2026-12-14,7200,L,Al-Fajar Dairy & Gourmet Sauces",
    "Smoked Chipotle Glaze,12,2026-12-14,7200,L,Al-Fajar Dairy & Gourmet Sauces"
  ].join("\n");
  const res = parseAndImportMaterialsCsv(goodCsv, INITIAL_ERP_STATE.materialEntries);
  assert.equal(res.ok, true);
  assert.equal(res.importedRows.length, 1);
  assert.equal(res.skippedDuplicates, 1);
  assert.equal(res.importedRows[0].netPricePkr, 7200);

  const manualValid = validateSingleMaterialEntry(
    { material: "Sesame Brioche Buns", quantity: 80, deliveryDate: "2026-12-15", netPricePkr: 4400 },
    []
  );
  assert.equal(manualValid.valid, true);
});

test("Module 6: FEFO consumes Cheddar Cheese Batch 1 (74 exp Dec 28) first, depletes to 0, triggers single Supplier Notification, and deducts remainder from Batch 2 (100 exp Jan 31)", () => {
  const state = createInitialState();
  const erp = structuredClone(INITIAL_ERP_STATE);

  // Confirm batches remain separate
  const cheeseBatches = erp.batches.filter((b) => b.inventoryItemId === "inv-cheese");
  assert.equal(cheeseBatches.length, 2);
  assert.equal(cheeseBatches[0].remainingQuantity, 74);
  assert.equal(cheeseBatches[1].remainingQuantity, 100);

  // Consume 80 slices via FEFO -> Batch 1 (74) goes to 0 (Depleted), Batch 2 (100) goes to 94
  const res = consumeInventoryBatches({
    batches: erp.batches,
    inventory: state.inventory,
    suppliers: state.suppliers,
    existingNotifications: erp.supplierNotifications,
    processedTxIds: erp.processedBatchTxIds,
    inventoryItemId: "inv-cheese",
    quantity: 80,
    mode: "FEFO",
    transactionId: "tx-cheese-80",
    actorName: "Chef Bilal Qureshi",
    nowIso: "2026-12-10T10:00:00.000Z"
  });

  assert.equal(res.ok, true);
  assert.equal(res.totalDeducted, 80);
  const b1 = res.nextBatches.find((b) => b.id === "bat-cheese-1");
  const b2 = res.nextBatches.find((b) => b.id === "bat-cheese-2");
  assert.equal(b1.remainingQuantity, 0);
  assert.equal(b1.qualityStatus, "Depleted");
  assert.equal(getBatchLifecycleStatus(b1, "2026-12-10"), "Depleted");
  assert.equal(b2.remainingQuantity, 94);
  assert.equal(res.nextInventory.find((i) => i.id === "inv-cheese").currentStock, 94);
  assert.equal(res.newLogs.length, 2);

  // Automatic Supplier Notification created once for depleted Batch 1
  assert.equal(res.newNotifications.length, 1);
  assert.equal(res.newNotifications[0].batchNumber, "BCH-CHZ-01");
  assert.equal(res.newNotifications[0].supplierName, "Al-Fajar Dairy & Gourmet Sauces");
  assert.equal(res.newNotifications[0].remainingQuantity, 0);
  assert.equal(res.newNotifications[0].depletionStatus, "Depleted");
  assert.match(res.newNotifications[0].deliveryStatus, /Pending \(Mock/);

  // Idempotency guard prevents duplicate deduction on same transactionId
  const dupTx = consumeInventoryBatches({
    batches: res.nextBatches,
    inventory: res.nextInventory,
    suppliers: state.suppliers,
    existingNotifications: [...erp.supplierNotifications, ...res.newNotifications],
    processedTxIds: res.nextProcessedTxIds,
    inventoryItemId: "inv-cheese",
    quantity: 80,
    mode: "FEFO",
    transactionId: "tx-cheese-80",
    nowIso: "2026-12-10T10:01:00.000Z"
  });
  assert.equal(dupTx.ok, false);
  assert.equal(dupTx.duplicateTransaction, true);

  // Override requires reason; expired batch blocked without exception
  const badOverride = consumeInventoryBatches({
    batches: erp.batches,
    inventory: state.inventory,
    suppliers: state.suppliers,
    inventoryItemId: "inv-cheese",
    quantity: 10,
    overrideBatchId: "bat-cheese-2",
    overrideReason: "",
    transactionId: "tx-ov-1",
    nowIso: "2026-12-10T10:02:00.000Z"
  });
  assert.equal(badOverride.ok, false);
  assert.match(badOverride.error, /reason/i);

  const expiredBlocked = consumeInventoryBatches({
    batches: erp.batches,
    inventory: state.inventory,
    suppliers: state.suppliers,
    inventoryItemId: "inv-sauce",
    quantity: 1,
    overrideBatchId: "bat-sauce-exp",
    overrideReason: "Testing expired guard",
    allowExpiredException: false,
    transactionId: "tx-exp-1",
    nowIso: "2026-12-10T10:02:00.000Z"
  });
  assert.equal(expiredBlocked.ok, false);
  assert.match(expiredBlocked.error, /Expired/);
});

test("Module 7: calculateItemWiseSalesAnalysis computes strictly line-item sales within date range and handles No Sales Found", () => {
  const state = createInitialState();

  const badDates = calculateItemWiseSalesAnalysis({
    orders: state.orders,
    menu: state.menu,
    menuItemId: "burger-classic-zinger",
    startDate: "2026-12-12",
    endDate: "2026-12-08"
  });
  assert.equal(badDates.ok, false);

  // Classic Crispy Zinger appears in ORD-2045 (qty 2, Dec 10), ORD-2043 (qty 3, Dec 09), ORD-2041 (qty 1, Dec 07)
  // Total qty = 6, gross = 6 * 690 = 4140, orders = 3
  const report = calculateItemWiseSalesAnalysis({
    orders: state.orders,
    menu: state.menu,
    menuItemId: "burger-classic-zinger",
    startDate: "2026-12-07",
    endDate: "2026-12-10"
  });
  assert.equal(report.ok, true);
  assert.equal(report.hasSales, true);
  assert.equal(report.selectedItemName, "Classic Crispy Zinger");
  assert.equal(report.totalQuantitySold, 6);
  assert.equal(report.totalOrders, 3);
  assert.equal(report.grossSalesPkr, 4140);
  assert.equal(report.unitSellingPricePkr, 690);
  assert.equal(report.averageSellingPricePkr, 690);
  assert.equal(report.netSalesPkr, report.grossSalesPkr - report.discountsAppliedPkr);
  assert.equal(report.totalSalesRevenuePkr, report.netSalesPkr + report.taxesPkr);

  // Empty range returns hasSales: false
  const empty = calculateItemWiseSalesAnalysis({
    orders: state.orders,
    menu: state.menu,
    menuItemId: "burger-classic-zinger",
    startDate: "2025-01-01",
    endDate: "2025-01-05"
  });
  assert.equal(empty.ok, true);
  assert.equal(empty.hasSales, false);
  assert.equal(empty.totalQuantitySold, 0);
});

test("Module 4, 8 & 9: createLinkedSalesInvoiceFromOrder prevents duplicates and buildSalesInvoicePdfBytes outputs valid PDF", () => {
  const state = createInitialState();
  const erp = structuredClone(INITIAL_ERP_STATE);
  const targetOrder = state.orders.find((o) => o.orderNumber === "ORD-2044");

  const created = createLinkedSalesInvoiceFromOrder(targetOrder, erp.salesInvoices, 16, "2026-12-10T11:00:00.000Z");
  assert.equal(created.ok, true);
  assert.equal(created.invoice.invoiceNumber, "INV-2044");
  assert.equal(created.invoice.orderNumber, "ORD-2044");
  assert.equal(created.invoice.items.length, 2);

  // Duplicate prevention
  const dup = createLinkedSalesInvoiceFromOrder(targetOrder, [created.invoice, ...erp.salesInvoices], 16);
  assert.equal(dup.ok, false);
  assert.equal(dup.duplicate, true);

  // Valid PDF 1.4 byte stream
  const pdfBytes = buildSalesInvoicePdfBytes(created.invoice, erp.systemSettings);
  const pdfText = new TextDecoder().decode(pdfBytes);
  assert.ok(pdfText.startsWith("%PDF-1.4"));
  assert.ok(pdfText.includes("INV-2044"));
  assert.ok(pdfText.includes("Double Crunch Tower"));
  assert.ok(pdfText.includes("%%EOF"));
});

test("Module 13: buildOrderDeductionPopupPayload reports deducted amounts, low backup (<=10 burgers), and per-material suppliers", () => {
  const state = createInitialState();
  const erp = structuredClone(INITIAL_ERP_STATE);
  const order = state.orders.find((o) => o.orderNumber === "ORD-2045");

  // Simulate Brioche Burger Buns dropping to 10 pcs backup after delivery
  const adjustedInventory = state.inventory.map((i) =>
    i.id === "inv-buns" ? { ...i, currentStock: 10 } : i
  );

  const report = buildOrderDeductionPopupPayload({
    order,
    deductedItems: [
      { id: "inv-chicken", name: "Chicken Fillets", amount: 0.36, unit: "kg", newStock: 3.14 },
      { id: "inv-buns", name: "Brioche Burger Buns", amount: 2, unit: "pcs", newStock: 10 }
    ],
    inventory: adjustedInventory,
    suppliers: state.suppliers,
    menu: state.menu,
    supplierMappings: erp.supplierMappings
  });

  assert.equal(report.orderNumber, "ORD-2045");
  assert.equal(report.totalDeductedMaterials, 2);
  assert.ok(report.lowBackupCount >= 1);

  const bunsRow = report.materials.find((m) => m.inventoryItemId === "inv-buns");
  assert.ok(bunsRow);
  assert.equal(bunsRow.deductedAmount, 2);
  assert.equal(bunsRow.remainingStock, 10);
  assert.equal(bunsRow.isLowBackup, true);
  assert.equal(bunsRow.estimatedServingsLeft, 10);
  assert.equal(bunsRow.supplier.name, "Lahore Artisan Bakehouse");
  assert.ok(bunsRow.supplier.phoneNumber.includes("+92"));

  const chickenRow = report.materials.find((m) => m.inventoryItemId === "inv-chicken");
  assert.ok(chickenRow);
  assert.equal(chickenRow.supplier.name, "Punjab Fresh Poultry Co.");
  assert.notEqual(chickenRow.supplier.id, bunsRow.supplier.id);
});

test("Excel Export: buildStyledExcelWorkbook produces prominent highlighted headers distinct from listing content", () => {
  const { worksheet } = buildStyledExcelWorkbook({
    sheetName: "All Sales Orders",
    reportTitle: "BiteFlow Burgers — All Sales Orders",
    headers: ["Order #", "Customer", "Status", "Total (PKR)"],
    rows: [
      ["ORD-2045", "Zainab Tariq", "Delivered", 1380],
      ["ORD-2044", "Usman Farooq", "Delivered", 1740]
    ],
    numericColumnIndices: [3]
  });

  // Row 1 merged title banner
  assert.equal(worksheet["!merges"].length, 1);
  assert.equal(worksheet["A1"].s.fill.fgColor.rgb, "B45309");

  // Row 2 highlighted dark charcoal header with bold gold uppercase text
  assert.equal(worksheet["A2"].v, "ORDER #");
  assert.equal(worksheet["A2"].s.fill.fgColor.rgb, "1E1B18");
  assert.equal(worksheet["A2"].s.font.bold, true);
  assert.equal(worksheet["A2"].s.font.color.rgb, "FDE047");
  assert.equal(worksheet["D2"].s.alignment.horizontal, "right");

  // Row 3+ distinct listing rows with alternating fills
  assert.equal(worksheet["A3"].s.fill.fgColor.rgb, "FFFFFF");
  assert.equal(worksheet["A3"].s.font.bold, false);
  assert.equal(worksheet["A4"].s.fill.fgColor.rgb, "FAF6EC");
  assert.notEqual(worksheet["A2"].s.fill.fgColor.rgb, worksheet["A3"].s.fill.fgColor.rgb);

  // AutoFilter & column widths configured
  assert.equal(worksheet["!autofilter"].ref, "A2:D4");
  assert.equal(worksheet["!cols"].length, 4);

  // Valid .xlsx ZIP magic header ("PK")
  const bytes = buildStyledExcelBytes({
    sheetName: "Sales",
    reportTitle: "Sales Report",
    headers: ["Order #", "Total"],
    rows: [["ORD-2045", 1380]],
    numericColumnIndices: [1]
  });
  assert.ok(bytes.length > 500);
  assert.equal(bytes[0], 0x50); // 'P'
  assert.equal(bytes[1], 0x4b); // 'K'
});

test("Module 14: Recipes & BoM Export/Import uses exact Add New Recipe modal fields", () => {
  const state = createInitialState();
  assert.deepEqual(RECIPE_BOM_EXCEL_HEADERS, [
    "Recipe Name",
    "Category",
    "Selling Price (PKR)",
    "Prep Time (Minutes)",
    "Description",
    "Component",
    "Quantity",
    "Unit of Measurement"
  ]);

  const exportedRows = buildRecipesExcelRows(state.menu, state.inventory);
  assert.ok(exportedRows.length >= state.menu.length);
  assert.equal(exportedRows[0].length, 8);

  const importRows = [
    RECIPE_BOM_EXCEL_HEADERS,
    ["Truffle Smash Burger", "Signature Burgers", "980", "12", "Double smash with truffle glaze", "Chicken Fillets", "0.2", "kg"],
    ["Truffle Smash Burger", "Signature Burgers", "980", "12", "Double smash with truffle glaze", "Brioche Burger Buns", "1", "pcs"]
  ];
  const res = parseAndImportRecipesRows(importRows, state.menu, state.inventory);
  assert.equal(res.ok, true);
  assert.equal(res.createdRecipes.length, 1);
  assert.equal(res.createdRecipes[0].name, "Truffle Smash Burger");
  assert.equal(res.createdRecipes[0].pricePkr, 980);
  assert.equal(res.createdRecipes[0].recipe.length, 2);
  assert.equal(res.createdRecipes[0].recipe[0].inventoryItemId, "inv-chicken");
});

test("Module 15 & 16: Sales Orders & General Ledger CSV import skip duplicates and validate rows", () => {
  const state = createInitialState();
  const erp = structuredClone(INITIAL_ERP_STATE);

  const salesRes = parseAndImportSalesOrdersRows(
    [
      ["Order #", "Customer", "Channel", "Items Ordered", "Payment", "Status", "Total (PKR)"],
      ["ORD-9901", "Bilal Ahmed", "Website", "2x Classic Crispy Zinger", "Cash on Delivery", "Delivered", "1580"],
      ["ORD-2045", "Duplicate Order", "Website", "1x Classic Crispy Zinger", "Cash", "Pending", "790"]
    ],
    state.orders,
    state.menu
  );
  assert.equal(salesRes.ok, true);
  assert.equal(salesRes.newOrders.length, 1);
  assert.equal(salesRes.skippedDuplicates, 1);
  assert.equal(salesRes.newOrders[0].orderNumber, "ORD-9901");

  const glRes = parseAndImportJournalEntriesRows(
    [
      ["Entry #", "Date", "Reference", "Description", "Debit Account", "Credit Account", "Amount (PKR)"],
      ["JE-9901", "2026-12-15", "REF-99", "Imported Cash Sale", "1010 · Cash Drawer", "4000 · Sales Revenue", "4500"]
    ],
    erp.journalEntries
  );
  assert.equal(glRes.ok, true);
  assert.equal(glRes.newEntries.length, 1);
  assert.equal(glRes.newEntries[0].amountPkr, 4500);
});

test("Module 17: Delivered orders auto-sync to Sales Invoices & Pay with Collect Payment for COD and Paid for Card", () => {
  const state = createInitialState();
  const erp = structuredClone(INITIAL_ERP_STATE);

  const codOrder = {
    id: "ord-cod-1",
    orderNumber: "ORD-3001",
    customerName: "Hassan Raza",
    source: "Website",
    paymentMethod: "Cash on Delivery",
    status: "Delivered",
    totalPkr: 2450,
    subtotalPkr: 2450,
    items: [{ menuItemId: "burger-classic-zinger", name: "Classic Crispy Zinger", quantity: 2, pricePkr: 790 }]
  };
  const cardOrder = {
    id: "ord-card-1",
    orderNumber: "ORD-3002",
    customerName: "Sara Khan",
    source: "POS Dine-In",
    paymentMethod: "Card",
    status: "Delivered",
    totalPkr: 1650,
    subtotalPkr: 1650,
    items: [{ menuItemId: "burger-classic-zinger", name: "Classic Crispy Zinger", quantity: 2, pricePkr: 790 }]
  };

  const codSync = syncDeliveredOrderToSalesInvoice(codOrder, erp.salesInvoices, 16);
  assert.equal(codSync.created, true);
  assert.equal(codSync.invoice.status, "Unpaid (COD)");
  assert.equal(codSync.invoice.paidPkr, 0);

  const cardSync = syncDeliveredOrderToSalesInvoice(cardOrder, codSync.nextSalesInvoices, 16);
  assert.equal(cardSync.created, true);
  assert.equal(cardSync.invoice.status, "Paid");
  assert.equal(cardSync.invoice.paidPkr, 1650);

  // Batch sync is idempotent and creates no duplicates
  const batchAgain = syncAllDeliveredOrdersToSalesInvoices([codOrder, cardOrder], cardSync.nextSalesInvoices, 16);
  assert.equal(batchAgain.changed, false);
  assert.equal(batchAgain.createdCount, 0);
});
