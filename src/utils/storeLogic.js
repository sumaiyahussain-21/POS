const FREE_DELIVERY_THRESHOLD_PKR = 1e3;
const STANDARD_DELIVERY_FEE_PKR = 150;
function formatPKR(amount) {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `PKR ${safe.toLocaleString("en-PK")}`;
}
function formatStockQuantity(quantity, unit) {
  const rounded = Math.round(quantity * 100) / 100;
  const formatted = Number.isInteger(rounded) ? rounded.toString() : rounded.toFixed(2).replace(/0$/, "");
  return `${formatted} ${unit}`;
}
function calculateCartSubtotal(items) {
  return items.reduce((sum, item) => sum + item.pricePkr * item.quantity, 0);
}
function calculateCartCount(items) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}
function calculateDeliveryFee(subtotalPkr, fulfillment = "Delivery") {
  if (fulfillment === "Pickup" || subtotalPkr <= 0 || subtotalPkr >= FREE_DELIVERY_THRESHOLD_PKR) {
    return 0;
  }
  return STANDARD_DELIVERY_FEE_PKR;
}
function calculateOrderTotal(items, fulfillment = "Delivery") {
  const subtotal = calculateCartSubtotal(items);
  return subtotal + calculateDeliveryFee(subtotal, fulfillment);
}
function isLowStock(item) {
  return item.currentStock <= item.reorderLevel;
}
function isOutOfStockItem(item) {
  return item.currentStock <= 0;
}
function getMenuItemAvailability(menuItem, inventory) {
  const invById = new Map(inventory.map((i) => [i.id, i]));
  const missingIngredients = [];
  for (const req of menuItem.recipe) {
    const stockItem = invById.get(req.inventoryItemId);
    if (!stockItem) continue;
    if (stockItem.currentStock <= 0 || stockItem.currentStock < req.quantity) {
      missingIngredients.push(stockItem.name);
    }
  }
  return {
    available: missingIngredients.length === 0,
    missingIngredients
  };
}
function sanitizeWhatsAppPhone(raw) {
  const digits = raw.replace(/[^\d]/g, "");
  if (digits.startsWith("03") && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  return digits;
}
function buildTelHref(phone) {
  const clean = sanitizeWhatsAppPhone(phone);
  return `tel:+${clean}`;
}
function validateCheckoutForm(form, fulfillment = "Delivery") {
  const errors = {};
  if (!form.customerName.trim() || form.customerName.trim().length < 2) {
    errors.customerName = "Please enter your full name (at least 2 characters).";
  }
  if (fulfillment === "Delivery" && (!form.deliveryAddress.trim() || form.deliveryAddress.trim().length < 8)) {
    errors.deliveryAddress = "Please enter a complete delivery address.";
  }
  const digits = sanitizeWhatsAppPhone(form.whatsappNumber);
  if (digits.length < 10 || digits.length > 15) {
    errors.whatsappNumber = "Enter a valid WhatsApp / phone number (e.g. +92 300 1234567).";
  }
  return errors;
}
function generateNextOrderNumber(existingOrders) {
  let maxNum = 2045;
  for (const order of existingOrders) {
    const match = order.orderNumber.match(/(\d+)$/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }
  return `ORD-${maxNum + 1}`;
}
function generateNextGrnNumber(existingPurchases) {
  let maxNum = 261104;
  for (const record of existingPurchases) {
    const match = record.grnNumber.match(/(\d+)$/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }
  return `GRN-${maxNum + 1}`;
}
function createCustomerOrder(existingOrders, cartItems, form, fulfillment = "Delivery", nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
  const orderNumber = generateNextOrderNumber(existingOrders);
  return {
    id: `ord-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
    orderNumber,
    customerName: form.customerName.trim(),
    deliveryAddress: fulfillment === "Pickup" ? form.deliveryAddress.trim() || "Self-Pickup \xB7 Gulberg III Counter" : form.deliveryAddress.trim(),
    whatsappNumber: form.whatsappNumber.trim(),
    items: cartItems.map((item) => ({ ...item })),
    totalPkr: calculateOrderTotal(cartItems, fulfillment),
    status: "Pending",
    source: "Website",
    fulfillmentType: fulfillment,
    createdAt: nowIso,
    inventoryDeducted: false
  };
}
function createPosOrder(existingOrders, input, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
  const orderNumber = generateNextOrderNumber(existingOrders);
  const total = calculateCartSubtotal(input.items);
  return {
    id: `ord-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
    orderNumber,
    customerName: input.customerName.trim() || `${input.source} Guest`,
    deliveryAddress: input.source === "POS (Phone)" ? "Phone Order \xB7 Express Dispatch" : `${input.source} \xB7 Gulberg III`,
    whatsappNumber: input.phoneNumber.trim() || "Counter Guest",
    items: input.items.map((item) => ({ ...item })),
    totalPkr: total,
    status: "Preparing",
    source: input.source,
    fulfillmentType: input.source === "POS (Phone)" ? "Delivery" : "Pickup",
    createdAt: nowIso,
    inventoryDeducted: false
  };
}
function buildCustomerOrderWhatsAppMessage(order) {
  const subtotal = calculateCartSubtotal(order.items);
  const deliveryFee = Math.max(0, order.totalPkr - subtotal);
  const lines = [
    `*New ${order.fulfillmentType} Order \u2014 BiteFlow Burgers*`,
    `Order ID: #${order.orderNumber}`,
    `Customer: ${order.customerName}`,
    `Phone: ${order.whatsappNumber}`,
    `${order.fulfillmentType === "Pickup" ? "Pickup" : "Address"}: ${order.deliveryAddress}`,
    ``,
    `*Order Items:*`,
    ...order.items.map(
      (item) => `- ${item.quantity}x ${item.name} (${formatPKR(item.pricePkr * item.quantity)})`
    ),
    ``,
    `Delivery: ${deliveryFee === 0 ? "Free" : formatPKR(deliveryFee)}`,
    `*Total Payable: ${formatPKR(order.totalPkr)}*`,
    `Payment: Cash on ${order.fulfillmentType}`,
    `Please confirm preparation time. Thank you!`
  ];
  return lines.join("\n");
}
function buildCustomerOrderWhatsAppUrl(order, restaurantWhatsApp) {
  const phone = sanitizeWhatsAppPhone(restaurantWhatsApp);
  const text = encodeURIComponent(buildCustomerOrderWhatsAppMessage(order));
  return `https://wa.me/${phone}?text=${text}`;
}
function buildSupplierRestockWhatsAppMessage(item, supplier, requestedQty) {
  const qty = requestedQty ?? item.reorderQuantity;
  return [
    `Assalam-o-Alaikum ${supplier.contactPerson},`,
    ``,
    `*Restock Order \u2014 BiteFlow Burgers Kitchen*`,
    `Item: ${item.name} (${item.sku})`,
    `Remaining Stock: ${formatStockQuantity(item.currentStock, item.unit)} (Reorder level: ${formatStockQuantity(item.reorderLevel, item.unit)})`,
    `Requested Qty: ${qty} ${item.unit}`,
    ``,
    `Please confirm delivery ETA and rate today.`,
    `\u2014 BiteFlow Burgers Operations`
  ].join("\n");
}
function buildSupplierRestockWhatsAppUrl(item, supplier, requestedQty) {
  const phone = sanitizeWhatsAppPhone(supplier.whatsappNumber);
  const text = encodeURIComponent(buildSupplierRestockWhatsAppMessage(item, supplier, requestedQty));
  return `https://wa.me/${phone}?text=${text}`;
}
function buildSupplierBundleWhatsAppUrl(supplier, supplierInventory) {
  const lowItems = supplierInventory.filter((i) => isLowStock(i));
  const targetItems = lowItems.length > 0 ? lowItems : supplierInventory;
  const itemLines = targetItems.length > 0 ? targetItems.map(
    (i) => `- ${i.name} (${i.sku}): Order ${i.reorderQuantity} ${i.unit} [Current: ${formatStockQuantity(i.currentStock, i.unit)}]`
  ) : ["- Standard weekly replenishment quote"];
  const msg = [
    `Assalam-o-Alaikum ${supplier.contactPerson},`,
    ``,
    `*BiteFlow Burgers \u2014 Supplier Restock Request*`,
    ...itemLines,
    ``,
    `Please confirm dispatch time for Gulberg III Kitchen.`
  ].join("\n");
  return `https://wa.me/${sanitizeWhatsAppPhone(supplier.whatsappNumber)}?text=${encodeURIComponent(msg)}`;
}
function calculateRequiredIngredients(orderItems, menu) {
  const totals = {};
  const menuById = new Map(menu.map((item) => [item.id, item]));
  for (const cartItem of orderItems) {
    const menuItem = menuById.get(cartItem.menuItemId);
    if (!menuItem) continue;
    for (const req of menuItem.recipe) {
      const needed = req.quantity * cartItem.quantity;
      totals[req.inventoryItemId] = Math.round(((totals[req.inventoryItemId] ?? 0) + needed) * 1e3) / 1e3;
    }
  }
  return totals;
}
const ORDER_STATUS_SEQUENCE = ["Pending", "Preparing", "Ready", "Out for Delivery", "Delivered"];

function isOrderStatusLocked(status) {
  return status === "Delivered" || status === "Cancelled";
}

function getAllowedOrderStatuses(currentStatus, { includeOutForDelivery = false } = {}) {
  if (isOrderStatusLocked(currentStatus)) {
    return [currentStatus];
  }
  const flow = includeOutForDelivery
    ? ["Pending", "Preparing", "Ready", "Out for Delivery", "Delivered"]
    : ["Pending", "Preparing", "Ready", "Delivered"];
  const idx = flow.indexOf(currentStatus);
  const forward = idx >= 0 ? flow.slice(idx) : flow;
  // Allow cancelling only before Ready / Out for Delivery / Delivered
  if (currentStatus === "Pending" || currentStatus === "Preparing") {
    return [...forward, "Cancelled"];
  }
  return forward;
}

function transitionOrderStatus(orders, inventory, menu, orderId, nextStatus, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
  const targetOrder = orders.find((o) => o.id === orderId);
  if (!targetOrder) {
    return { orders, inventory, deductedItems: [] };
  }
  // Once an order is Delivered or Cancelled, it is final and cannot revert back to Pending/Preparing/Ready.
  if (isOrderStatusLocked(targetOrder.status)) {
    return { orders, inventory, deductedItems: [] };
  }
  // Also enforce forward-only transitions across the active kitchen flow (except Cancelled from Pending/Preparing)
  const currentIdx = ORDER_STATUS_SEQUENCE.indexOf(targetOrder.status);
  const nextIdx = ORDER_STATUS_SEQUENCE.indexOf(nextStatus);
  if (nextStatus !== "Cancelled" && currentIdx >= 0 && nextIdx >= 0 && nextIdx < currentIdx) {
    return { orders, inventory, deductedItems: [] };
  }
  const shouldDeduct = !targetOrder.inventoryDeducted && nextStatus === "Delivered";
  let updatedInventory = inventory;
  const deductedItems = [];
  if (shouldDeduct) {
    const required = calculateRequiredIngredients(targetOrder.items, menu);
    updatedInventory = inventory.map((item) => {
      const deduction = required[item.id];
      if (!deduction || deduction <= 0) return item;
      const wasLow = isLowStock(item);
      const nextStock = Math.max(0, Math.round((item.currentStock - deduction) * 100) / 100);
      const nowLow = nextStock <= item.reorderLevel;
      deductedItems.push({
        id: item.id,
        name: item.name,
        amount: Math.round(deduction * 100) / 100,
        unit: item.unit,
        newStock: nextStock,
        becameLowStock: !wasLow && nowLow,
        becameOutOfStock: nextStock === 0
      });
      return {
        ...item,
        currentStock: nextStock,
        lastUpdated: nowIso
      };
    });
  }
  const updatedOrders = orders.map((order) => {
    if (order.id !== orderId) return order;
    if (nextStatus === "Cancelled") {
      return {
        ...order,
        status: "Cancelled",
        cancelledAt: order.cancelledAt || nowIso,
        cancelledBy: order.cancelledBy || "Admin",
        cancelReason: order.cancelReason || "Cancelled by kitchen admin"
      };
    }
    return {
      ...order,
      status: nextStatus,
      inventoryDeducted: order.inventoryDeducted || shouldDeduct
    };
  });
  return {
    orders: updatedOrders,
    inventory: updatedInventory,
    deductedItems
  };
}
const CUSTOMER_CANCEL_REASONS = [
  "Changed my mind",
  "Ordered by mistake",
  "Delivery time too long",
  "Want to modify items"
];
function canCustomerCancelOrder(order) {
  if (!order) {
    return { allowed: false, reason: "Order not found." };
  }
  if (order.status === "Cancelled") {
    return { allowed: false, reason: "This order has already been cancelled." };
  }
  if (order.status === "Delivered") {
    return { allowed: false, reason: "Delivered orders cannot be cancelled." };
  }
  if (order.status === "Out for Delivery" || order.status === "Ready") {
    return {
      allowed: false,
      reason: "Order is already ready or out for delivery and can no longer be cancelled."
    };
  }
  if (order.inventoryDeducted) {
    return { allowed: false, reason: "Order has already been fulfilled from kitchen stock." };
  }
  return { allowed: true, reason: "" };
}
function cancelCustomerOrder(
  orders,
  orderId,
  cancelReason = "Changed my mind",
  cancelledBy = "Customer",
  nowIso = (/* @__PURE__ */ new Date()).toISOString()
) {
  const targetOrder = orders.find((o) => o.id === orderId);
  if (!targetOrder) {
    return { orders, cancelledOrder: null, error: "Order not found." };
  }
  if (cancelledBy === "Customer") {
    const check = canCustomerCancelOrder(targetOrder);
    if (!check.allowed) {
      return { orders, cancelledOrder: null, error: check.reason };
    }
  } else if (targetOrder.status === "Cancelled" || targetOrder.status === "Delivered") {
    return {
      orders,
      cancelledOrder: null,
      error: `Cannot cancel an order with status "${targetOrder.status}".`
    };
  }
  const cleanReason = String(cancelReason || "").trim() || "Changed my mind";
  let cancelledOrder = null;
  const updatedOrders = orders.map((order) => {
    if (order.id !== orderId) return order;
    cancelledOrder = {
      ...order,
      status: "Cancelled",
      cancelledAt: nowIso,
      cancelledBy,
      cancelReason: cleanReason
    };
    return cancelledOrder;
  });
  return {
    orders: updatedOrders,
    cancelledOrder,
    error: null
  };
}
function logInventoryWastage(inventory, wastageLogs, inventoryItemId, quantityLost, reason, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
  const target = inventory.find((i) => i.id === inventoryItemId);
  if (!target || !Number.isFinite(quantityLost) || quantityLost <= 0) {
    return { inventory, wastageLogs, updatedItem: null, becameLowStock: false, becameOutOfStock: false };
  }
  const wasLow = isLowStock(target);
  const nextStock = Math.max(0, Math.round((target.currentStock - quantityLost) * 100) / 100);
  const updatedItem = {
    ...target,
    currentStock: nextStock,
    lastUpdated: nowIso
  };
  const logEntry = {
    id: `wst-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
    inventoryItemId: target.id,
    inventoryItemName: target.name,
    quantityLost,
    unit: target.unit,
    reason: reason.trim() || "Spoiled / Expired",
    loggedAt: nowIso
  };
  return {
    inventory: inventory.map((i) => i.id === target.id ? updatedItem : i),
    wastageLogs: [logEntry, ...wastageLogs],
    updatedItem,
    becameLowStock: !wasLow && nextStock <= target.reorderLevel,
    becameOutOfStock: nextStock === 0
  };
}
function validatePurchaseInput(input) {
  const errors = {};
  if (!input.inventoryItemId) {
    errors.inventoryItemId = "Select a raw material.";
  }
  if (!Number.isFinite(input.quantityReceived) || input.quantityReceived <= 0) {
    errors.quantityReceived = "Enter a quantity greater than 0.";
  }
  if (!Number.isFinite(input.totalCostPkr) || input.totalCostPkr <= 0) {
    errors.totalCostPkr = "Enter a valid bill amount in PKR.";
  }
  if (!input.supplierName.trim()) {
    errors.supplierName = "Enter the supplier name.";
  }
  return errors;
}
function recordPurchaseAndRestock(purchases, inventory, input, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
  const targetItem = inventory.find((item) => item.id === input.inventoryItemId);
  if (!targetItem) {
    return { purchases, inventory, purchaseRecord: null, recoveredFromLowStock: false };
  }
  const wasLow = isLowStock(targetItem);
  const updatedStock = Math.round((targetItem.currentStock + input.quantityReceived) * 100) / 100;
  const nowHealthy = updatedStock > targetItem.reorderLevel;
  const newRecord = {
    id: `pur-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
    grnNumber: generateNextGrnNumber(purchases),
    inventoryItemId: targetItem.id,
    inventoryItemName: targetItem.name,
    quantityReceived: input.quantityReceived,
    unit: targetItem.unit,
    totalCostPkr: Math.round(input.totalCostPkr),
    supplierName: input.supplierName.trim(),
    paymentStatus: input.paymentStatus,
    recordedAt: nowIso
  };
  const updatedInventory = inventory.map(
    (item) => item.id === targetItem.id ? {
      ...item,
      currentStock: updatedStock,
      supplierName: input.supplierName.trim() || item.supplierName,
      lastUpdated: nowIso
    } : item
  );
  return {
    purchases: [newRecord, ...purchases],
    inventory: updatedInventory,
    purchaseRecord: newRecord,
    recoveredFromLowStock: wasLow && nowHealthy
  };
}
function addSupplierRecord(suppliers, input) {
  const next = {
    id: `sup-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
    name: input.name.trim(),
    category: input.category,
    contactPerson: input.contactPerson.trim() || "Sales Desk",
    phoneNumber: input.phoneNumber.trim(),
    whatsappNumber: sanitizeWhatsAppPhone(input.whatsappNumber || input.phoneNumber),
    leadTime: input.leadTime.trim() || "Same-day delivery"
  };
  return [next, ...suppliers];
}
function addMenuItemRecord(menu, input, inventory) {
  const invById = new Map(inventory.map((i) => [i.id, i]));
  const ingredientLabels = input.recipe.map((r) => {
    const inv = invById.get(r.inventoryItemId);
    return inv ? `${r.quantity} ${inv.unit} ${inv.name}` : "";
  }).filter(Boolean);
  const created = {
    id: `menu-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
    name: input.name.trim(),
    category: input.category,
    pricePkr: Math.round(input.pricePkr),
    description: input.description.trim() || "Freshly prepared to order at BiteFlow Kitchen.",
    ingredients: ingredientLabels.length > 0 ? ingredientLabels : ["Fresh Kitchen Recipe"],
    artwork: input.artwork,
    recipe: input.recipe
  };
  return [created, ...menu];
}
function addInventoryItemRecord(inventory, suppliers, input, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
  const procNorm = String(input.procurementType || "").trim().toLowerCase();
  const isAutoSupplier =
    procNorm === "automatic purchasing" ||
    procNorm === "automatic purchase order to supplier" ||
    Boolean(input.supplierId) ||
    Boolean(input.supplierName);
  const supplier = isAutoSupplier
    ? (input.supplierId ? suppliers.find((s) => s.id === input.supplierId) : null) ??
      (input.supplierName
        ? suppliers.find((s) => s.name.trim().toLowerCase() === String(input.supplierName).trim().toLowerCase())
        : null) ??
      (procNorm === "automatic purchasing" || procNorm === "automatic purchase order to supplier"
        ? suppliers[0]
        : null)
    : null;
  const created = {
    id: `inv-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
    sku: (input.sku || "").trim().toUpperCase() || `RM-${108 + inventory.length}`,
    name: (input.name || "").trim(),
    currentStock: Number.isFinite(Number(input.currentStock)) ? Number(input.currentStock) : 0,
    unit: input.unit || "kg",
    reorderLevel: Number.isFinite(Number(input.reorderLevel)) ? Number(input.reorderLevel) : 5,
    reorderQuantity: Number.isFinite(Number(input.reorderQuantity))
      ? Number(input.reorderQuantity)
      : Math.max(10, (Number(input.reorderLevel) || 5) * 2),
    leadDays: Math.max(1, Number(input.leadDays) || 2),
    procurementType: input.procurementType || "Draft PO",
    supplierId: supplier?.id ?? "",
    supplierName: supplier?.name ?? input.supplierName ?? "Draft PO (Unassigned Supplier)",
    unitCostEstimatePkr: Number.isFinite(Number(input.unitCostEstimatePkr))
      ? Number(input.unitCostEstimatePkr)
      : 450,
    lastUpdated: nowIso
  };
  return [created, ...inventory];
}
function getPoGrnLineItems(po) {
  if (!po) return [];
  const todayTag = new Date().toISOString().slice(5, 10).replace("-", "");
  if (Array.isArray(po.items) && po.items.length > 0) {
    return po.items.map((line, idx) => {
      const ordered = Number(line.orderedQuantity) || 0;
      const received = Number(line.receivedQuantity) || 0;
      const remaining = Math.max(0, Number((ordered - received).toFixed(2)));
      return {
        rowId: `${po.id}-line-${idx}`,
        inventoryItemId: line.inventoryItemId,
        materialName: line.materialName,
        orderedQuantity: ordered,
        receivedQuantity: received,
        qty: remaining > 0 ? remaining : ordered,
        rejectedQty: 0,
        unit: line.unit || po.unit || "kg",
        unitPricePkr: Number(line.unitPricePkr ?? po.unitPricePkr) || 0,
        batchNumber: line.batchNumber || `BCH-${(po.poNumber || "PO").replace(/[^A-Z0-9]/gi, "")}-${idx + 1}${todayTag}`
      };
    });
  }
  const ordered = Number(po.orderedQuantity) || 0;
  const received = Number(po.receivedQuantity) || 0;
  const remaining = Math.max(0, Number((ordered - received).toFixed(2)));
  return [
    {
      rowId: `${po.id}-line-0`,
      inventoryItemId: po.inventoryItemId,
      materialName: po.materialName,
      orderedQuantity: ordered,
      receivedQuantity: received,
      qty: remaining > 0 ? remaining : ordered,
      rejectedQty: 0,
      unit: po.unit || "kg",
      unitPricePkr: Number(po.unitPricePkr) || 0,
      batchNumber: `BCH-${(po.poNumber || "PO").replace(/[^A-Z0-9]/gi, "")}-${todayTag}`
    }
  ];
}
function parseVoiceCommand(transcript, inventory, menu) {
  const cleaned = transcript.trim();
  const lower = cleaned.toLowerCase();
  const qtyMatch = lower.match(/(\d+(?:\.\d+)?)/);
  const extractedQty = qtyMatch ? Number.parseFloat(qtyMatch[1]) : void 0;
  if (lower.includes("low stock") || lower.includes("restock") || lower.includes("call supplier") || lower.includes("reorder")) {
    const matchedInv = findBestInventoryMatch(lower, inventory);
    return {
      modal: "restock-supplier",
      rawTranscript: cleaned,
      inventoryItemId: matchedInv?.id,
      summary: matchedInv ? `Opened Restock & Call Supplier focused on ${matchedInv.name}.` : "Opened Critical Low-Stock & Supplier Outreach modal."
    };
  }
  if (lower.includes("receive") || lower.includes("grn") || lower.includes("purchase") || lower.includes("stock in")) {
    const matchedInv = findBestInventoryMatch(lower, inventory) ?? inventory[0];
    const qty = extractedQty && extractedQty > 0 ? extractedQty : matchedInv?.reorderQuantity ?? 10;
    return {
      modal: "receive-stock",
      rawTranscript: cleaned,
      inventoryItemId: matchedInv?.id,
      quantity: qty,
      summary: matchedInv ? `Auto-filled Receive Stock (GRN): ${qty} ${matchedInv.unit} of ${matchedInv.name}.` : "Opened Receive Stock (GRN) modal."
    };
  }
  if (lower.includes("wastage") || lower.includes("waste") || lower.includes("spoil") || lower.includes("expired")) {
    const matchedInv = findBestInventoryMatch(lower, inventory) ?? inventory[0];
    const qty = extractedQty && extractedQty > 0 ? extractedQty : 1;
    return {
      modal: "log-wastage",
      rawTranscript: cleaned,
      inventoryItemId: matchedInv?.id,
      quantity: qty,
      summary: matchedInv ? `Auto-filled Log Wastage: ${qty} ${matchedInv.unit} of ${matchedInv.name}.` : "Opened Log Wastage modal."
    };
  }
  if (lower.includes("supplier") || lower.includes("vendor")) {
    const afterSupplier = cleaned.replace(/.*?(supplier|vendor)\s*/i, "").trim();
    return {
      modal: "add-supplier",
      rawTranscript: cleaned,
      supplierName: afterSupplier.length > 1 ? afterSupplier : void 0,
      summary: afterSupplier ? `Opened Add Supplier pre-filled with "${afterSupplier}".` : "Opened Add Supplier modal."
    };
  }
  if (lower.includes("pos") || lower.includes("order") || lower.includes("zinger") || lower.includes("burger") || lower.includes("fries") || lower.includes("cola") || lower.includes("box")) {
    const matchedMenu = findBestMenuMatch(lower, menu) ?? menu[0];
    const qty = extractedQty && extractedQty >= 1 ? Math.round(extractedQty) : 1;
    return {
      modal: "pos-order",
      rawTranscript: cleaned,
      menuItemId: matchedMenu?.id,
      quantity: qty,
      summary: matchedMenu ? `Auto-filled Quick POS Order: ${qty}\xD7 ${matchedMenu.name}.` : "Opened Quick POS Order modal."
    };
  }
  return {
    modal: "add-item",
    rawTranscript: cleaned,
    itemName: cleaned.replace(/^add\s+/i, "").trim() || void 0,
    summary: `Opened Add Menu / Stock item modal from "${cleaned}".`
  };
}
function findBestInventoryMatch(lowerQuery, inventory) {
  const aliases = [
    [["chicken", "fillet", "poultry", "meat"], "inv-chicken"],
    [["flour", "maida", "dry"], "inv-maida"],
    [["bun", "bread", "brioche"], "inv-buns"],
    [["cheese", "cheddar"], "inv-cheese"],
    [["fries", "potato"], "inv-fries"],
    [["sauce", "mayo", "dip"], "inv-sauce"],
    [["drink", "cola", "beverage", "can"], "inv-drinks"]
  ];
  for (const [keywords, id] of aliases) {
    if (keywords.some((k) => lowerQuery.includes(k))) {
      const found = inventory.find((i) => i.id === id);
      if (found) return found;
    }
  }
  return inventory.find(
    (item) => item.name.toLowerCase().split(/[\s/]+/).some((word) => word.length > 2 && lowerQuery.includes(word))
  );
}
function findBestMenuMatch(lowerQuery, menu) {
  if (lowerQuery.includes("box")) {
    const box = menu.find((m) => m.name.toLowerCase().includes("box"));
    if (box) return box;
  }
  if (lowerQuery.includes("double")) {
    const dbl = menu.find((m) => m.name.toLowerCase().includes("double"));
    if (dbl) return dbl;
  }
  if (lowerQuery.includes("zinger")) {
    const exactBurger = menu.find((m) => m.id === "burger-classic-zinger");
    if (exactBurger) return exactBurger;
    const zinger = menu.find((m) => m.name.toLowerCase().includes("zinger"));
    if (zinger) return zinger;
  }
  if (lowerQuery.includes("fries")) {
    const fries = menu.find((m) => m.name.toLowerCase().includes("fries"));
    if (fries) return fries;
  }
  if (lowerQuery.includes("cola") || lowerQuery.includes("drink")) {
    const drink = menu.find((m) => m.category === "Beverages");
    if (drink) return drink;
  }
  return menu.find(
    (item) => item.name.toLowerCase().split(/\s+/).some((word) => word.length > 3 && lowerQuery.includes(word))
  );
}
function computeDashboardMetrics(orders, inventory, purchases) {
  const nonCancelledOrders = orders.filter((o) => o.status !== "Cancelled");
  const pendingOrdersCount = nonCancelledOrders.filter((o) => o.status === "Pending").length;
  const preparingOrdersCount = nonCancelledOrders.filter((o) => o.status === "Preparing").length;
  const outForDeliveryCount = nonCancelledOrders.filter(
    (o) => o.status === "Out for Delivery" || o.status === "Ready"
  ).length;
  const deliveredOrdersCount = nonCancelledOrders.filter((o) => o.status === "Delivered").length;
  const cancelledOrdersCount = orders.filter((o) => o.status === "Cancelled").length;
  const lowStockItems = inventory.filter((item) => isLowStock(item));
  const todayPurchasingPkr = purchases.reduce((sum, p) => sum + p.totalCostPkr, 0);
  const todayRevenuePkr = nonCancelledOrders.reduce((sum, o) => sum + o.totalPkr, 0);
  const totalStockUnits = Math.round(inventory.reduce((sum, i) => sum + i.currentStock, 0));
  return {
    totalOrdersToday: nonCancelledOrders.length,
    activeOrdersCount: pendingOrdersCount + preparingOrdersCount + outForDeliveryCount,
    pendingOrdersCount,
    preparingOrdersCount,
    outForDeliveryCount,
    deliveredOrdersCount,
    cancelledOrdersCount,
    totalStockUnits,
    lowStockItems,
    lowStockCount: lowStockItems.length,
    todayPurchasingPkr,
    todayRevenuePkr
  };
}
function formatRelativeTime(isoString) {
  const timestamp = Date.parse(isoString);
  if (Number.isNaN(timestamp)) return "Just now";
  const diffMins = Math.max(0, Math.floor((Date.now() - timestamp) / 6e4));
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return new Date(timestamp).toLocaleDateString("en-PK", { month: "short", day: "numeric" });
}
export {
  CUSTOMER_CANCEL_REASONS,
  FREE_DELIVERY_THRESHOLD_PKR,
  STANDARD_DELIVERY_FEE_PKR,
  addInventoryItemRecord,
  addMenuItemRecord,
  addSupplierRecord,
  buildCustomerOrderWhatsAppMessage,
  buildCustomerOrderWhatsAppUrl,
  buildSupplierBundleWhatsAppUrl,
  buildSupplierRestockWhatsAppMessage,
  buildSupplierRestockWhatsAppUrl,
  buildTelHref,
  calculateCartCount,
  calculateCartSubtotal,
  calculateDeliveryFee,
  calculateOrderTotal,
  calculateRequiredIngredients,
  canCustomerCancelOrder,
  cancelCustomerOrder,
  computeDashboardMetrics,
  createCustomerOrder,
  createPosOrder,
  formatPKR,
  formatRelativeTime,
  formatStockQuantity,
  generateNextGrnNumber,
  generateNextOrderNumber,
  getAllowedOrderStatuses,
  getMenuItemAvailability,
  getPoGrnLineItems,
  isLowStock,
  isOrderStatusLocked,
  isOutOfStockItem,
  logInventoryWastage,
  parseVoiceCommand,
  recordPurchaseAndRestock,
  sanitizeWhatsAppPhone,
  transitionOrderStatus,
  validateCheckoutForm,
  validatePurchaseInput
};
