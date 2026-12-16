import test from "node:test";
import assert from "node:assert/strict";
import {
  addInventoryItemRecord,
  addSupplierRecord,
  buildCustomerOrderWhatsAppUrl,
  buildSupplierBundleWhatsAppUrl,
  buildTelHref,
  calculateOrderTotal,
  canCustomerCancelOrder,
  cancelCustomerOrder,
  computeDashboardMetrics,
  createCustomerOrder,
  createPosOrder,
  formatPKR,
  getAllowedOrderStatuses,
  getMenuItemAvailability,
  getPoGrnLineItems,
  isLowStock,
  isOrderStatusLocked,
  logInventoryWastage,
  parseVoiceCommand,
  recordPurchaseAndRestock,
  transitionOrderStatus,
  validateCheckoutForm
} from "./storeLogic.js";
import { createInitialState, RESTAURANT_WHATSAPP_NUMBER } from "../data/seedData.js";
test("formatPKR and delivery fee calculation work for Delivery and Pickup", () => {
  assert.equal(formatPKR(45e3), "PKR 45,000");
  const items = [
    {
      menuItemId: "burger-classic-zinger",
      name: "Classic Crispy Zinger",
      pricePkr: 690,
      quantity: 1,
      artwork: "crispy-zinger"
    }
  ];
  assert.equal(calculateOrderTotal(items, "Delivery"), 840);
  assert.equal(calculateOrderTotal(items, "Pickup"), 690);
});
test("validateCheckoutForm requires address for Delivery but makes it optional for Pickup", () => {
  const deliveryErr = validateCheckoutForm(
    { customerName: "Bilal", deliveryAddress: "", whatsappNumber: "+92 300 1234567" },
    "Delivery"
  );
  assert.ok(deliveryErr.deliveryAddress);
  const pickupOk = validateCheckoutForm(
    { customerName: "Bilal", deliveryAddress: "", whatsappNumber: "+92 300 1234567" },
    "Pickup"
  );
  assert.deepEqual(pickupOk, {});
});
test("createCustomerOrder creates #ORD-XXXX order and wa.me link", () => {
  const state = createInitialState();
  const order = createCustomerOrder(
    state.orders,
    [
      {
        menuItemId: "deal-crispy-zinger-box",
        name: "Crispy Zinger Box Deal",
        pricePkr: 1090,
        quantity: 1,
        artwork: "zinger-box"
      }
    ],
    {
      customerName: "Bilal Ahmed",
      deliveryAddress: "House 14-B, Gulberg III, Lahore",
      whatsappNumber: "+92 300 4567890"
    },
    "Delivery"
  );
  assert.equal(order.orderNumber, "ORD-2046");
  assert.equal(order.source, "Website");
  const url = buildCustomerOrderWhatsAppUrl(order, RESTAURANT_WHATSAPP_NUMBER);
  assert.ok(url.startsWith(`https://wa.me/${RESTAURANT_WHATSAPP_NUMBER}?text=`));
  assert.ok(decodeURIComponent(url).includes("#ORD-2046"));
});
test("Automated Recipe Deduction deducts mapped raw ingredients ONCE on Delivered status", () => {
  const state = createInitialState();
  const zinger = state.menu.find((m) => m.id === "burger-classic-zinger");
  const posOrder = createPosOrder(state.orders, {
    customerName: "Counter #9",
    phoneNumber: "",
    source: "POS (Walk-in)",
    items: [
      {
        menuItemId: zinger.id,
        name: zinger.name,
        pricePkr: zinger.pricePkr,
        quantity: 2,
        artwork: zinger.artwork
      }
    ]
  });
  const ordersWithPos = [posOrder, ...state.orders];
  const mid = transitionOrderStatus(ordersWithPos, state.inventory, state.menu, posOrder.id, "Out for Delivery");
  assert.equal(mid.deductedItems.length, 0);
  const delivered = transitionOrderStatus(mid.orders, mid.inventory, state.menu, posOrder.id, "Delivered");
  const chickenAfter = delivered.inventory.find((i) => i.id === "inv-chicken");
  const bunsAfter = delivered.inventory.find((i) => i.id === "inv-buns");
  const maidaAfter = delivered.inventory.find((i) => i.id === "inv-maida");
  assert.equal(chickenAfter.currentStock, 3.9);
  assert.equal(bunsAfter.currentStock, 84);
  assert.equal(maidaAfter.currentStock, 17.94);
  const repeated = transitionOrderStatus(delivered.orders, delivered.inventory, state.menu, posOrder.id, "Delivered");
  assert.equal(repeated.deductedItems.length, 0);
});
test("Live Stock Sync marks menu items Out of Stock when key raw ingredient hits 0 via wastage", () => {
  const state = createInitialState();
  const zinger = state.menu.find((m) => m.id === "burger-classic-zinger");
  assert.equal(getMenuItemAvailability(zinger, state.inventory).available, true);
  const wasted = logInventoryWastage(state.inventory, state.wastageLogs, "inv-chicken", 5, "Power outage spoilage");
  assert.equal(wasted.updatedItem?.currentStock, 0);
  assert.equal(wasted.becameOutOfStock, true);
  const avail = getMenuItemAvailability(zinger, wasted.inventory);
  assert.equal(avail.available, false);
  assert.ok(avail.missingIngredients.includes("Chicken Fillets"));
  const cola = state.menu.find((m) => m.id === "drink-craft-cola");
  assert.equal(getMenuItemAvailability(cola, wasted.inventory).available, true);
});
test("recordPurchaseAndRestock generates GRN-XXXXXX and recovers Low Stock back to In Stock", () => {
  const state = createInitialState();
  const chickenBefore = state.inventory.find((i) => i.id === "inv-chicken");
  assert.equal(isLowStock(chickenBefore), true);
  const res = recordPurchaseAndRestock(state.purchases, state.inventory, {
    inventoryItemId: "inv-chicken",
    quantityReceived: 20,
    totalCostPkr: 19600,
    supplierName: "Punjab Fresh Poultry Co.",
    paymentStatus: "Paid"
  });
  assert.equal(res.purchaseRecord?.grnNumber, "GRN-261105");
  assert.equal(res.recoveredFromLowStock, true);
  assert.equal(res.inventory.find((i) => i.id === "inv-chicken").currentStock, 24.2);
});
test("parseVoiceCommand parses all 3 quick chips and custom voice commands accurately", () => {
  const state = createInitialState();
  const lowStock = parseVoiceCommand("Check low stock", state.inventory, state.menu);
  assert.equal(lowStock.modal, "restock-supplier");
  const receive = parseVoiceCommand("Receive 20 kg chicken", state.inventory, state.menu);
  assert.equal(receive.modal, "receive-stock");
  assert.equal(receive.inventoryItemId, "inv-chicken");
  assert.equal(receive.quantity, 20);
  const pos = parseVoiceCommand("Add 2 Zinger burgers POS order", state.inventory, state.menu);
  assert.equal(pos.modal, "pos-order");
  assert.equal(pos.menuItemId, "burger-classic-zinger");
  assert.equal(pos.quantity, 2);
});
test("Supplier call tel: and bundled low-stock WhatsApp URLs format correctly", () => {
  const state = createInitialState();
  const updatedSuppliers = addSupplierRecord(state.suppliers, {
    name: "Khyber Spice Co.",
    category: "Dry Goods / Maida",
    contactPerson: "Bilal Khan",
    phoneNumber: "0300-9988776",
    whatsappNumber: "0300-9988776",
    leadTime: "Same day"
  });
  assert.equal(updatedSuppliers.length, state.suppliers.length + 1);
  assert.equal(buildTelHref(updatedSuppliers[0].phoneNumber), "tel:+923009988776");
  const poultry = state.suppliers.find((s) => s.id === "sup-punjab-poultry");
  const wa = buildSupplierBundleWhatsAppUrl(
    poultry,
    state.inventory.filter((i) => i.supplierId === poultry.id)
  );
  assert.ok(wa.startsWith("https://wa.me/923004112233?text="));
  assert.ok(decodeURIComponent(wa).includes("Chicken Fillets"));
});
test("Customer can cancel Pending or Preparing orders, but cannot cancel Out for Delivery or Delivered orders", () => {
  const state = createInitialState();
  const webOrder = createCustomerOrder(
    state.orders,
    [
      {
        menuItemId: "burger-classic-zinger",
        name: "Classic Crispy Zinger",
        pricePkr: 690,
        quantity: 2,
        artwork: "crispy-zinger"
      }
    ],
    {
      customerName: "Ayesha Khan",
      deliveryAddress: "Block H, Gulberg II, Lahore",
      whatsappNumber: "+92 321 9876543"
    },
    "Delivery"
  );
  const allOrders = [webOrder, ...state.orders];
  const beforeMetrics = computeDashboardMetrics(allOrders, state.inventory, state.purchases);

  assert.equal(canCustomerCancelOrder(webOrder).allowed, true);
  const res = cancelCustomerOrder(allOrders, webOrder.id, "Changed my mind", "Customer", "2026-12-07T10:00:00.000Z");
  assert.equal(res.error, null);
  assert.equal(res.cancelledOrder?.status, "Cancelled");
  assert.equal(res.cancelledOrder?.cancelledBy, "Customer");
  assert.equal(res.cancelledOrder?.cancelReason, "Changed my mind");
  assert.equal(res.cancelledOrder?.cancelledAt, "2026-12-07T10:00:00.000Z");

  // Cancelled order must be excluded from Gross Sales and active orders count
  const afterMetrics = computeDashboardMetrics(res.orders, state.inventory, state.purchases);
  assert.equal(afterMetrics.todayRevenuePkr, beforeMetrics.todayRevenuePkr - webOrder.totalPkr);
  assert.equal(afterMetrics.activeOrdersCount, beforeMetrics.activeOrdersCount - 1);
  assert.equal(afterMetrics.cancelledOrdersCount, beforeMetrics.cancelledOrdersCount + 1);

  // Cannot cancel an already cancelled order again
  const duplicateRes = cancelCustomerOrder(res.orders, webOrder.id, "Duplicate", "Customer");
  assert.ok(duplicateRes.error);

  // Cannot cancel Out for Delivery or Delivered order as customer
  const dispatchedOrder = { ...webOrder, id: "ord-dispatched", status: "Out for Delivery" };
  assert.equal(canCustomerCancelOrder(dispatchedOrder).allowed, false);
  const blockedRes = cancelCustomerOrder([dispatchedOrder], dispatchedOrder.id, "Too late", "Customer");
  assert.ok(blockedRes.error);
  assert.equal(blockedRes.cancelledOrder, null);
});
test("SRS Page 12 addInventoryItemRecord stores leadDays, procurementType, and conditional supplier", () => {
  const state = createInitialState();
  const draftUpdated = addInventoryItemRecord(state.inventory, state.suppliers, {
    sku: "RM-201",
    name: "Smoked Paprika Powder",
    unit: "kg",
    currentStock: 6,
    reorderLevel: 4,
    leadDays: 3,
    procurementType: "Draft PO",
    supplierId: ""
  });
  assert.equal(draftUpdated[0].sku, "RM-201");
  assert.equal(draftUpdated[0].leadDays, 3);
  assert.equal(draftUpdated[0].procurementType, "Draft PO");
  assert.equal(draftUpdated[0].supplierId, "");

  const autoUpdated = addInventoryItemRecord(draftUpdated, state.suppliers, {
    sku: "RM-202",
    name: "Brioche Mini Sliders",
    unit: "pcs",
    currentStock: 100,
    reorderLevel: 40,
    leadDays: 2,
    procurementType: "Automatic Purchase order to Supplier",
    supplierId: "sup-punjab-poultry"
  });
  assert.equal(autoUpdated[0].procurementType, "Automatic Purchase order to Supplier");
  assert.equal(autoUpdated[0].supplierId, "sup-punjab-poultry");
  assert.equal(autoUpdated[0].supplierName, "Punjab Fresh Poultry Co.");
});
test("SRS Page 13 getPoGrnLineItems maps multi-line PO items and single-line fallback with remaining qty", () => {
  const multiPo = {
    id: "po-1",
    poNumber: "PO-261101",
    items: [
      { inventoryItemId: "inv-chicken", materialName: "Chicken Fillets", orderedQuantity: 25, receivedQuantity: 10, unit: "kg", unitPricePkr: 980 },
      { inventoryItemId: "inv-buns", materialName: "Brioche Buns", orderedQuantity: 120, receivedQuantity: 0, unit: "pcs", unitPricePkr: 55 }
    ]
  };
  const multiRows = getPoGrnLineItems(multiPo);
  assert.equal(multiRows.length, 2);
  assert.equal(multiRows[0].qty, 15);
  assert.equal(multiRows[1].qty, 120);
  assert.ok(multiRows[0].batchNumber.startsWith("BCH-PO261101-1"));

  const singlePo = {
    id: "po-2",
    poNumber: "PO-261102",
    inventoryItemId: "inv-oil",
    materialName: "Cooking Oil",
    orderedQuantity: 30,
    receivedQuantity: 5,
    unit: "L",
    unitPricePkr: 520
  };
  const singleRows = getPoGrnLineItems(singlePo);
  assert.equal(singleRows.length, 1);
  assert.equal(singleRows[0].qty, 25);
  assert.equal(singleRows[0].unit, "L");
});

