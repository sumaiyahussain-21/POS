export const RESTAURANT_WHATSAPP_NUMBER = "923152959428";

export const INITIAL_SUPPLIERS = [
  {
    "id": "sup-punjab-poultry",
    "name": "Punjab Fresh Poultry Co.",
    "category": "Poultry & Meats",
    "contactPerson": "Tariq Mehmood",
    "phoneNumber": "+92 300 4112233",
    "whatsappNumber": "+92 300 4112233",
    "email": "orders@punjabpoultry.pk",
    "leadTime": "Same day",
    "leadTimeDays": 1,
    "paymentTerms": "Net 7 Days",
    "rating": 4.9,
    "address": "Plot 14, Kot Lakhpat Industrial Area, Lahore"
  },
  {
    "id": "sup-lahore-bakery",
    "name": "Lahore Artisan Bakehouse",
    "category": "Bakery & Buns",
    "contactPerson": "Kamran Siddiqui",
    "phoneNumber": "+92 321 5544332",
    "whatsappNumber": "+92 321 5544332",
    "email": "dispatch@lahorebakehouse.pk",
    "leadTime": "Next morning",
    "leadTimeDays": 1,
    "paymentTerms": "Net 7 Days",
    "rating": 4.8,
    "address": "Block C, Gulberg III, Lahore"
  },
  {
    "id": "sup-ravi-mills",
    "name": "Ravi Fine Flour & Dry Mills",
    "category": "Dry Goods / Maida & Oil",
    "contactPerson": "Imran Qureshi",
    "phoneNumber": "+92 301 7788990",
    "whatsappNumber": "+92 301 7788990",
    "email": "sales@ravimills.pk",
    "leadTime": "2 Days",
    "leadTimeDays": 2,
    "paymentTerms": "Net 15 Days",
    "rating": 4.7,
    "address": "Multan Road Industrial Zone, Lahore"
  },
  {
    "id": "sup-alfajar-dairy",
    "name": "Al-Fajar Dairy & Gourmet Sauces",
    "category": "Dairy & Sauces",
    "contactPerson": "Salman Farooq",
    "phoneNumber": "+92 333 6655441",
    "whatsappNumber": "+92 333 6655441",
    "email": "supply@alfajardairy.pk",
    "leadTime": "1-2 Days",
    "leadTimeDays": 2,
    "paymentTerms": "Net 10 Days",
    "rating": 4.9,
    "address": "Sundar Industrial Estate, Lahore"
  },
  {
    "id": "sup-freshfarms",
    "name": "FreshFarms Agro Cold Chain",
    "category": "Frozen Fries & Produce",
    "contactPerson": "Usman Cheema",
    "phoneNumber": "+92 345 2233445",
    "whatsappNumber": "+92 345 2233445",
    "email": "coldchain@freshfarms.pk",
    "leadTime": "2 Days",
    "leadTimeDays": 2,
    "paymentTerms": "Net 15 Days",
    "rating": 4.6,
    "address": "Thokar Niaz Baig Cold Storage, Lahore"
  },
  {
    "id": "sup-metro-bev",
    "name": "Metro Beverage Distributors",
    "category": "Beverages",
    "contactPerson": "Faisal Nawaz",
    "phoneNumber": "+92 300 9900112",
    "whatsappNumber": "+92 300 9900112",
    "email": "trade@metrobev.pk",
    "leadTime": "Same day",
    "leadTimeDays": 1,
    "paymentTerms": "Cash on Delivery",
    "rating": 4.8,
    "address": "Model Town Link Road, Lahore"
  }
];

