const RESTAURANT_WHATSAPP_NUMBER = "923008421900";
const INITIAL_MENU_ITEMS = [
  {
    id: "deal-crispy-zinger-box",
    name: "Crispy Zinger Box Deal",
    category: "Crispy Box Deals",
    pricePkr: 1090,
    description: "Signature crunchy buttermilk Zinger burger, 2 crispy strips, golden Masala Fries, special dip, and an ice-cold beverage.",
    ingredients: ["150g Chicken Fillet", "Brioche Bun", "30g Maida", "Cheddar", "Fries", "Drink"],
    artwork: "zinger-box",
    featuredTag: "Box Best Seller",
    recipe: [
      { inventoryItemId: "inv-chicken", quantity: 0.25 },
      { inventoryItemId: "inv-buns", quantity: 1 },
      { inventoryItemId: "inv-maida", quantity: 0.05 },
      { inventoryItemId: "inv-cheese", quantity: 1 },
      { inventoryItemId: "inv-fries", quantity: 0.25 },
      { inventoryItemId: "inv-sauce", quantity: 0.15 },
      { inventoryItemId: "inv-drinks", quantity: 1 }
    ]
  },
  {
    id: "deal-duo-feast",
    name: "Family Crunch Bucket Deal",
    category: "Crispy Box Deals",
    pricePkr: 2150,
    description: "Two Classic Crispy Zingers, shareable Masala Fries bucket, two chilled beverages, and double BiteFlow house dips.",
    ingredients: ["2x Zinger", "Large Fries", "2x Cold Drinks", "2x House Dips"],
    artwork: "duo-feast",
    featuredTag: "Save PKR 340",
    recipe: [
      { inventoryItemId: "inv-chicken", quantity: 0.3 },
      { inventoryItemId: "inv-buns", quantity: 2 },
      { inventoryItemId: "inv-maida", quantity: 0.06 },
      { inventoryItemId: "inv-cheese", quantity: 2 },
      { inventoryItemId: "inv-fries", quantity: 0.45 },
      { inventoryItemId: "inv-sauce", quantity: 0.25 },
      { inventoryItemId: "inv-drinks", quantity: 2 }
    ]
  },
  {
    id: "deal-double-crunch-box",
    name: "Double Crunch Mega Box",
    category: "Crispy Box Deals",
    pricePkr: 1390,
    description: "Double Patty Crunch Burger paired with 2 crispy chicken strips, Masala Loaded Fries, house dip, and an ice-cold cola.",
    ingredients: ["300g Chicken Fillet", "2x Strips", "Loaded Fries", "Dip", "Cold Drink"],
    artwork: "double-smash",
    featuredTag: "Save PKR 260",
    recipe: [
      { inventoryItemId: "inv-chicken", quantity: 0.35 },
      { inventoryItemId: "inv-buns", quantity: 1 },
      { inventoryItemId: "inv-maida", quantity: 0.07 },
      { inventoryItemId: "inv-cheese", quantity: 2 },
      { inventoryItemId: "inv-fries", quantity: 0.25 },
      { inventoryItemId: "inv-sauce", quantity: 0.15 },
      { inventoryItemId: "inv-drinks", quantity: 1 }
    ]
  },
  {
    id: "deal-midnight-bucket",
    name: "Midnight Feast Bucket",
    category: "Crispy Box Deals",
    pricePkr: 3290,
    description: "Four signature crispy & flame-grilled burgers, jumbo Masala Fries, 4 hand-breaded strips, house dips, and 4 chilled drinks.",
    ingredients: ["4x Burgers", "Jumbo Fries", "4x Strips", "4x Cold Drinks"],
    artwork: "zinger-box",
    featuredTag: "Save PKR 550",
    recipe: [
      { inventoryItemId: "inv-chicken", quantity: 0.6 },
      { inventoryItemId: "inv-buns", quantity: 4 },
      { inventoryItemId: "inv-maida", quantity: 0.12 },
      { inventoryItemId: "inv-cheese", quantity: 4 },
      { inventoryItemId: "inv-fries", quantity: 0.6 },
      { inventoryItemId: "inv-sauce", quantity: 0.35 },
      { inventoryItemId: "inv-drinks", quantity: 4 }
    ]
  },
  {
    id: "burger-classic-zinger",
    name: "Classic Crispy Zinger",
    category: "Signature Burgers",
    pricePkr: 690,
    description: "Whole-muscle 150g crispy fried chicken fillet dusted in spiced maida, melted cheddar slice, iceberg, and signature mayo.",
    ingredients: ["150g Chicken Fillet", "1 Burger Bun", "30g Maida", "1 Cheese Slice"],
    artwork: "crispy-zinger",
    featuredTag: "House Favorite",
    recipe: [
      { inventoryItemId: "inv-chicken", quantity: 0.15 },
      { inventoryItemId: "inv-buns", quantity: 1 },
      { inventoryItemId: "inv-maida", quantity: 0.03 },
      { inventoryItemId: "inv-cheese", quantity: 1 },
      { inventoryItemId: "inv-sauce", quantity: 0.1 }
    ]
  },
  {
    id: "burger-double-patty",
    name: "Double Patty Crunch Burger",
    category: "Signature Burgers",
    pricePkr: 890,
    description: "Twin golden seared chicken fillets layered with double aged cheddar, charred onions, pickles, and smoky ember glaze.",
    ingredients: ["300g Chicken Fillet", "1 Burger Bun", "60g Maida", "2 Cheese Slices"],
    artwork: "double-smash",
    featuredTag: "Top Rated",
    recipe: [
      { inventoryItemId: "inv-chicken", quantity: 0.3 },
      { inventoryItemId: "inv-buns", quantity: 1 },
      { inventoryItemId: "inv-maida", quantity: 0.06 },
      { inventoryItemId: "inv-cheese", quantity: 2 },
      { inventoryItemId: "inv-sauce", quantity: 0.15 }
    ]
  },
  {
    id: "burger-smokehouse-grill",
    name: "Smokehouse Flame Grill",
    category: "Everyday Value",
    pricePkr: 580,
    description: "Everyday value flame-grilled spiced chicken breast glazed in ember pepper sauce with cheddar on toasted brioche.",
    ingredients: ["150g Chicken Fillet", "1 Burger Bun", "1 Cheese Slice", "House Sauce"],
    artwork: "smokehouse-grill",
    featuredTag: "Everyday Value",
    recipe: [
      { inventoryItemId: "inv-chicken", quantity: 0.15 },
      { inventoryItemId: "inv-buns", quantity: 1 },
      { inventoryItemId: "inv-cheese", quantity: 1 },
      { inventoryItemId: "inv-sauce", quantity: 0.12 }
    ]
  },
  {
    id: "value-krunch-combo",
    name: "Krunch Everyday Value Meal",
    category: "Everyday Value",
    pricePkr: 740,
    description: "Crunchy spiced fillet burger paired with regular crispy fries and a chilled drink at an unbeatable everyday price.",
    ingredients: ["150g Fillet", "Bun", "30g Maida", "Fries", "Cold Drink"],
    artwork: "crispy-zinger",
    featuredTag: "Best Value",
    recipe: [
      { inventoryItemId: "inv-chicken", quantity: 0.15 },
      { inventoryItemId: "inv-buns", quantity: 1 },
      { inventoryItemId: "inv-maida", quantity: 0.03 },
      { inventoryItemId: "inv-fries", quantity: 0.2 },
      { inventoryItemId: "inv-drinks", quantity: 1 }
    ]
  },
  {
    id: "side-masala-fries",
    name: "Masala Loaded Fries",
    category: "Fries & Sides",
    pricePkr: 420,
    description: "Golden skin-on crispy fries dusted with smoked paprika masala and drizzled with melted cheddar and BiteFlow sauce.",
    ingredients: ["300g Golden Fries", "1 Cheese Slice", "Special Sauce"],
    artwork: "masala-fries",
    recipe: [
      { inventoryItemId: "inv-fries", quantity: 0.3 },
      { inventoryItemId: "inv-cheese", quantity: 1 },
      { inventoryItemId: "inv-sauce", quantity: 0.15 }
    ]
  },
  {
    id: "side-crispy-strips",
    name: "Hot & Crispy Strips (4 pcs)",
    category: "Fries & Sides",
    pricePkr: 540,
    description: "Four hand-breaded golden chicken tenders fried crisp in seasoned maida batter, served with tangy dip.",
    ingredients: ["200g Chicken Fillet", "40g Maida", "Special Sauce"],
    artwork: "crispy-strips",
    recipe: [
      { inventoryItemId: "inv-chicken", quantity: 0.2 },
      { inventoryItemId: "inv-maida", quantity: 0.04 },
      { inventoryItemId: "inv-sauce", quantity: 0.15 }
    ]
  },
  {
    id: "drink-craft-cola",
    name: "Chilled Craft Cola",
    category: "Beverages",
    pricePkr: 190,
    description: "Ice-cold crisp sparkling cola served at 3\xB0C to pair with hot crispy zingers.",
    ingredients: ["330ml Chilled Can"],
    artwork: "craft-cola",
    recipe: [{ inventoryItemId: "inv-drinks", quantity: 1 }]
  },
  {
    id: "drink-mint-cooler",
    name: "Sparkling Mint Cooler",
    category: "Beverages",
    pricePkr: 240,
    description: "Fresh-pressed lime and garden mint fizz poured over crushed ice.",
    ingredients: ["330ml Sparkling Base", "Fresh Mint", "Lime"],
    artwork: "mint-cooler",
    recipe: [{ inventoryItemId: "inv-drinks", quantity: 1 }]
  }
];
const INITIAL_SUPPLIERS = [
  {
    id: "sup-punjab-poultry",
    name: "Punjab Fresh Poultry Co.",
    category: "Meat & Poultry",
    phoneNumber: "+92 300 4112233",
    whatsappNumber: "923004112233",
    contactPerson: "Haji Tariq Mahmood",
    leadTime: "Same-day (2\u20133 hrs)"
  },
  {
    id: "sup-artisan-bakers",
    name: "Lahore Artisan Bakery",
    category: "Bakery",
    phoneNumber: "+92 321 4556677",
    whatsappNumber: "923214556677",
    contactPerson: "Kamran Siddiqui",
    leadTime: "Daily 8:00 AM drop"
  },
  {
    id: "sup-millers-maida",
    name: "Ravi Fine Flour & Dry Mills",
    category: "Dry Goods / Maida",
    phoneNumber: "+92 332 6119988",
    whatsappNumber: "923326119988",
    contactPerson: "Salman Cheema",
    leadTime: "Same-day dispatch"
  },
  {
    id: "sup-dairy-craft",
    name: "Crescent Dairy & Sauces",
    category: "Dairy & Sauces",
    phoneNumber: "+92 333 4889900",
    whatsappNumber: "923334889900",
    contactPerson: "Nadia Qureshi",
    leadTime: "Next-day before 10 AM"
  },
  {
    id: "sup-metro-cold",
    name: "Metro Produce & Beverages",
    category: "Beverages",
    phoneNumber: "+92 301 7778899",
    whatsappNumber: "923017778899",
    contactPerson: "Usman Farooq",
    leadTime: "Same-day cold van"
  }
];
const now = Date.now();
const minsAgo = (m) => new Date(now - m * 60 * 1e3).toISOString();
const INITIAL_INVENTORY = [
  {
    id: "inv-chicken",
    sku: "RM-101",
    name: "Chicken Fillets",
    currentStock: 4.2,
    unit: "kg",
    reorderLevel: 10,
    reorderQuantity: 20,
    supplierId: "sup-punjab-poultry",
    supplierName: "Punjab Fresh Poultry Co.",
    unitCostEstimatePkr: 980,
    lastUpdated: minsAgo(14)
  },
  {
    id: "inv-maida",
    sku: "RM-102",
    name: "Special Flour / Maida",
    currentStock: 18,
    unit: "kg",
    reorderLevel: 20,
    reorderQuantity: 40,
    supplierId: "sup-millers-maida",
    supplierName: "Ravi Fine Flour & Dry Mills",
    unitCostEstimatePkr: 195,
    lastUpdated: minsAgo(28)
  },
  {
    id: "inv-buns",
    sku: "RM-103",
    name: "Brioche Burger Buns",
    currentStock: 86,
    unit: "pcs",
    reorderLevel: 30,
    reorderQuantity: 100,
    supplierId: "sup-artisan-bakers",
    supplierName: "Lahore Artisan Bakery",
    unitCostEstimatePkr: 55,
    lastUpdated: minsAgo(75)
  },
  {
    id: "inv-cheese",
    sku: "RM-104",
    name: "Cheddar Cheese Slices",
    currentStock: 74,
    unit: "pcs",
    reorderLevel: 25,
    reorderQuantity: 80,
    supplierId: "sup-dairy-craft",
    supplierName: "Crescent Dairy & Sauces",
    unitCostEstimatePkr: 65,
    lastUpdated: minsAgo(42)
  },
  {
    id: "inv-fries",
    sku: "RM-105",
    name: "Golden French Fries",
    currentStock: 28.5,
    unit: "kg",
    reorderLevel: 12,
    reorderQuantity: 25,
    supplierId: "sup-metro-cold",
    supplierName: "Metro Produce & Beverages",
    unitCostEstimatePkr: 460,
    lastUpdated: minsAgo(110)
  },
  {
    id: "inv-sauce",
    sku: "RM-106",
    name: "Special BiteFlow Sauce",
    currentStock: 14.5,
    unit: "bottles",
    reorderLevel: 6,
    reorderQuantity: 15,
    supplierId: "sup-dairy-craft",
    supplierName: "Crescent Dairy & Sauces",
    unitCostEstimatePkr: 620,
    lastUpdated: minsAgo(55)
  },
  {
    id: "inv-drinks",
    sku: "RM-107",
    name: "Chilled Beverages",
    currentStock: 92,
    unit: "cans",
    reorderLevel: 30,
    reorderQuantity: 72,
    supplierId: "sup-metro-cold",
    supplierName: "Metro Produce & Beverages",
    unitCostEstimatePkr: 95,
    lastUpdated: minsAgo(90)
  }
];
const INITIAL_ORDERS = [
  {
    id: "ord-2045",
    orderNumber: "ORD-2045",
    customerName: "Ayesha Khan",
    deliveryAddress: "Flat 6B, Main Boulevard, Gulberg II, Lahore",
    whatsappNumber: "+92 300 9182736",
    items: [
      {
        menuItemId: "burger-double-patty",
        name: "Double Patty Crunch Burger",
        pricePkr: 890,
        quantity: 2,
        artwork: "double-smash"
      },
      {
        menuItemId: "drink-craft-cola",
        name: "Chilled Craft Cola",
        pricePkr: 190,
        quantity: 2,
        artwork: "craft-cola"
      }
    ],
    totalPkr: 2160,
    status: "Preparing",
    source: "Website",
    fulfillmentType: "Delivery",
    createdAt: minsAgo(7),
    inventoryDeducted: false
  },
  {
    id: "ord-2044",
    orderNumber: "ORD-2044",
    customerName: "Hamza Tariq",
    deliveryAddress: "House 42, Street 9, DHA Phase 5, Lahore",
    whatsappNumber: "+92 321 5544332",
    items: [
      {
        menuItemId: "deal-crispy-zinger-box",
        name: "Crispy Zinger Box Deal",
        pricePkr: 1090,
        quantity: 3,
        artwork: "zinger-box"
      }
    ],
    totalPkr: 3270,
    status: "Out for Delivery",
    source: "Website",
    fulfillmentType: "Delivery",
    createdAt: minsAgo(19),
    inventoryDeducted: false
  },
  {
    id: "ord-2043",
    orderNumber: "ORD-2043",
    customerName: "Walk-in Table #4",
    deliveryAddress: "Counter Dine-in \xB7 Gulberg III Hall",
    whatsappNumber: "+92 334 2211009",
    items: [
      {
        menuItemId: "burger-classic-zinger",
        name: "Classic Crispy Zinger",
        pricePkr: 690,
        quantity: 2,
        artwork: "crispy-zinger"
      },
      {
        menuItemId: "side-masala-fries",
        name: "Masala Loaded Fries",
        pricePkr: 420,
        quantity: 1,
        artwork: "masala-fries"
      }
    ],
    totalPkr: 1800,
    status: "Pending",
    source: "POS (Dine-in)",
    fulfillmentType: "Pickup",
    createdAt: minsAgo(3),
    inventoryDeducted: false
  },
  {
    id: "ord-2042",
    orderNumber: "ORD-2042",
    customerName: "Zainab Raza",
    deliveryAddress: "Office 304, Arfa Software Park, Lahore",
    whatsappNumber: "+92 333 7788991",
    items: [
      {
        menuItemId: "deal-duo-feast",
        name: "Family Crunch Bucket Deal",
        pricePkr: 2150,
        quantity: 1,
        artwork: "duo-feast"
      }
    ],
    totalPkr: 2150,
    status: "Delivered",
    source: "Website",
    fulfillmentType: "Delivery",
    createdAt: minsAgo(52),
    inventoryDeducted: true
  }
];
const INITIAL_PURCHASES = [
  {
    id: "pur-903",
    grnNumber: "GRN-261104",
    inventoryItemId: "inv-chicken",
    inventoryItemName: "Chicken Fillets",
    quantityReceived: 25,
    unit: "kg",
    totalCostPkr: 24500,
    supplierName: "Punjab Fresh Poultry Co.",
    paymentStatus: "Paid",
    recordedAt: minsAgo(140)
  },
  {
    id: "pur-902",
    grnNumber: "GRN-261103",
    inventoryItemId: "inv-fries",
    inventoryItemName: "Golden French Fries",
    quantityReceived: 25,
    unit: "kg",
    totalCostPkr: 11500,
    supplierName: "Metro Produce & Beverages",
    paymentStatus: "Paid",
    recordedAt: minsAgo(215)
  },
  {
    id: "pur-901",
    grnNumber: "GRN-261102",
    inventoryItemId: "inv-buns",
    inventoryItemName: "Brioche Burger Buns",
    quantityReceived: 160,
    unit: "pcs",
    totalCostPkr: 9e3,
    supplierName: "Lahore Artisan Bakery",
    paymentStatus: "Credit",
    recordedAt: minsAgo(300)
  }
];
function createInitialState() {
  return {
    menu: INITIAL_MENU_ITEMS.map((m) => ({
      ...m,
      ingredients: [...m.ingredients],
      recipe: m.recipe.map((r) => ({ ...r }))
    })),
    orders: INITIAL_ORDERS.map((o) => ({ ...o, items: o.items.map((i) => ({ ...i })) })),
    inventory: INITIAL_INVENTORY.map((item) => ({ ...item })),
    purchases: INITIAL_PURCHASES.map((p) => ({ ...p })),
    wastageLogs: [],
    suppliers: INITIAL_SUPPLIERS.map((s) => ({ ...s })),
    adminUser: {
      name: "Sumaiya (Admin)",
      email: "sumaiyahussain270@gmail.com",
      role: "Owner & Admin"
    }
  };
}
export {
  INITIAL_INVENTORY,
  INITIAL_MENU_ITEMS,
  INITIAL_ORDERS,
  INITIAL_PURCHASES,
  INITIAL_SUPPLIERS,
  RESTAURANT_WHATSAPP_NUMBER,
  createInitialState
};
