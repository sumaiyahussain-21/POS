const INITIAL_ERP_STATE = {
  openingCashPkr: 145e3,
  openingBankPkr: 68e4,
  planningMeta: {
    "inv-chicken": {
      inventoryItemId: "inv-chicken",
      avgDailyConsumption: 6.5,
      planningLeadTimeDays: 1,
      safetyStock: 3.5,
      reservedStock: 1.5,
      blockedStock: 0,
      moq: 20,
      storageLocation: "Cold Storage",
      locationBreakdown: { "Dry Store": 0, "Cold Storage": 3.0, "Kitchen Line": 1.2 },
      avgUnitCostPkr: 880,
      onTimeDeliveryPct: 96
    },
    "inv-maida": {
      inventoryItemId: "inv-maida",
      avgDailyConsumption: 4.5,
      planningLeadTimeDays: 2,
      safetyStock: 11,
      reservedStock: 2,
      blockedStock: 0,
      moq: 25,
      storageLocation: "Dry Store",
      locationBreakdown: { "Dry Store": 14, "Cold Storage": 0, "Kitchen Line": 4 },
      avgUnitCostPkr: 175,
      onTimeDeliveryPct: 92
    },
    "inv-buns": {
      inventoryItemId: "inv-buns",
      avgDailyConsumption: 55,
      planningLeadTimeDays: 1,
      safetyStock: 25,
      reservedStock: 12,
      blockedStock: 0,
      moq: 60,
      storageLocation: "Dry Store",
      locationBreakdown: { "Dry Store": 60, "Cold Storage": 0, "Kitchen Line": 26 },
      avgUnitCostPkr: 44,
      onTimeDeliveryPct: 99
    },
    "inv-cheese": {
      inventoryItemId: "inv-cheese",
      avgDailyConsumption: 45,
      planningLeadTimeDays: 2,
      safetyStock: 20,
      reservedStock: 10,
      blockedStock: 0,
      moq: 50,
      storageLocation: "Cold Storage",
      locationBreakdown: { "Dry Store": 0, "Cold Storage": 54, "Kitchen Line": 20 },
      avgUnitCostPkr: 54,
      onTimeDeliveryPct: 94
    },
    "inv-fries": {
      inventoryItemId: "inv-fries",
      avgDailyConsumption: 8,
      planningLeadTimeDays: 2,
      safetyStock: 6,
      reservedStock: 3,
      blockedStock: 0,
      moq: 15,
      storageLocation: "Cold Storage",
      locationBreakdown: { "Dry Store": 0, "Cold Storage": 22.5, "Kitchen Line": 6 },
      avgUnitCostPkr: 375,
      onTimeDeliveryPct: 95
    },
    "inv-sauce": {
      inventoryItemId: "inv-sauce",
      avgDailyConsumption: 2,
      planningLeadTimeDays: 2,
      safetyStock: 4,
      reservedStock: 1,
      blockedStock: 0,
      moq: 10,
      storageLocation: "Cold Storage",
      locationBreakdown: { "Dry Store": 4.5, "Cold Storage": 7, "Kitchen Line": 3 },
      avgUnitCostPkr: 415,
      onTimeDeliveryPct: 94
    },
    "inv-drinks": {
      inventoryItemId: "inv-drinks",
      avgDailyConsumption: 35,
      planningLeadTimeDays: 1,
      safetyStock: 20,
      reservedStock: 8,
      blockedStock: 0,
      moq: 48,
      storageLocation: "Cold Storage",
      locationBreakdown: { "Dry Store": 24, "Cold Storage": 56, "Kitchen Line": 12 },
      avgUnitCostPkr: 95,
      onTimeDeliveryPct: 98
    }
  },
  uomRules: [
    { id: "uom-1", inventoryItemId: "inv-chicken", materialName: "Chicken Fillets", purchaseUnit: "Carton (10 kg)", purchaseToStorageFactor: 10, storageUnit: "kg", recipeUnit: "g", storageToRecipeFactor: 1000 },
    { id: "uom-2", inventoryItemId: "inv-maida", materialName: "Special Flour / Maida", purchaseUnit: "Sack (25 kg)", purchaseToStorageFactor: 25, storageUnit: "kg", recipeUnit: "g", storageToRecipeFactor: 1000 },
    { id: "uom-3", inventoryItemId: "inv-buns", materialName: "Brioche Burger Buns", purchaseUnit: "Tray (24 pcs)", purchaseToStorageFactor: 24, storageUnit: "pcs", recipeUnit: "pcs", storageToRecipeFactor: 1 },
    { id: "uom-4", inventoryItemId: "inv-cheese", materialName: "Cheddar Cheese Slices", purchaseUnit: "Block Pack (48 pcs)", purchaseToStorageFactor: 48, storageUnit: "pcs", recipeUnit: "slice", storageToRecipeFactor: 1 },
    { id: "uom-5", inventoryItemId: "inv-fries", materialName: "Golden French Fries", purchaseUnit: "Case (12.5 kg)", purchaseToStorageFactor: 12.5, storageUnit: "kg", recipeUnit: "g", storageToRecipeFactor: 1000 },
    { id: "uom-6", inventoryItemId: "inv-sauce", materialName: "Special BiteFlow Sauce", purchaseUnit: "Case (12 bottles)", purchaseToStorageFactor: 12, storageUnit: "bottles", recipeUnit: "ml", storageToRecipeFactor: 500 },
    { id: "uom-7", inventoryItemId: "inv-drinks", materialName: "Chilled Beverages", purchaseUnit: "Crate (24 cans)", purchaseToStorageFactor: 24, storageUnit: "cans", recipeUnit: "can", storageToRecipeFactor: 1 }
  ],
  subAssemblies: [
    {
      id: "sub-marinated-zinger",
      name: "Marinated Spicy Zinger Fillet (10-fillet batch)",
      yieldQty: 10,
      yieldUnit: "fillets",
      station: "Fryer & Grill",
      prepTimeMins: 25,
      components: [
        { inventoryItemId: "inv-chicken", quantity: 1.5 },
        { inventoryItemId: "inv-maida", quantity: 0.3 },
        { inventoryItemId: "inv-sauce", quantity: 0.25 }
      ]
    },
    {
      id: "sub-house-glaze",
      name: "BiteFlow Signature Ember Glaze (5-bottle batch)",
      yieldQty: 5,
      yieldUnit: "bottles",
      station: "Burger Assembly",
      prepTimeMins: 15,
      components: [
        { inventoryItemId: "inv-sauce", quantity: 4.5 },
        { inventoryItemId: "inv-maida", quantity: 0.1 }
      ]
    }
  ],
  modifiers: [
    { id: "mod-extra-cheese", name: "Extra Aged Cheddar Slice", pricePkr: 90, category: "Burgers", inventoryItemId: "inv-cheese", deductQty: 1, active: true },
    { id: "mod-garlic-dip", name: "House Garlic Mayo Dip", pricePkr: 70, category: "All", inventoryItemId: "inv-sauce", deductQty: 0.08, active: true },
    { id: "mod-extra-patty", name: "Add Crispy Chicken Fillet", pricePkr: 260, category: "Burgers", inventoryItemId: "inv-chicken", deductQty: 0.15, active: true },
    { id: "mod-combo-upgrade", name: "Make it a Combo (Fries + Cola)", pricePkr: 290, category: "Burgers", inventoryItemId: "inv-drinks", deductQty: 1, active: true },
    { id: "mod-masala-dust", name: "Extra Smoked Paprika Masala", pricePkr: 40, category: "Fries & Sides", inventoryItemId: "inv-maida", deductQty: 0.01, active: true }
  ],
  webMenuHiddenIds: [],
  deliveryZones: [
    { id: "zone-gulberg", name: "Gulberg I, II & III", feePkr: 100, freeAbovePkr: 1000, minOrderPkr: 400, etaMins: 20, active: true },
    { id: "zone-model-town", name: "Model Town & Garden Town", feePkr: 150, freeAbovePkr: 1200, minOrderPkr: 500, etaMins: 28, active: true },
    { id: "zone-dha", name: "DHA Phases 1 – 6", feePkr: 180, freeAbovePkr: 1500, minOrderPkr: 600, etaMins: 32, active: true },
    { id: "zone-johar", name: "Johar Town & Faisal Town", feePkr: 200, freeAbovePkr: 1800, minOrderPkr: 700, etaMins: 38, active: true },
    { id: "zone-cantt", name: "Lahore Cantt & Cavalry Ground", feePkr: 150, freeAbovePkr: 1200, minOrderPkr: 500, etaMins: 25, active: true }
  ],
  pickupSlots: [
    { id: "slot-asap", label: "ASAP (12–15 mins)", maxOrders: 15, bookedOrders: 3, active: true },
    { id: "slot-lunch", label: "1:00 PM – 1:30 PM", maxOrders: 12, bookedOrders: 2, active: true },
    { id: "slot-tea", label: "5:00 PM – 5:30 PM", maxOrders: 12, bookedOrders: 1, active: true },
    { id: "slot-dinner1", label: "7:30 PM – 8:00 PM", maxOrders: 20, bookedOrders: 6, active: true },
    { id: "slot-dinner2", label: "9:00 PM – 9:30 PM", maxOrders: 20, bookedOrders: 4, active: true },
    { id: "slot-late", label: "11:00 PM – 11:30 PM", maxOrders: 15, bookedOrders: 1, active: true }
  ],
  promoCodes: [
    { id: "promo-1", code: "BITE15", description: "15% off orders above PKR 1,000", type: "Percent", value: 15, minOrderPkr: 1000, expiresAt: "2026-12-31", usageCount: 24, active: true },
    { id: "promo-2", code: "ZINGER200", description: "Flat PKR 200 off Crispy Box Deals", type: "Fixed", value: 200, minOrderPkr: 1200, expiresAt: "2026-12-31", usageCount: 18, active: true },
    { id: "promo-3", code: "FREEDEL", description: "Free delivery on any zone", type: "FreeDelivery", value: 0, minOrderPkr: 500, expiresAt: "2026-12-31", usageCount: 11, active: true },
    { id: "promo-4", code: "OFFPEAK20", description: "20% off afternoon snack hours (2PM-5PM)", type: "Percent", value: 20, minOrderPkr: 800, expiresAt: "2026-12-31", usageCount: 7, active: true }
  ],
  loyaltySettings: {
    enabled: true,
    earnPerPkr: 50,
    pointValuePkr: 2,
    minRedeemPoints: 50,
    silverThresholdPts: 250,
    goldThresholdPts: 500
  },
  supplierMappings: [
    { id: "map-1", supplierId: "sup-punjab-poultry", inventoryItemId: "inv-chicken", contractedPricePkr: 880, leadTimeDays: 1, moq: 20, preferred: true },
    { id: "map-2", supplierId: "sup-millers-maida", inventoryItemId: "inv-maida", contractedPricePkr: 175, leadTimeDays: 2, moq: 25, preferred: true },
    { id: "map-3", supplierId: "sup-artisan-bakers", inventoryItemId: "inv-buns", contractedPricePkr: 44, leadTimeDays: 1, moq: 60, preferred: true },
    { id: "map-4", supplierId: "sup-dairy-craft", inventoryItemId: "inv-cheese", contractedPricePkr: 54, leadTimeDays: 2, moq: 50, preferred: true },
    { id: "map-5", supplierId: "sup-metro-cold", inventoryItemId: "inv-fries", contractedPricePkr: 375, leadTimeDays: 2, moq: 15, preferred: true },
    { id: "map-6", supplierId: "sup-dairy-craft", inventoryItemId: "inv-sauce", contractedPricePkr: 415, leadTimeDays: 2, moq: 10, preferred: true },
    { id: "map-7", supplierId: "sup-metro-cold", inventoryItemId: "inv-drinks", contractedPricePkr: 95, leadTimeDays: 1, moq: 48, preferred: true }
  ],
  autoPoConfig: {
    enabled: true,
    mode: "draft_approval",
    consolidateBySupplier: true,
    dispatchWhatsApp: true,
    dispatchEmail: false,
    lastRunAt: "2026-12-06T09:00:00.000Z",
    logs: [
      {
        id: "apolog-1",
        timestamp: "2026-12-06T09:00:00.000Z",
        trigger: "ROP Threshold Scan",
        mode: "draft_approval",
        poNumber: "PO-261103",
        materialName: "Chicken Fillets",
        quantity: 20,
        status: "Draft Pending Approval"
      }
    ]
  },
  salesInvoices: [
    { id: "sinv-2045", invoiceNumber: "INV-2045", orderId: "ord-2045", orderNumber: "ORD-2045", customerName: "Ayesha Khan", channel: "Website", subtotalPkr: 2160, discountPkr: 0, taxPkr: 0, deliveryFeePkr: 0, totalPkr: 2160, paidPkr: 0, paymentMethod: "Cash on Delivery", status: "Unpaid", issuedAt: "2026-12-06T11:30:00.000Z" },
    { id: "sinv-2044", invoiceNumber: "INV-2044", orderId: "ord-2044", orderNumber: "ORD-2044", customerName: "Hamza Tariq", channel: "Website", subtotalPkr: 3270, discountPkr: 0, taxPkr: 0, deliveryFeePkr: 0, totalPkr: 3270, paidPkr: 3270, paymentMethod: "Card", status: "Paid", issuedAt: "2026-12-06T11:10:00.000Z" },
    { id: "sinv-2043", invoiceNumber: "INV-2043", orderId: "ord-2043", orderNumber: "ORD-2043", customerName: "Walk-in Counter #4", channel: "POS (Dine-in)", subtotalPkr: 1800, discountPkr: 0, taxPkr: 0, deliveryFeePkr: 0, totalPkr: 1800, paidPkr: 1800, paymentMethod: "Cash", status: "Paid", issuedAt: "2026-12-06T11:45:00.000Z" },
    { id: "sinv-2042", invoiceNumber: "INV-2042", orderId: "ord-2042", orderNumber: "ORD-2042", customerName: "Zainab Raza", channel: "Website", subtotalPkr: 2150, discountPkr: 0, taxPkr: 0, deliveryFeePkr: 0, totalPkr: 2150, paidPkr: 2150, paymentMethod: "Cash on Delivery", status: "Paid", issuedAt: "2026-12-06T10:40:00.000Z" }
  ],
  shifts: [
    {
      id: "shift-current",
      shiftNumber: "SHF-261206-A",
      cashierName: "Sana Malik",
      openedAt: "2026-12-06T09:00:00.000Z",
      closedAt: null,
      status: "Open",
      openingFloatPkr: 15000,
      cashSalesPkr: 3950,
      cardSalesPkr: 3270,
      splitCashPkr: 0,
      splitCardPkr: 0,
      discountsPkr: 0,
      taxCollectedPkr: 0,
      ordersCount: 4,
      expectedCashPkr: 18950,
      actualCashPkr: null,
      cashVariancePkr: 0,
      notes: "Active day shift"
    },
    {
      id: "shift-prev-1",
      shiftNumber: "SHF-261205-B",
      cashierName: "Sana Malik",
      openedAt: "2026-12-05T16:00:00.000Z",
      closedAt: "2026-12-06T00:15:00.000Z",
      status: "Closed",
      openingFloatPkr: 15000,
      cashSalesPkr: 42800,
      cardSalesPkr: 29400,
      splitCashPkr: 3200,
      splitCardPkr: 2800,
      discountsPkr: 1450,
      taxCollectedPkr: 6200,
      ordersCount: 54,
      expectedCashPkr: 61000,
      actualCashPkr: 60650,
      cashVariancePkr: -350,
      notes: "Short PKR 350 during late rush change-making"
    }
  ],
  pettyCashEntries: [
    { id: "pc-1", date: "2026-12-06", type: "Out", description: "Ice bags & fresh mint leaves from local market", amountPkr: 850, by: "Bilal Khan" },
    { id: "pc-2", date: "2026-12-05", type: "In", description: "Petty cash float replenishment from Safe", amountPkr: 10000, by: "Sumaiya (Admin)" },
    { id: "pc-3", date: "2026-12-05", type: "Out", description: "Dishwashing detergent & kitchen gloves", amountPkr: 1650, by: "Usman Tariq" }
  ],
  stockTakes: [
    {
      id: "st-1",
      reference: "STK-261204",
      date: "2026-12-04",
      location: "Cold Storage",
      countedBy: "Usman Tariq",
      itemsCounted: 4,
      totalVarianceValuePkr: -640,
      status: "Reconciled",
      notes: "Minor freezer trim variance on chicken fillets"
    }
  ],
  requisitions: [
    {
      id: "pr-1",
      prNumber: "PR-261101",
      inventoryItemId: "inv-chicken",
      materialName: "Chicken Fillets",
      quantity: 25,
      unit: "kg",
      estimatedUnitCostPkr: 880,
      estimatedTotalPkr: 22e3,
      preferredSupplierId: "sup-punjab-poultry",
      preferredSupplierName: "Punjab Fresh Poultry Co.",
      source: "Reorder Point",
      priority: "Critical",
      requiredDate: "2026-12-07",
      status: "Pending Approval",
      requestedBy: "Auto-ROP Engine",
      createdAt: "2026-12-06T08:40:00.000Z"
    },
    {
      id: "pr-2",
      prNumber: "PR-261102",
      inventoryItemId: "inv-maida",
      materialName: "Special Flour / Maida",
      quantity: 40,
      unit: "kg",
      estimatedUnitCostPkr: 175,
      estimatedTotalPkr: 7e3,
      preferredSupplierId: "sup-millers-maida",
      preferredSupplierName: "Ravi Fine Flour & Dry Mills",
      source: "MRP",
      priority: "Urgent",
      requiredDate: "2026-12-08",
      status: "Approved",
      requestedBy: "Ahmed Raza",
      createdAt: "2026-12-06T09:15:00.000Z"
    }
  ],
  purchaseOrders: [
    {
      id: "po-3",
      poNumber: "PO-261103",
      linkedPrNumber: "AUTO-ROP",
      supplierId: "sup-punjab-poultry",
      supplierName: "Punjab Fresh Poultry Co.",
      inventoryItemId: "inv-chicken",
      materialName: "Chicken Fillets",
      orderedQuantity: 20,
      receivedQuantity: 0,
      unit: "kg",
      unitPricePkr: 880,
      totalPkr: 17600,
      dispatchDate: "2026-12-06",
      expectedDeliveryDate: "2026-12-07",
      paymentTerms: "Net 7 Days",
      status: "Draft (Pending Approval)",
      autoGenerated: true,
      createdBy: "Auto-PO Engine"
    },
    {
      id: "po-1",
      poNumber: "PO-261101",
      linkedPrNumber: "Direct PO",
      supplierId: "sup-punjab-poultry",
      supplierName: "Punjab Fresh Poultry Co.",
      inventoryItemId: "inv-chicken",
      materialName: "Chicken Fillets",
      orderedQuantity: 50,
      receivedQuantity: 30,
      unit: "kg",
      unitPricePkr: 880,
      totalPkr: 44e3,
      dispatchDate: "2026-12-04",
      expectedDeliveryDate: "2026-12-06",
      paymentTerms: "Net 7 Days",
      status: "Partially Received",
      createdBy: "Sumaiya (Admin)"
    },
    {
      id: "po-2",
      poNumber: "PO-261102",
      linkedPrNumber: "Direct PO",
      supplierId: "sup-artisan-bakers",
      supplierName: "Lahore Artisan Bakery",
      inventoryItemId: "inv-buns",
      materialName: "Brioche Burger Buns",
      orderedQuantity: 100,
      receivedQuantity: 100,
      unit: "pcs",
      unitPricePkr: 44,
      totalPkr: 4400,
      dispatchDate: "2026-12-05",
      expectedDeliveryDate: "2026-12-06",
      paymentTerms: "Cash on Delivery",
      status: "Fully Received",
      createdBy: "Sumaiya (Admin)"
    }
  ],
  invoices: [
    {
      id: "inv-doc-1",
      invoiceNumber: "SINV-8841",
      supplierId: "sup-punjab-poultry",
      supplierName: "Punjab Fresh Poultry Co.",
      linkedPoNumber: "PO-261101",
      linkedGrnNumber: "GRN-261101",
      materialName: "Chicken Fillets",
      poQuantity: 30,
      grnAcceptedQuantity: 30,
      invoiceQuantity: 30,
      unit: "kg",
      poUnitPricePkr: 880,
      invoiceUnitPricePkr: 880,
      subtotalPkr: 26400,
      taxPkr: 0,
      totalPayablePkr: 26400,
      paidAmountPkr: 12e3,
      invoiceDate: "2026-11-22",
      dueDate: "2026-11-29",
      matchStatus: "Matched",
      status: "Partially Paid"
    },
    {
      id: "inv-doc-2",
      invoiceNumber: "SINV-8842",
      supplierId: "sup-millers-maida",
      supplierName: "Ravi Fine Flour & Dry Mills",
      linkedPoNumber: "PO-261095",
      linkedGrnNumber: "GRN-261102",
      materialName: "Special Flour / Maida",
      poQuantity: 50,
      grnAcceptedQuantity: 45,
      invoiceQuantity: 50,
      unit: "kg",
      poUnitPricePkr: 175,
      invoiceUnitPricePkr: 175,
      subtotalPkr: 8750,
      taxPkr: 0,
      totalPayablePkr: 8750,
      paidAmountPkr: 0,
      invoiceDate: "2026-11-10",
      dueDate: "2026-11-17",
      matchStatus: "Exception",
      exceptionReason: "Qty variance: Invoice (50) \u2260 GRN Accepted (45)",
      status: "Exception"
    },
    {
      id: "inv-doc-3",
      invoiceNumber: "SINV-8843",
      supplierId: "sup-dairy-craft",
      supplierName: "Crescent Dairy & Sauces",
      linkedPoNumber: "PO-261097",
      linkedGrnNumber: "GRN-261103",
      materialName: "Cheddar Cheese Slices",
      poQuantity: 100,
      grnAcceptedQuantity: 100,
      invoiceQuantity: 100,
      unit: "pcs",
      poUnitPricePkr: 54,
      invoiceUnitPricePkr: 54,
      subtotalPkr: 5400,
      taxPkr: 540,
      totalPayablePkr: 5940,
      paidAmountPkr: 5940,
      invoiceDate: "2026-11-24",
      dueDate: "2026-12-01",
      matchStatus: "Matched",
      status: "Fully Paid"
    }
  ],
  payments: [
    {
      id: "pay-1",
      paymentNumber: "PAY-261101",
      invoiceId: "inv-doc-1",
      invoiceNumber: "SINV-8841",
      supplierName: "Punjab Fresh Poultry Co.",
      amountPkr: 12e3,
      method: "Bank Transfer",
      account: "Meezan Bank Main",
      reference: "IBFT-992104",
      paymentDate: "2026-11-25",
      recordedBy: "Sumaiya (Admin)"
    },
    {
      id: "pay-2",
      paymentNumber: "PAY-261102",
      invoiceId: "inv-doc-3",
      invoiceNumber: "SINV-8843",
      supplierName: "Crescent Dairy & Sauces",
      amountPkr: 5940,
      method: "Cash",
      account: "Cash Drawer",
      reference: "CASH-VCH-41",
      paymentDate: "2026-11-26",
      recordedBy: "Sumaiya (Admin)"
    }
  ],
  batches: [
    {
      id: "bat-1",
      batchNumber: "BCH-CHK-2612A",
      inventoryItemId: "inv-chicken",
      materialName: "Chicken Fillets",
      supplierName: "Punjab Fresh Poultry Co.",
      grnNumber: "GRN-261104",
      quantity: 15,
      remainingQuantity: 4.2,
      unit: "kg",
      storageLocation: "Cold Storage",
      receivedDate: "2026-12-04",
      expiryDate: "2026-12-08",
      qualityStatus: "Near Expiry"
    },
    {
      id: "bat-2",
      batchNumber: "BCH-BUN-2612B",
      inventoryItemId: "inv-buns",
      materialName: "Brioche Burger Buns",
      supplierName: "Lahore Artisan Bakery",
      grnNumber: "GRN-261102",
      quantity: 100,
      remainingQuantity: 86,
      unit: "pcs",
      storageLocation: "Dry Store",
      receivedDate: "2026-12-05",
      expiryDate: "2026-12-09",
      qualityStatus: "Active"
    },
    {
      id: "bat-3",
      batchNumber: "BCH-MAI-2612C",
      inventoryItemId: "inv-maida",
      materialName: "Special Flour / Maida",
      supplierName: "Ravi Fine Flour & Dry Mills",
      grnNumber: "GRN-261103",
      quantity: 40,
      remainingQuantity: 18,
      unit: "kg",
      storageLocation: "Dry Store",
      receivedDate: "2026-11-18",
      expiryDate: "2027-02-18",
      qualityStatus: "Active"
    },
    {
      id: "bat-4",
      batchNumber: "BCH-CHS-2612D",
      inventoryItemId: "inv-cheese",
      materialName: "Cheddar Cheese Slices",
      supplierName: "Crescent Dairy & Sauces",
      grnNumber: "GRN-261103",
      quantity: 100,
      remainingQuantity: 74,
      unit: "pcs",
      storageLocation: "Cold Storage",
      receivedDate: "2026-11-28",
      expiryDate: "2026-12-28",
      qualityStatus: "Active"
    }
  ],
  productionOrders: [
    {
      id: "prod-1",
      orderNumber: "PROD-261101",
      finishedProductName: "Marinated Zinger Fillets (150g Batch)",
      productType: "Semi-Finished Good",
      bomVersion: "v2.1",
      plannedQuantity: 100,
      acceptedQuantity: 96,
      rejectedQuantity: 4,
      unit: "fillets",
      assignedEmployee: "Chef Bilal Khan",
      storageLocation: "Cold Storage",
      plannedMaterialCostPkr: 13200,
      actualMaterialCostPkr: 14080,
      varianceReason: "Cooking Loss / Trim (+1.0 kg)",
      status: "Completed",
      scheduledDate: "2026-12-05",
      ingredientId: "inv-chicken",
      plannedIngredientQty: 15,
      actualIngredientQty: 16
    },
    {
      id: "prod-2",
      orderNumber: "PROD-261102",
      finishedProductName: "Seasoned Spiced Maida Breading Mix",
      productType: "Semi-Finished Good",
      bomVersion: "v1.4",
      plannedQuantity: 25,
      acceptedQuantity: 0,
      rejectedQuantity: 0,
      unit: "kg",
      assignedEmployee: "Usman Tariq",
      storageLocation: "Kitchen Line",
      plannedMaterialCostPkr: 4375,
      actualMaterialCostPkr: 4375,
      status: "Materials Reserved",
      scheduledDate: "2026-12-06",
      ingredientId: "inv-maida",
      plannedIngredientQty: 25,
      actualIngredientQty: 25
    }
  ],
  journalEntries: [
    {
      id: "je-1",
      entryNumber: "JE-261101",
      date: "2026-12-04",
      reference: "SINV-8841",
      description: "Supplier Invoice Matched \u2014 Punjab Fresh Poultry Co.",
      debitAccount: "1200 \xB7 Kitchen Inventory",
      creditAccount: "2100 \xB7 Accounts Payable",
      amountPkr: 26400
    },
    {
      id: "je-2",
      entryNumber: "JE-261102",
      date: "2026-12-05",
      reference: "PAY-261101",
      description: "Partial AP Payment via IBFT \u2014 Punjab Fresh Poultry Co.",
      debitAccount: "2100 \xB7 Accounts Payable",
      creditAccount: "1020 \xB7 Meezan Bank Main",
      amountPkr: 12e3
    },
    {
      id: "je-3",
      entryNumber: "JE-261103",
      date: "2026-12-06",
      reference: "EXP-261101",
      description: "LESCO Commercial Kitchen Electricity Bill",
      debitAccount: "5210 \xB7 Utilities Expense",
      creditAccount: "1020 \xB7 Meezan Bank Main",
      amountPkr: 28500
    }
  ],
  expenses: [
    {
      id: "exp-1",
      expenseNumber: "EXP-261101",
      category: "Electricity",
      vendor: "LESCO Commercial",
      amountPkr: 28500,
      paymentMethod: "Bank Transfer",
      date: "2026-12-06",
      status: "Approved",
      notes: "Fryers & cold storage commercial meter"
    },
    {
      id: "exp-2",
      expenseNumber: "EXP-261102",
      category: "Packaging",
      vendor: "Lahore Kraft Box Co.",
      amountPkr: 14200,
      paymentMethod: "Cash",
      date: "2026-12-05",
      status: "Approved",
      notes: "1,000 Zinger meal boxes & greaseproof wraps"
    },
    {
      id: "exp-3",
      expenseNumber: "EXP-261103",
      category: "Gas",
      vendor: "SNGPL Commercial",
      amountPkr: 11800,
      paymentMethod: "Bank Transfer",
      date: "2026-12-04",
      status: "Approved",
      notes: "Grill & pressure fryer line"
    }
  ],
  employees: [
    {
      id: "emp-0",
      name: "Sumaiya (Admin)",
      email: "sumaiyahussain270@gmail.com",
      role: "Owner/Admin",
      pin: "1111",
      shift: "Full Day (10AM-10PM)",
      status: "Clocked In",
      monthlySalaryPkr: 120000,
      clockInTime: "09:45 AM"
    },
    {
      id: "emp-1",
      name: "Sana Malik",
      email: "sana@biteflow.pk",
      role: "Cashier",
      pin: "2222",
      shift: "Evening (4PM-12AM)",
      status: "Clocked In",
      monthlySalaryPkr: 48e3,
      clockInTime: "04:01 PM"
    },
    {
      id: "emp-2",
      name: "Bilal Khan",
      email: "bilal@biteflow.pk",
      role: "Chef",
      pin: "3333",
      shift: "Evening (4PM-12AM)",
      status: "Clocked In",
      monthlySalaryPkr: 85e3,
      clockInTime: "03:55 PM"
    },
    {
      id: "emp-3",
      name: "Usman Tariq",
      email: "usman@biteflow.pk",
      role: "Storekeeper",
      pin: "4444",
      shift: "Morning (10AM-6PM)",
      status: "Clocked Out",
      monthlySalaryPkr: 55e3
    }
  ],
  rolePermissions: {
    "Owner/Admin": ["dashboard", "pos", "ecommerce", "kitchen", "inventory", "purchasing", "finance", "ai", "system"],
    "Cashier": ["dashboard", "pos", "ecommerce", "kitchen"],
    "Chef": ["dashboard", "kitchen", "inventory", "ai"],
    "Storekeeper": ["dashboard", "inventory", "purchasing"]
  },
  systemSettings: {
    restaurantName: "BiteFlow Burgers",
    branchLabel: "MM Alam Road, Gulberg III, Lahore",
    currency: "PKR",
    taxRatePct: 16,
    taxInclusive: false,
    serviceChargePct: 0,
    taxNtnNumber: "NTN-4418920-7",
    receiptPrinter: { name: "Epson TM-T88VI Counter", paperWidth: "80mm", autoPrint: true, footerNote: "Thank you for crunching with BiteFlow Burgers!" },
    kitchenPrinter: { name: "Star TSP143III Kitchen KOT", paperWidth: "80mm", autoPrint: true, splitByStation: true },
    paymentGatewayMode: "cod_only",
    offlineCacheEnabled: true
  },
  dismissedAlertIds: [],
  aiCampaigns: [
    {
      id: "camp-1",
      title: "Weekend Crunch Comeback",
      segment: "Lapsed Customers",
      promoCode: "BITE15",
      channel: "WhatsApp + SMS",
      createdAt: "2026-12-04",
      status: "Active"
    }
  ],
  aiRndDrafts: [],
  customers: [
    {
      id: "crm-1",
      name: "Ayesha Khan",
      phone: "+92 300 4192831",
      ordersCount: 14,
      totalSpentPkr: 24800,
      loyaltyPoints: 496,
      tier: "Gold",
      lastOrderDate: "2026-12-06"
    },
    {
      id: "crm-2",
      name: "Hamza Tariq",
      phone: "+92 321 8845120",
      ordersCount: 8,
      totalSpentPkr: 15200,
      loyaltyPoints: 304,
      tier: "Silver",
      lastOrderDate: "2026-12-05"
    },
    {
      id: "crm-3",
      name: "Zainab Ali",
      phone: "+92 300 1234567",
      ordersCount: 4,
      totalSpentPkr: 5640,
      loyaltyPoints: 112,
      tier: "Bronze",
      lastOrderDate: "2026-11-12"
    },
    {
      id: "crm-4",
      name: "Omar Farooq",
      phone: "+92 333 9812345",
      ordersCount: 6,
      totalSpentPkr: 9850,
      loyaltyPoints: 197,
      tier: "Bronze",
      lastOrderDate: "2026-11-08"
    }
  ],
  importHistory: [
    {
      id: "imp-1",
      importNumber: "IMP-261101",
      filename: "biteflow_raw_materials_nov2026.csv",
      importType: "Materials",
      totalRows: 7,
      successfulRows: 7,
      failedRows: 0,
      duplicatePolicy: "Update",
      uploadedAt: "2026-11-25T11:20:00.000Z",
      uploadedBy: "Sumaiya (Admin)"
    }
  ]
};
export {
  INITIAL_ERP_STATE
};