export const INITIAL_INVENTORY = [
  {
    "id": "inv-chicken",
    "sku": "RM-001",
    "name": "Chicken Fillets",
    "currentStock": 4.2,
    "unit": "kg",
    "reorderLevel": 12,
    "reorderQuantity": 25,
    "leadDays": 1,
    "procurementType": "Automatic Purchase order to Supplier",
    "supplierId": "sup-punjab-poultry",
    "supplierName": "Punjab Fresh Poultry Co.",
    "unitCostEstimatePkr": 880,
    "lastUpdated": "2026-12-10T07:30:00.000Z"
  },
  {
    "id": "inv-buns",
    "sku": "RM-002",
    "name": "Brioche Burger Buns",
    "currentStock": 86,
    "unit": "pcs",
    "reorderLevel": 50,
    "reorderQuantity": 120,
    "leadDays": 1,
    "procurementType": "Draft PO",
    "supplierId": "sup-lahore-bakery",
    "supplierName": "Lahore Artisan Bakehouse",
    "unitCostEstimatePkr": 55,
    "lastUpdated": "2026-12-10T07:45:00.000Z"
  },
  {
    "id": "inv-maida",
    "sku": "RM-003",
    "name": "Seasoned Flour / Maida",
    "currentStock": 18,
    "unit": "kg",
    "reorderLevel": 10,
    "reorderQuantity": 25,
    "leadDays": 2,
    "procurementType": "Draft PO",
    "supplierId": "sup-ravi-mills",
    "supplierName": "Ravi Fine Flour & Dry Mills",
    "unitCostEstimatePkr": 175,
    "lastUpdated": "2026-12-09T18:10:00.000Z"
  },
  {
    "id": "inv-cheese",
    "sku": "RM-004",
    "name": "Aged Cheddar Cheese Slices",
    "currentStock": 174,
    "unit": "slices",
    "reorderLevel": 200,
    "reorderQuantity": 200,
    "leadDays": 2,
    "procurementType": "Draft PO",
    "supplierId": "sup-alfajar-dairy",
    "supplierName": "Al-Fajar Dairy & Gourmet Sauces",
    "unitCostEstimatePkr": 45,
    "lastUpdated": "2026-12-10T08:00:00.000Z"
  },
  {
    "id": "inv-oil",
    "sku": "RM-005",
    "name": "Refined Frying Oil",
    "currentStock": 28,
    "unit": "L",
    "reorderLevel": 15,
    "reorderQuantity": 30,
    "leadDays": 2,
    "procurementType": "Draft PO",
    "supplierId": "sup-ravi-mills",
    "supplierName": "Ravi Fine Flour & Dry Mills",
    "unitCostEstimatePkr": 520,
    "lastUpdated": "2026-12-09T16:00:00.000Z"
  },
  {
    "id": "inv-potato",
    "sku": "RM-006",
    "name": "Frozen Skin-On Fries",
    "currentStock": 24,
    "unit": "kg",
    "reorderLevel": 12,
    "reorderQuantity": 30,
    "leadDays": 2,
    "procurementType": "Draft PO",
    "supplierId": "sup-freshfarms",
    "supplierName": "FreshFarms Agro Cold Chain",
    "unitCostEstimatePkr": 340,
    "lastUpdated": "2026-12-09T14:20:00.000Z"
  },
  {
    "id": "inv-sauce",
    "sku": "RM-007",
    "name": "Signature Garlic Mayo & Sauce",
    "currentStock": 14,
    "unit": "L",
    "reorderLevel": 8,
    "reorderQuantity": 20,
    "leadDays": 2,
    "procurementType": "Draft PO",
    "supplierId": "sup-alfajar-dairy",
    "supplierName": "Al-Fajar Dairy & Gourmet Sauces",
    "unitCostEstimatePkr": 640,
    "lastUpdated": "2026-12-10T06:50:00.000Z"
  },
  {
    "id": "inv-drinks",
    "sku": "RM-008",
    "name": "Chilled Craft Beverages",
    "currentStock": 95,
    "unit": "bottles",
    "reorderLevel": 40,
    "reorderQuantity": 96,
    "leadDays": 1,
    "procurementType": "Automatic Purchase order to Supplier",
    "supplierId": "sup-metro-bev",
    "supplierName": "Metro Beverage Distributors",
    "unitCostEstimatePkr": 95,
    "lastUpdated": "2026-12-10T08:15:00.000Z"
  }
];