test("Delivered and Cancelled orders are locked and cannot revert to Pending, Preparing, or Ready", () => {
  assert.equal(isOrderStatusLocked("Delivered"), true);
  assert.equal(isOrderStatusLocked("Cancelled"), true);
  assert.equal(isOrderStatusLocked("Pending"), false);
  assert.deepEqual(getAllowedOrderStatuses("Delivered"), ["Delivered"]);
  assert.deepEqual(getAllowedOrderStatuses("Cancelled"), ["Cancelled"]);
  assert.deepEqual(getAllowedOrderStatuses("Ready"), ["Ready", "Delivered"]);

  const state = createInitialState();
  const deliveredOrder = state.orders.find((o) => o.status === "Delivered");
  assert.ok(deliveredOrder);
  const revertAttempt = transitionOrderStatus(
    state.orders,
    state.inventory,
    state.menu,
    deliveredOrder.id,
    "Pending"
  );
  assert.equal(
    revertAttempt.orders.find((o) => o.id === deliveredOrder.id)?.status,
    "Delivered"
  );
  const revertReady = transitionOrderStatus(
    state.orders,
    state.inventory,
    state.menu,
    deliveredOrder.id,
    "Ready"
  );
  assert.equal(
    revertReady.orders.find((o) => o.id === deliveredOrder.id)?.status,
    "Delivered"
  );
});


