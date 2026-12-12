export const INITIAL_ERP_STATE = {
  "activeStaffId": "emp-owner",
  "employees": [
    {
      "id": "emp-owner",
      "name": "Ahmed Raza",
      "role": "Owner/Admin",
      "pin": "1111",
      "phone": "+92 300 8899441",
      "email": "admin@biteflow.pk",
      "status": "Clocked In",
      "clockInTime": "08:00 AM",
      "hourlyRatePkr": 1500
    },
    {
      "id": "emp-cashier",
      "name": "Hina Shahzad",
      "role": "Cashier",
      "pin": "2222",
      "phone": "+92 321 7766551",
      "email": "pos@biteflow.pk",
      "status": "Clocked In",
      "clockInTime": "08:30 AM",
      "hourlyRatePkr": 650
    },
    {
      "id": "emp-chef",
      "name": "Chef Bilal Qureshi",
      "role": "Chef",
      "pin": "3333",
      "phone": "+92 333 4433221",
      "email": "kitchen@biteflow.pk",
      "status": "Clocked In",
      "clockInTime": "08:15 AM",
      "hourlyRatePkr": 950
    },
    {
      "id": "emp-store",
      "name": "Noman Akram",
      "role": "Storekeeper",
      "pin": "4444",
      "phone": "+92 301 9988771",
      "email": "store@biteflow.pk",
      "status": "Clocked Out",
      "hourlyRatePkr": 700
    }
  ],
  "rolePermissions": {
    "Owner/Admin": [
      "dashboard",
      "pos",
      "ecommerce",
      "kitchen",
      "inventory",
      "purchasing",
      "finance",
      "ai",
      "system"
    ],
    "Cashier": [
      "dashboard",
      "pos",
      "ecommerce",
      "kitchen"
    ],
    "Chef": [
      "dashboard",
      "kitchen",
      "inventory",
      "ai"
    ],
    "Storekeeper": [
      "dashboard",
      "inventory",
      "purchasing"
    ]
  },
  "systemSettings": {
    "restaurantName": "BiteFlow Burgers",
    "tagline": "Crispiest Hand-Breaded Burgers in Lahore",
    "address": "42-B MM Alam Road, Gulberg III, Lahore",
    "phone": "+92 300 8899441",
    "email": "billing@biteflow.pk",
    "ntnNumber": "PK-4298104-7",
    "currency": "PKR",
    "taxRatePct": 16,
    "taxInclusive": false,
    "serviceChargePct": 0,
    "receiptFooter": "Thank you for dining with BiteFlow Burgers! Follow @biteflowpk",
    "receiptPrinter": {
      "enabled": true,
      "widthMm": 80,
      "autoPrint": true
    },
    "kitchenPrinter": {
      "enabled": true,
      "stationRouting": true
    }
  },
  "planningMeta": {
    "inv-chicken": {
      "inventoryItemId": "inv-chicken",
      "avgUnitCostPkr": 880,
      "avgDailyConsumption": 10,
      "planningLeadTimeDays": 1,
      "safetyBufferValue": 1.5,
      "safetyStock": 5,
      "moq": 20,
      "reservedStock": 0,
      "blockedStock": 0,
      "storageLocation": "Cold Storage",
      "locationBreakdown": {
        "Dry Store": 0,
        "Cold Storage": 3.2,
        "Kitchen Line": 1
      }
    },
    "inv-buns": {
      "inventoryItemId": "inv-buns",
      "avgUnitCostPkr": 55,
      "avgDailyConsumption": 45,
      "planningLeadTimeDays": 1,
      "safetyBufferValue": 1.25,
      "safetyStock": 25,
      "moq": 100,
      "reservedStock": 4,
      "blockedStock": 0,
      "storageLocation": "Dry Store",
      "locationBreakdown": {
        "Dry Store": 66,
        "Cold Storage": 0,
        "Kitchen Line": 20
      }
    },
    "inv-maida": {
      "inventoryItemId": "inv-maida",
      "avgUnitCostPkr": 175,
      "avgDailyConsumption": 4,
      "planningLeadTimeDays": 2,
      "safetyBufferValue": 1.25,
      "safetyStock": 4,
      "moq": 25,
      "reservedStock": 0,
      "blockedStock": 0,
      "storageLocation": "Dry Store",
      "locationBreakdown": {
        "Dry Store": 14,
        "Cold Storage": 0,
        "Kitchen Line": 4
      }
    },
    "inv-cheese": {
      "inventoryItemId": "inv-cheese",
      "avgUnitCostPkr": 45,
      "avgDailyConsumption": 80,
      "planningLeadTimeDays": 2,
      "safetyBufferValue": 1.25,
      "safetyStock": 40,
      "moq": 200,
      "reservedStock": 0,
      "blockedStock": 0,
      "storageLocation": "Cold Storage",
      "locationBreakdown": {
        "Dry Store": 0,
        "Cold Storage": 144,
        "Kitchen Line": 30
      }
    },
    "inv-oil": {
      "inventoryItemId": "inv-oil",
      "avgUnitCostPkr": 520,
      "avgDailyConsumption": 6,
      "planningLeadTimeDays": 2,
      "safetyBufferValue": 1.25,
      "safetyStock": 6,
      "moq": 25,
      "reservedStock": 0,
      "blockedStock": 0,
      "storageLocation": "Dry Store",
      "locationBreakdown": {
        "Dry Store": 20,
        "Cold Storage": 0,
        "Kitchen Line": 8
      }
    },
    "inv-potato": {
      "inventoryItemId": "inv-potato",
      "avgUnitCostPkr": 340,
      "avgDailyConsumption": 8,
      "planningLeadTimeDays": 2,
      "safetyBufferValue": 1.25,
      "safetyStock": 8,
      "moq": 25,
      "reservedStock": 0,
      "blockedStock": 0,
      "storageLocation": "Cold Storage",
      "locationBreakdown": {
        "Dry Store": 0,
        "Cold Storage": 20,
        "Kitchen Line": 4
      }
    },
    "inv-sauce": {
      "inventoryItemId": "inv-sauce",
      "avgUnitCostPkr": 640,
      "avgDailyConsumption": 3,
      "planningLeadTimeDays": 2,
      "safetyBufferValue": 1.25,
      "safetyStock": 4,
      "moq": 15,
      "reservedStock": 0,
      "blockedStock": 0,
      "storageLocation": "Cold Storage",
      "locationBreakdown": {
        "Dry Store": 6,
        "Cold Storage": 5,
        "Kitchen Line": 3
      }
    },
    "inv-drinks": {
      "inventoryItemId": "inv-drinks",
      "avgUnitCostPkr": 95,
      "avgDailyConsumption": 30,
      "planningLeadTimeDays": 1,
      "safetyBufferValue": 1.25,
      "safetyStock": 24,
      "moq": 48,
      "reservedStock": 0,
      "blockedStock": 0,
      "storageLocation": "Cold Storage",
      "locationBreakdown": {
        "Dry Store": 45,
        "Cold Storage": 50,
        "Kitchen Line": 0
      }
    }
  },
  "uomRules": [
    {
      "id": "uom-chicken",
      "inventoryItemId": "inv-chicken",
      "materialName": "Chicken Fillets",
      "purchaseUnit": "Carton",
      "storageUnit": "kg",
      "recipeUnit": "g",
      "purchaseToStorageFactor": 10,
      "storageToRecipeFactor": 1000
    },
    {
      "id": "uom-buns",
      "inventoryItemId": "inv-buns",
      "materialName": "Brioche Burger Buns",
      "purchaseUnit": "Tray",
      "storageUnit": "pcs",
      "recipeUnit": "pcs",
      "purchaseToStorageFactor": 24,
      "storageToRecipeFactor": 1
    },
    {
      "id": "uom-cheese",
      "inventoryItemId": "inv-cheese",
      "materialName": "Aged Cheddar Cheese Slices",
      "purchaseUnit": "Pack",
      "storageUnit": "slices",
      "recipeUnit": "slices",
      "purchaseToStorageFactor": 50,
      "storageToRecipeFactor": 1
    }
  ],
  "subAssemblies": [
    {
      "id": "sub-zinger-marinade",
      "name": "Buttermilk Zinger Marinade Batch",
      "yieldQty": 5,
      "yieldUnit": "kg",
      "prepMins": 25,
      "ingredients": [
        {
          "inventoryItemId": "inv-maida",
          "quantity": 1.2,
          "unit": "kg"
        },
        {
          "inventoryItemId": "inv-sauce",
          "quantity": 0.8,
          "unit": "L"
        }
      ]
    }
  ],
  "modifiers": [
    {
      "id": "mod-extra-cheese",
      "name": "Extra Aged Cheddar Slice",
      "pricePkr": 90,
      "group": "Add-ons",
      "active": true
    },
    {
      "id": "mod-jalapeno",
      "name": "Pickled Jalapenos",
      "pricePkr": 60,
      "group": "Add-ons",
      "active": true
    },
    {
      "id": "mod-garlic-dip",
      "name": "Smoky Garlic Mayo Dip",
      "pricePkr": 80,
      "group": "Dips",
      "active": true
    },
    {
      "id": "mod-fries-upgrade",
      "name": "Upgrade to Loaded Fries",
      "pricePkr": 190,
      "group": "Combos",
      "active": true
    }
  ],
  "webMenuHiddenIds": [],
  "deliveryZones": [
    {
      "id": "zone-gulberg",
      "name": "Gulberg I, II & III",
      "feePkr": 120,
      "freeAbovePkr": 1200,
      "etaMins": "25–35 min",
      "active": true
    },
    {
      "id": "zone-dha",
      "name": "DHA Phase 1–6",
      "feePkr": 180,
      "freeAbovePkr": 1500,
      "etaMins": "35–45 min",
      "active": true
    },
    {
      "id": "zone-modeltown",
      "name": "Model Town & Johar Town",
      "feePkr": 150,
      "freeAbovePkr": 1400,
      "etaMins": "30–40 min",
      "active": true
    }
  ],
  "pickupSlots": [
    {
      "id": "slot-1",
      "label": "ASAP (15–20 mins)",
      "capacity": 20,
      "bookedCount": 4,
      "active": true
    },
    {
      "id": "slot-2",
      "label": "Lunch Peak (1:00 PM – 2:30 PM)",
      "capacity": 25,
      "bookedCount": 9,
      "active": true
    },
    {
      "id": "slot-3",
      "label": "Dinner Rush (7:30 PM – 9:30 PM)",
      "capacity": 35,
      "bookedCount": 12,
      "active": true
    }
  ],
  "promoCodes": [
    {
      "id": "prm-bite15",
      "code": "BITE15",
      "type": "Percent",
      "value": 15,
      "minOrderPkr": 1000,
      "usedCount": 18,
      "maxUses": 200,
      "active": true
    },
    {
      "id": "prm-flat200",
      "code": "CRUNCH200",
      "type": "Fixed",
      "value": 200,
      "minOrderPkr": 1200,
      "usedCount": 9,
      "maxUses": 150,
      "active": true
    },
    {
      "id": "prm-freedel",
      "code": "FREEDEL",
      "type": "FreeDelivery",
      "value": 0,
      "minOrderPkr": 500,
      "usedCount": 24,
      "maxUses": 300,
      "active": true
    }
  ],
  "loyaltySettings": {
    "enabled": true,
    "earnPointsPer100Pkr": 5,
    "pointValuePkr": 2,
    "minRedeemPoints": 50
  },
  "supplierMappings": [
    {
      "id": "smap-1",
      "inventoryItemId": "inv-chicken",
      "supplierId": "sup-punjab-poultry",
      "contractedPricePkr": 880,
      "leadTimeDays": 1,
      "moq": 20,
      "preferred": true
    },
    {
      "id": "smap-2",
      "inventoryItemId": "inv-buns",
      "supplierId": "sup-lahore-bakery",
      "contractedPricePkr": 55,
      "leadTimeDays": 1,
      "moq": 100,
      "preferred": true
    },
    {
      "id": "smap-3",
      "inventoryItemId": "inv-cheese",
      "supplierId": "sup-alfajar-dairy",
      "contractedPricePkr": 45,
      "leadTimeDays": 2,
      "moq": 200,
      "preferred": true
    },
    {
      "id": "smap-4",
      "inventoryItemId": "inv-maida",
      "supplierId": "sup-ravi-mills",
      "contractedPricePkr": 175,
      "leadTimeDays": 2,
      "moq": 25,
      "preferred": true
    }
  ],
  "autoPoConfig": {
    "enabled": true,
    "mode": "draft_approval",
    "applyMode": "global",
    "perMaterialModes": {
      "inv-chicken": "full_auto_dispatch",
      "inv-cheese": "draft_approval"
    },
    "dispatchWhatsApp": true
  },
  "autoPoLogs": [],
  "requisitions": [
    {
      "id": "pr-1",
      "prNumber": "PR-261201",
      "inventoryItemId": "inv-chicken",
      "materialName": "Chicken Fillets",
      "quantity": 25,
      "unit": "kg",
      "estimatedUnitCostPkr": 880,
      "estimatedTotalPkr": 22000,
      "requestedBy": "Chef Bilal Qureshi",
      "status": "Pending Approval",
      "createdAt": "2026-12-10T07:20:00.000Z"
    }
  ],
  "purchaseOrders": [
    {
      "id": "po-261201",
      "poNumber": "PO-261201",
      "linkedPrNumber": "PR-261201",
      "supplierId": "sup-punjab-poultry",
      "supplierName": "Punjab Fresh Poultry Co.",
      "inventoryItemId": "inv-chicken",
      "materialName": "Chicken Fillets",
      "orderedQuantity": 20,
      "receivedQuantity": 0,
      "unit": "kg",
      "unitPricePkr": 880,
      "totalPkr": 17600,
      "dispatchDate": "2026-12-10",
      "expectedDeliveryDate": "2026-12-11",
      "paymentTerms": "Net 7 Days",
      "status": "Sent",
      "createdBy": "Ahmed Raza",
      "items": [
        {
          "inventoryItemId": "inv-chicken",
          "materialName": "Chicken Fillets",
          "orderedQuantity": 20,
          "receivedQuantity": 0,
          "unit": "kg",
          "unitPricePkr": 880
        }
      ]
    },
    {
      "id": "po-261203",
      "poNumber": "PO-261203",
      "linkedPrNumber": "AUTO-ROP",
      "supplierId": "sup-ravi-mills",
      "supplierName": "Ravi Fine Flour & Dry Mills",
      "inventoryItemId": "inv-maida",
      "materialName": "Seasoned Flour / Maida",
      "orderedQuantity": 25,
      "receivedQuantity": 0,
      "unit": "kg",
      "unitPricePkr": 175,
      "totalPkr": 4375,
      "dispatchDate": "2026-12-10",
      "expectedDeliveryDate": "2026-12-12",
      "paymentTerms": "Net 15 Days",
      "status": "Draft (Pending Approval)",
      "createdBy": "Auto-PO Engine",
      "items": [
        {
          "inventoryItemId": "inv-maida",
          "materialName": "Seasoned Flour / Maida",
          "orderedQuantity": 25,
          "receivedQuantity": 0,
          "unit": "kg",
          "unitPricePkr": 175
        }
      ]
    },
    {
      "id": "po-261202",
      "poNumber": "PO-261202",
      "linkedPrNumber": "MANUAL",
      "supplierId": "sup-lahore-bakery",
      "supplierName": "Lahore Artisan Bakehouse",
      "inventoryItemId": "inv-buns",
      "materialName": "Brioche Burger Buns",
      "orderedQuantity": 120,
      "receivedQuantity": 120,
      "unit": "pcs",
      "unitPricePkr": 55,
      "totalPkr": 6600,
      "dispatchDate": "2026-12-07",
      "expectedDeliveryDate": "2026-12-08",
      "paymentTerms": "Net 7 Days",
      "status": "Fully Received",
      "createdBy": "Ahmed Raza",
      "items": [
        {
          "inventoryItemId": "inv-buns",
          "materialName": "Brioche Burger Buns",
          "orderedQuantity": 120,
          "receivedQuantity": 120,
          "unit": "pcs",
          "unitPricePkr": 55
        }
      ]
    }
  ],
  "grns": [
    {
      "id": "grn-1",
      "grnNumber": "GRN-261104",
      "poNumber": "PO-261202",
      "supplierName": "Lahore Artisan Bakehouse",
      "receivedDate": "2026-12-08",
      "receivedBy": "Noman Akram",
      "items": [
        {
          "inventoryItemId": "inv-buns",
          "materialName": "Brioche Burger Buns",
          "qty": 120,
          "unit": "pcs",
          "batchNumber": "BCH-BUN-01",
          "expiryDate": "2026-12-16"
        }
      ]
    }
  ],
  "invoices": [
    {
      "id": "inv-ap-1",
      "invoiceNumber": "SUP-INV-901",
      "poNumber": "PO-261201",
      "supplierId": "sup-punjab-poultry",
      "supplierName": "Punjab Fresh Poultry Co.",
      "materialName": "Chicken Fillets",
      "invoiceQuantity": 16,
      "invoiceUnitPricePkr": 900,
      "subtotalPkr": 14400,
      "discountPkr": 0,
      "taxPkr": 0,
      "totalAmountPkr": 14400,
      "totalPayablePkr": 14400,
      "paidAmountPkr": 0,
      "issueDate": "2026-11-24",
      "dueDate": "2026-12-02",
      "status": "Unpaid",
      "matchStatus": "Exception",
      "exceptionReason": "Price variance: Invoice PKR 900 vs PO PKR 880"
    },
    {
      "id": "inv-ap-2",
      "invoiceNumber": "SUP-INV-884",
      "poNumber": "PO-261190",
      "supplierId": "sup-ravi-mills",
      "supplierName": "Ravi Fine Flour & Dry Mills",
      "materialName": "Seasoned Flour / Maida",
      "invoiceQuantity": 50,
      "invoiceUnitPricePkr": 175,
      "subtotalPkr": 8750,
      "discountPkr": 0,
      "taxPkr": 0,
      "totalAmountPkr": 8750,
      "totalPayablePkr": 8750,
      "paidAmountPkr": 0,
      "issueDate": "2026-11-05",
      "dueDate": "2026-11-20",
      "status": "Unpaid",
      "matchStatus": "Matched",
      "exceptionReason": ""
    }
  ],
  "salesInvoices": [
    {
      "id": "sinv-2042",
      "invoiceNumber": "INV-2042",
      "orderId": "ord-2042",
      "orderNumber": "ORD-2042",
      "customerName": "Ayesha Malik",
      "customerContact": "+92 301 5544221",
      "deliveryAddress": "Street 8, Block K, Gulberg II, Lahore",
      "channel": "Website",
      "issuedAt": "2026-12-08T20:15:00.000Z",
      "invoiceDate": "2026-12-08",
      "items": [
        {
          "menuItemId": "deal-family-bucket",
          "name": "Family Feast Bucket",
          "pricePkr": 3490,
          "quantity": 1
        },
        {
          "menuItemId": "fries-loaded-cheddar",
          "name": "Loaded Cheddar Fries",
          "pricePkr": 520,
          "quantity": 1
        }
      ],
      "subtotalPkr": 4010,
      "discountPkr": 0,
      "taxPkr": 642,
      "deliveryFeePkr": 0,
      "totalPkr": 4652,
      "paidPkr": 4652,
      "paymentMethod": "Card",
      "status": "Paid"
    },
    {
      "id": "sinv-2041",
      "invoiceNumber": "INV-2041",
      "orderId": "ord-2041",
      "orderNumber": "ORD-2041",
      "customerName": "Omar Farooq",
      "customerContact": "+92 322 1122334",
      "deliveryAddress": "Counter / Dine-In",
      "channel": "POS (Dine-In)",
      "issuedAt": "2026-12-07T14:35:00.000Z",
      "invoiceDate": "2026-12-07",
      "items": [
        {
          "menuItemId": "burger-smokehouse-beef",
          "name": "Smokehouse Grill Burger",
          "pricePkr": 890,
          "quantity": 2
        },
        {
          "menuItemId": "burger-classic-zinger",
          "name": "Classic Crispy Zinger",
          "pricePkr": 690,
          "quantity": 1
        },
        {
          "menuItemId": "fries-masala-crisp",
          "name": "Masala Crispy Fries",
          "pricePkr": 350,
          "quantity": 1
        }
      ],
      "subtotalPkr": 2690,
      "discountPkr": 0,
      "taxPkr": 431,
      "deliveryFeePkr": 0,
      "totalPkr": 3121,
      "paidPkr": 3121,
      "paymentMethod": "Split",
      "status": "Paid"
    }
  ],
  "shifts": [
    {
      "id": "shift-open-1",
      "shiftNumber": "SHF-1210-A",
      "cashierName": "Hina Shahzad",
      "openedAt": "2026-12-10T08:00:00.000Z",
      "openingFloatPkr": 5000,
      "cashSalesPkr": 13950,
      "cardSalesPkr": 8400,
      "splitCashPkr": 0,
      "splitCardPkr": 0,
      "pettyCashOutPkr": 0,
      "status": "Open"
    },
    {
      "id": "shift-closed-1",
      "shiftNumber": "SHF-1209-B",
      "cashierName": "Hina Shahzad",
      "openedAt": "2026-12-09T14:00:00.000Z",
      "closedAt": "2026-12-09T23:00:00.000Z",
      "openingFloatPkr": 5000,
      "cashSalesPkr": 11200,
      "cardSalesPkr": 9800,
      "expectedCashPkr": 16200,
      "countedCashPkr": 15950,
      "variancePkr": -250,
      "status": "Closed"
    }
  ],
  "batches": [
    {
      "id": "bat-cheese-1",
      "batchNumber": "BCH-CHZ-01",
      "grnNumber": "GRN-261101",
      "inventoryItemId": "inv-cheese",
      "materialName": "Aged Cheddar Cheese Slices",
      "supplierId": "sup-alfajar-dairy",
      "supplierName": "Al-Fajar Dairy & Gourmet Sauces",
      "initialQuantity": 74,
      "remainingQuantity": 74,
      "unit": "slices",
      "receivedDate": "2026-12-01",
      "expiryDate": "2026-12-28",
      "storageLocation": "Cold Storage",
      "qualityStatus": "Expiring Soon"
    },
    {
      "id": "bat-cheese-2",
      "batchNumber": "BCH-CHZ-02",
      "grnNumber": "GRN-261104",
      "inventoryItemId": "inv-cheese",
      "materialName": "Aged Cheddar Cheese Slices",
      "supplierId": "sup-alfajar-dairy",
      "supplierName": "Al-Fajar Dairy & Gourmet Sauces",
      "initialQuantity": 100,
      "remainingQuantity": 100,
      "unit": "slices",
      "receivedDate": "2026-12-08",
      "expiryDate": "2027-01-31",
      "storageLocation": "Cold Storage",
      "qualityStatus": "Available"
    },
    {
      "id": "bat-chicken-1",
      "batchNumber": "BCH-CHK-01",
      "grnNumber": "GRN-261102",
      "inventoryItemId": "inv-chicken",
      "materialName": "Chicken Fillets",
      "supplierId": "sup-punjab-poultry",
      "supplierName": "Punjab Fresh Poultry Co.",
      "initialQuantity": 5,
      "remainingQuantity": 1.8,
      "unit": "kg",
      "receivedDate": "2026-12-08",
      "expiryDate": "2026-12-13",
      "storageLocation": "Cold Storage",
      "qualityStatus": "Near Expiry"
    },
    {
      "id": "bat-chicken-2",
      "batchNumber": "BCH-CHK-02",
      "grnNumber": "GRN-261103",
      "inventoryItemId": "inv-chicken",
      "materialName": "Chicken Fillets",
      "supplierId": "sup-punjab-poultry",
      "supplierName": "Punjab Fresh Poultry Co.",
      "initialQuantity": 10,
      "remainingQuantity": 2.4,
      "unit": "kg",
      "receivedDate": "2026-12-09",
      "expiryDate": "2026-12-19",
      "storageLocation": "Cold Storage",
      "qualityStatus": "Available"
    },
    {
      "id": "bat-buns-1",
      "batchNumber": "BCH-BUN-01",
      "grnNumber": "GRN-261104",
      "inventoryItemId": "inv-buns",
      "materialName": "Brioche Burger Buns",
      "supplierId": "sup-lahore-bakery",
      "supplierName": "Lahore Artisan Bakehouse",
      "initialQuantity": 120,
      "remainingQuantity": 86,
      "unit": "pcs",
      "receivedDate": "2026-12-08",
      "expiryDate": "2026-12-16",
      "storageLocation": "Dry Store",
      "qualityStatus": "Available"
    },
    {
      "id": "bat-sauce-exp",
      "batchNumber": "BCH-SAU-00",
      "grnNumber": "GRN-261088",
      "inventoryItemId": "inv-sauce",
      "materialName": "Signature Garlic Mayo & Sauce",
      "supplierId": "sup-alfajar-dairy",
      "supplierName": "Al-Fajar Dairy & Gourmet Sauces",
      "initialQuantity": 2,
      "remainingQuantity": 1.5,
      "unit": "L",
      "receivedDate": "2026-11-10",
      "expiryDate": "2026-12-02",
      "storageLocation": "Cold Storage",
      "qualityStatus": "Expired"
    }
  ],
  "batchRotationConfig": {
    "mode": "FEFO",
    "allowExpiredException": false
  },
  "batchConsumptionLogs": [
    {
      "id": "bclog-seed-1",
      "transactionId": "tx-seed-001",
      "timestamp": "2026-12-09T19:30:00.000Z",
      "inventoryItemId": "inv-chicken",
      "materialName": "Chicken Fillets",
      "batchId": "bat-chicken-1",
      "batchNumber": "BCH-CHK-01",
      "quantityDeducted": 1.2,
      "unit": "kg",
      "remainingAfter": 1.8,
      "mode": "FEFO",
      "overrideReason": "",
      "actorName": "Chef Bilal Qureshi",
      "source": "Kitchen Consumption"
    }
  ],
  "supplierNotifications": [],
  "processedBatchTxIds": [
    "tx-seed-001"
  ],
  "materialEntries": [
    {
      "id": "mat-entry-1",
      "material": "Chicken Fillets (Boneless Breast)",
      "quantity": 25,
      "unit": "kg",
      "deliveryDate": "2026-12-11",
      "netPricePkr": 22000,
      "supplierName": "Punjab Fresh Poultry Co.",
      "source": "sample",
      "createdAt": "2026-12-10T08:00:00.000Z"
    },
    {
      "id": "mat-entry-2",
      "material": "Aged Cheddar Cheese Slices",
      "quantity": 200,
      "unit": "slices",
      "deliveryDate": "2026-12-12",
      "netPricePkr": 9000,
      "supplierName": "Al-Fajar Dairy & Gourmet Sauces",
      "source": "sample",
      "createdAt": "2026-12-10T08:05:00.000Z"
    },
    {
      "id": "mat-entry-3",
      "material": "Brioche Burger Buns",
      "quantity": 120,
      "unit": "pcs",
      "deliveryDate": "2026-12-11",
      "netPricePkr": 6600,
      "supplierName": "Lahore Artisan Bakehouse",
      "source": "sample",
      "createdAt": "2026-12-10T08:10:00.000Z"
    },
    {
      "id": "mat-entry-4",
      "material": "Refined Frying Oil",
      "quantity": 30,
      "unit": "L",
      "deliveryDate": "2026-12-13",
      "netPricePkr": 15600,
      "supplierName": "Ravi Fine Flour & Dry Mills",
      "source": "sample",
      "createdAt": "2026-12-10T08:15:00.000Z"
    }
  ],
  "productionOrders": [
    {
      "id": "prod-1",
      "orderNumber": "PROD-121001",
      "finishedProductName": "Buttermilk Zinger Marinade Batch",
      "productType": "Semi-Finished Good",
      "bomVersion": "v2.2",
      "plannedQuantity": 40,
      "acceptedQuantity": 0,
      "rejectedQuantity": 0,
      "unit": "portions",
      "assignedEmployee": "Chef Bilal Qureshi",
      "storageLocation": "Kitchen Line",
      "plannedMaterialCostPkr": 2800,
      "actualMaterialCostPkr": 2800,
      "status": "Materials Reserved",
      "scheduledDate": "2026-12-10",
      "ingredientId": "inv-maida",
      "plannedIngredientQty": 4,
      "actualIngredientQty": 4
    }
  ],
  "expenses": [
    {
      "id": "exp-1",
      "category": "Utilities & Gas",
      "description": "Commercial Kitchen Gas & Electricity Bill",
      "amountPkr": 4800,
      "paymentMethod": "Bank Transfer",
      "date": "2026-12-08"
    },
    {
      "id": "exp-2",
      "category": "Packaging & Boxes",
      "description": "Branded Burger Boxes & Kraft Bags",
      "amountPkr": 3200,
      "paymentMethod": "Cash",
      "date": "2026-12-09"
    }
  ],
  "pettyCashEntries": [
    {
      "id": "pc-1",
      "type": "Out",
      "description": "Ice bags & fresh coriander emergency buy",
      "amountPkr": 650,
      "recordedBy": "Hina Shahzad",
      "timestamp": "2026-12-10T08:45:00.000Z"
    }
  ],
  "payments": [],
  "openingCashPkr": 42500,
  "openingBankPkr": 284000,
  "glEntries": [],
  "bankAccounts": [
    {
      "id": "acc-cash",
      "name": "POS Cash Drawer & Safe",
      "type": "Cash",
      "balancePkr": 42500
    },
    {
      "id": "acc-meezan",
      "name": "Meezan Bank Business Current",
      "type": "Bank",
      "balancePkr": 284000
    }
  ],
  "stockTakes": [],
  "dismissedAlertIds": [],
  "customers": [
    {
      "id": "crm-1",
      "name": "Zainab Tariq",
      "phone": "+92 321 4455667",
      "ordersCount": 6,
      "totalSpentPkr": 14200,
      "loyaltyPoints": 280,
      "tier": "Gold",
      "lastOrderDate": "2026-12-10"
    },
    {
      "id": "crm-2",
      "name": "Ayesha Malik",
      "phone": "+92 301 5544221",
      "ordersCount": 4,
      "totalSpentPkr": 9850,
      "loyaltyPoints": 190,
      "tier": "Silver",
      "lastOrderDate": "2026-12-08"
    },
    {
      "id": "crm-3",
      "name": "Hamza Javed",
      "phone": "+92 300 7766554",
      "ordersCount": 3,
      "totalSpentPkr": 6400,
      "loyaltyPoints": 120,
      "tier": "Bronze",
      "lastOrderDate": "2026-12-10"
    }
  ],
  "aiCampaigns": [],
  "aiRndDrafts": [],
  "fgInventory": {
    "burger-classic-zinger": {
      "menuItemId": "burger-classic-zinger",
      "onHand": 24,
      "reserved": 4,
      "blocked": 2
    },
    "burger-double-crunch": {
      "menuItemId": "burger-double-crunch",
      "onHand": 12,
      "reserved": 2,
      "blocked": 0
    },
    "deal-zinger-box": {
      "menuItemId": "deal-zinger-box",
      "onHand": 15,
      "reserved": 3,
      "blocked": 2
    },
    "burger-smokehouse-beef": {
      "menuItemId": "burger-smokehouse-beef",
      "onHand": 8,
      "reserved": 0,
      "blocked": 0
    }
  },
  "fgProductionPlans": [
    {
      "id": "fgp-seed-1",
      "planNumber": "FGP-261201",
      "menuItemId": "burger-classic-zinger",
      "dishName": "Classic Crispy Zinger",
      "category": "Signature Burgers",
      "variant": "Standard",
      "kitchenPlant": "Kitchen 01 – Gulberg III (Main)",
      "sourceType": "Confirmed Production Order",
      "plannedQuantity": 180,
      "requirementDate": "2026-12-15",
      "bomVersion": "v1.0",
      "status": "Active",
      "coversOrderIds": []
    },
    {
      "id": "fgp-seed-2",
      "planNumber": "FGP-261202",
      "menuItemId": "burger-double-crunch",
      "dishName": "Double Crunch Tower",
      "category": "Signature Burgers",
      "variant": "Extra Spicy",
      "kitchenPlant": "Kitchen 01 – Gulberg III (Main)",
      "sourceType": "Confirmed Production Order",
      "plannedQuantity": 110,
      "requirementDate": "2026-12-16",
      "bomVersion": "v1.0",
      "status": "Active",
      "coversOrderIds": []
    },
    {
      "id": "fgp-seed-3",
      "planNumber": "FGP-261203",
      "menuItemId": "deal-zinger-box",
      "dishName": "Crispy Zinger Box Deal",
      "category": "Crispy Box Deals",
      "variant": "Large Meal",
      "kitchenPlant": "Kitchen 01 – Gulberg III (Main)",
      "sourceType": "Planned Production Order",
      "plannedQuantity": 75,
      "requirementDate": "2026-12-17",
      "bomVersion": "v1.1",
      "status": "Active",
      "coversOrderIds": []
    },
    {
      "id": "fgp-seed-4",
      "planNumber": "FGP-261204",
      "menuItemId": "burger-smokehouse-beef",
      "dishName": "Smokehouse Grill Burger",
      "category": "Signature Burgers",
      "variant": "Standard",
      "kitchenPlant": "Kitchen 02 – DHA Phase 5",
      "sourceType": "Manual Plan",
      "plannedQuantity": 60,
      "requirementDate": "2026-12-18",
      "bomVersion": "v1.0",
      "status": "Active",
      "coversOrderIds": []
    }
  ],
  "mrpDraftPos": [],
  "mrpRunHistory": []
};