export const INITIAL_MENU = [
  {
    "id": "burger-classic-zinger",
    "name": "Classic Crispy Zinger",
    "category": "Signature Burgers",
    "pricePkr": 690,
    "description": "Golden buttermilk-fried chicken fillet, crisp iceberg, aged cheddar slice & smoky garlic mayo in toasted brioche.",
    "artwork": "crispy-zinger",
    "imageUrl": "/assets/food/classic-zinger.webp",
    "badge": "Bestseller",
    "prepMins": 9,
    "recipe": [
      {
        "inventoryItemId": "inv-chicken",
        "quantity": 0.15,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-buns",
        "quantity": 1,
        "unit": "pcs"
      },
      {
        "inventoryItemId": "inv-maida",
        "quantity": 0.03,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-cheese",
        "quantity": 1,
        "unit": "slices"
      },
      {
        "inventoryItemId": "inv-sauce",
        "quantity": 0.03,
        "unit": "L"
      }
    ]
  },
  {
    "id": "burger-double-crunch",
    "name": "Double Crunch Tower",
    "category": "Signature Burgers",
    "pricePkr": 950,
    "description": "Two crunchy spiced chicken fillets stacked with double cheddar melt, jalapeno relish & house chipotle sauce.",
    "artwork": "double-crunch",
    "imageUrl": "/assets/food/double-crunch.webp",
    "badge": "Chef Pick",
    "prepMins": 11,
    "recipe": [
      {
        "inventoryItemId": "inv-chicken",
        "quantity": 0.25,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-buns",
        "quantity": 1,
        "unit": "pcs"
      },
      {
        "inventoryItemId": "inv-maida",
        "quantity": 0.05,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-cheese",
        "quantity": 2,
        "unit": "slices"
      },
      {
        "inventoryItemId": "inv-sauce",
        "quantity": 0.04,
        "unit": "L"
      }
    ]
  },
  {
    "id": "burger-smokehouse-beef",
    "name": "Smokehouse Grill Burger",
    "category": "Signature Burgers",
    "pricePkr": 890,
    "description": "Flame-charred gourmet fillet glazed in hickory BBQ, caramelized onions & double melted cheddar.",
    "artwork": "smokehouse-burger",
    "imageUrl": "/assets/food/smokehouse-burger.webp",
    "badge": "Popular",
    "prepMins": 12,
    "recipe": [
      {
        "inventoryItemId": "inv-chicken",
        "quantity": 0.18,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-buns",
        "quantity": 1,
        "unit": "pcs"
      },
      {
        "inventoryItemId": "inv-cheese",
        "quantity": 2,
        "unit": "slices"
      },
      {
        "inventoryItemId": "inv-sauce",
        "quantity": 0.04,
        "unit": "L"
      }
    ]
  },
  {
    "id": "burger-fiery-peri",
    "name": "Fiery Peri Crunch",
    "category": "Signature Burgers",
    "pricePkr": 760,
    "description": "Crispy fillet tossed in house peri-peri glaze, pickled jalapenos & cooling herb ranch.",
    "artwork": "crispy-zinger",
    "imageUrl": "/assets/food/classic-zinger.webp",
    "badge": "Spicy",
    "prepMins": 10,
    "recipe": [
      {
        "inventoryItemId": "inv-chicken",
        "quantity": 0.16,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-buns",
        "quantity": 1,
        "unit": "pcs"
      },
      {
        "inventoryItemId": "inv-maida",
        "quantity": 0.03,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-sauce",
        "quantity": 0.04,
        "unit": "L"
      }
    ]
  },
  {
    "id": "deal-crispy-zinger-box",
    "name": "Crispy Zinger Box Deal",
    "category": "Deals & Boxes",
    "pricePkr": 1090,
    "description": "1 Classic Crispy Zinger, regular skin-on fries, 1 chilled craft drink & signature garlic dip.",
    "artwork": "zinger-box",
    "imageUrl": "/assets/food/zinger-box-card.webp",
    "badge": "Best Value",
    "prepMins": 10,
    "recipe": [
      {
        "inventoryItemId": "inv-chicken",
        "quantity": 0.15,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-buns",
        "quantity": 1,
        "unit": "pcs"
      },
      {
        "inventoryItemId": "inv-maida",
        "quantity": 0.03,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-cheese",
        "quantity": 1,
        "unit": "slices"
      },
      {
        "inventoryItemId": "inv-potato",
        "quantity": 0.2,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-drinks",
        "quantity": 1,
        "unit": "bottles"
      }
    ]
  },
  {
    "id": "deal-duo-feast",
    "name": "Duo Crunch Combo",
    "category": "Deals & Boxes",
    "pricePkr": 1890,
    "description": "2 Signature Zingers, 1 large loaded cheddar fries & 2 chilled craft beverages.",
    "artwork": "double-crunch",
    "imageUrl": "/assets/food/double-crunch.webp",
    "badge": "Save 18%",
    "prepMins": 12,
    "recipe": [
      {
        "inventoryItemId": "inv-chicken",
        "quantity": 0.3,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-buns",
        "quantity": 2,
        "unit": "pcs"
      },
      {
        "inventoryItemId": "inv-cheese",
        "quantity": 3,
        "unit": "slices"
      },
      {
        "inventoryItemId": "inv-potato",
        "quantity": 0.35,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-drinks",
        "quantity": 2,
        "unit": "bottles"
      }
    ]
  },
  {
    "id": "deal-family-bucket",
    "name": "Family Feast Bucket",
    "category": "Deals & Boxes",
    "pricePkr": 3490,
    "description": "4 Crispy Burgers, 2 large fries, 4 chilled drinks & 4 house dips — built for family nights.",
    "artwork": "family-bucket",
    "imageUrl": "/assets/food/family-bucket.webp",
    "badge": "Family Deal",
    "prepMins": 15,
    "recipe": [
      {
        "inventoryItemId": "inv-chicken",
        "quantity": 0.6,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-buns",
        "quantity": 4,
        "unit": "pcs"
      },
      {
        "inventoryItemId": "inv-cheese",
        "quantity": 4,
        "unit": "slices"
      },
      {
        "inventoryItemId": "inv-potato",
        "quantity": 0.6,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-drinks",
        "quantity": 4,
        "unit": "bottles"
      }
    ]
  },
  {
    "id": "fries-loaded-cheddar",
    "name": "Loaded Cheddar Fries",
    "category": "Loaded Fries",
    "pricePkr": 520,
    "description": "Crispy golden skin-on fries drenched in warm cheddar sauce, crispy chicken bits & jalapenos.",
    "artwork": "loaded-fries",
    "imageUrl": "/assets/food/loaded-fries.webp",
    "badge": "Fan Favorite",
    "prepMins": 7,
    "recipe": [
      {
        "inventoryItemId": "inv-potato",
        "quantity": 0.3,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-cheese",
        "quantity": 2,
        "unit": "slices"
      },
      {
        "inventoryItemId": "inv-oil",
        "quantity": 0.05,
        "unit": "L"
      },
      {
        "inventoryItemId": "inv-sauce",
        "quantity": 0.04,
        "unit": "L"
      }
    ]
  },
  {
    "id": "fries-masala-crisp",
    "name": "Masala Crispy Fries",
    "category": "Loaded Fries",
    "pricePkr": 350,
    "description": "Double-fried skin-on fries dusted with Lahore chaat spice & served with smoky ketchup.",
    "artwork": "loaded-fries",
    "imageUrl": "/assets/food/loaded-fries.webp",
    "prepMins": 6,
    "recipe": [
      {
        "inventoryItemId": "inv-potato",
        "quantity": 0.25,
        "unit": "kg"
      },
      {
        "inventoryItemId": "inv-oil",
        "quantity": 0.04,
        "unit": "L"
      }
    ]
  },
  {
    "id": "drink-craft-cola",
    "name": "Chilled Craft Cola",
    "category": "Chilled Drinks",
    "pricePkr": 180,
    "description": "Ice-cold 500ml craft cola served with fresh lemon wedge.",
    "artwork": "chilled-drinks",
    "imageUrl": "/assets/food/chilled-drinks.webp",
    "prepMins": 2,
    "recipe": [
      {
        "inventoryItemId": "inv-drinks",
        "quantity": 1,
        "unit": "bottles"
      }
    ]
  },
  {
    "id": "drink-mint-cooler",
    "name": "Fresh Mint Margarita",
    "category": "Chilled Drinks",
    "pricePkr": 290,
    "description": "Crushed ice lime & fresh garden mint cooler with black salt finish.",
    "artwork": "chilled-drinks",
    "imageUrl": "/assets/food/chilled-drinks.webp",
    "prepMins": 3,
    "recipe": [
      {
        "inventoryItemId": "inv-drinks",
        "quantity": 1,
        "unit": "bottles"
      }
    ]
  }
];

export const INITIAL_ORDERS = [
  {
    "id": "ord-2045",
    "orderNumber": "ORD-2045",
    "tokenNumber": "T-104",
    "source": "Website",
    "fulfillmentType": "Delivery",
    "customerName": "Zainab Tariq",
    "whatsappNumber": "+92 321 4455667",
    "deliveryAddress": "House 22-C, DHA Phase 5, Lahore",
    "status": "Preparing",
    "paymentMethod": "Cash on Delivery",
    "subtotalPkr": 2470,
    "discountPkr": 180,
    "taxPkr": 366,
    "deliveryFeePkr": 0,
    "totalPkr": 2656,
    "recipeDeducted": false,
    "createdAt": "2026-12-10T09:15:00.000Z",
    "items": [
      {
        "menuItemId": "burger-classic-zinger",
        "name": "Classic Crispy Zinger",
        "pricePkr": 690,
        "quantity": 2,
        "artwork": "crispy-zinger"
      },
      {
        "menuItemId": "deal-crispy-zinger-box",
        "name": "Crispy Zinger Box Deal",
        "pricePkr": 1090,
        "quantity": 1,
        "artwork": "zinger-box"
      }
    ]
  },
  {
    "id": "ord-2044",
    "orderNumber": "ORD-2044",
    "tokenNumber": "T-103",
    "source": "POS (Dine-In)",
    "fulfillmentType": "Dine-In",
    "customerName": "Hamza Javed",
    "whatsappNumber": "+92 300 7766554",
    "deliveryAddress": "Counter / Dine-In",
    "status": "Delivered",
    "paymentMethod": "Card",
    "subtotalPkr": 2420,
    "discountPkr": 0,
    "taxPkr": 387,
    "deliveryFeePkr": 0,
    "totalPkr": 2807,
    "recipeDeducted": true,
    "createdAt": "2026-12-10T08:40:00.000Z",
    "items": [
      {
        "menuItemId": "burger-double-crunch",
        "name": "Double Crunch Tower",
        "pricePkr": 950,
        "quantity": 2,
        "artwork": "double-crunch"
      },
      {
        "menuItemId": "fries-loaded-cheddar",
        "name": "Loaded Cheddar Fries",
        "pricePkr": 520,
        "quantity": 1,
        "artwork": "loaded-fries"
      }
    ]
  },
  {
    "id": "ord-2043",
    "orderNumber": "ORD-2043",
    "tokenNumber": "T-102",
    "source": "POS (Takeaway)",
    "fulfillmentType": "Pickup",
    "customerName": "Saad Mahmood",
    "whatsappNumber": "+92 333 9988112",
    "deliveryAddress": "Self Pickup",
    "status": "Delivered",
    "paymentMethod": "Cash",
    "subtotalPkr": 2560,
    "discountPkr": 200,
    "taxPkr": 378,
    "deliveryFeePkr": 0,
    "totalPkr": 2738,
    "recipeDeducted": true,
    "createdAt": "2026-12-09T19:25:00.000Z",
    "items": [
      {
        "menuItemId": "burger-classic-zinger",
        "name": "Classic Crispy Zinger",
        "pricePkr": 690,
        "quantity": 3,
        "artwork": "crispy-zinger"
      },
      {
        "menuItemId": "drink-craft-cola",
        "name": "Chilled Craft Cola",
        "pricePkr": 180,
        "quantity": 1,
        "artwork": "chilled-drinks"
      },
      {
        "menuItemId": "drink-mint-cooler",
        "name": "Fresh Mint Margarita",
        "pricePkr": 290,
        "quantity": 1,
        "artwork": "chilled-drinks"
      }
    ]
  },
  {
    "id": "ord-2042",
    "orderNumber": "ORD-2042",
    "tokenNumber": "T-101",
    "source": "Website",
    "fulfillmentType": "Delivery",
    "customerName": "Ayesha Malik",
    "whatsappNumber": "+92 301 5544221",
    "deliveryAddress": "Street 8, Block K, Gulberg II, Lahore",
    "status": "Delivered",
    "paymentMethod": "Card",
    "subtotalPkr": 4010,
    "discountPkr": 0,
    "taxPkr": 642,
    "deliveryFeePkr": 0,
    "totalPkr": 4652,
    "recipeDeducted": true,
    "createdAt": "2026-12-08T20:10:00.000Z",
    "items": [
      {
        "menuItemId": "deal-family-bucket",
        "name": "Family Feast Bucket",
        "pricePkr": 3490,
        "quantity": 1,
        "artwork": "family-bucket"
      },
      {
        "menuItemId": "fries-loaded-cheddar",
        "name": "Loaded Cheddar Fries",
        "pricePkr": 520,
        "quantity": 1,
        "artwork": "loaded-fries"
      }
    ]
  },
  {
    "id": "ord-2041",
    "orderNumber": "ORD-2041",
    "tokenNumber": "T-100",
    "source": "POS (Dine-In)",
    "fulfillmentType": "Dine-In",
    "customerName": "Omar Farooq",
    "whatsappNumber": "+92 322 1122334",
    "deliveryAddress": "Counter / Dine-In",
    "status": "Delivered",
    "paymentMethod": "Split",
    "splitCashPkr": 1500,
    "splitCardPkr": 1621,
    "subtotalPkr": 2690,
    "discountPkr": 0,
    "taxPkr": 431,
    "deliveryFeePkr": 0,
    "totalPkr": 3121,
    "recipeDeducted": true,
    "createdAt": "2026-12-07T14:30:00.000Z",
    "items": [
      {
        "menuItemId": "burger-smokehouse-beef",
        "name": "Smokehouse Grill Burger",
        "pricePkr": 890,
        "quantity": 2,
        "artwork": "smokehouse-burger"
      },
      {
        "menuItemId": "burger-classic-zinger",
        "name": "Classic Crispy Zinger",
        "pricePkr": 690,
        "quantity": 1,
        "artwork": "crispy-zinger"
      },
      {
        "menuItemId": "fries-masala-crisp",
        "name": "Masala Crispy Fries",
        "pricePkr": 350,
        "quantity": 1,
        "artwork": "loaded-fries"
      }
    ]
  }
];

export const INITIAL_PURCHASES = [
  {
    "id": "pur-261104",
    "grnNumber": "GRN-261104",
    "inventoryItemId": "inv-cheese",
    "materialName": "Aged Cheddar Cheese Slices",
    "quantityReceived": 100,
    "unit": "slices",
    "totalCostPkr": 4500,
    "supplierName": "Al-Fajar Dairy & Gourmet Sauces",
    "paymentStatus": "Paid",
    "receivedAt": "2026-12-08T10:20:00.000Z"
  },
  {
    "id": "pur-261103",
    "grnNumber": "GRN-261103",
    "inventoryItemId": "inv-buns",
    "materialName": "Brioche Burger Buns",
    "quantityReceived": 120,
    "unit": "pcs",
    "totalCostPkr": 6600,
    "supplierName": "Lahore Artisan Bakehouse",
    "paymentStatus": "Paid",
    "receivedAt": "2026-12-07T08:00:00.000Z"
  }
];

export const INITIAL_WASTAGE_LOGS = [
  {
    "id": "wst-1",
    "inventoryItemId": "inv-buns",
    "itemName": "Brioche Burger Buns",
    "materialName": "Brioche Burger Buns",
    "quantity": 4,
    "quantityLost": 4,
    "unit": "pcs",
    "estimatedCostPkr": 220,
    "reason": "Crushed tray during rush",
    "loggedAt": "2026-12-09T21:10:00.000Z"
  }
];

export function createInitialState() {
  return structuredClone({
    menu: INITIAL_MENU,
    orders: INITIAL_ORDERS,
    inventory: INITIAL_INVENTORY,
    purchases: INITIAL_PURCHASES,
    wastageLogs: INITIAL_WASTAGE_LOGS,
    suppliers: INITIAL_SUPPLIERS,
    adminUser: {
  "name": "Ahmed Raza",
  "email": "admin@biteflow.pk",
  "role": "Owner/Admin"
}
  });
}
