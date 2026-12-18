import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { loadBiteFlowState, resetBiteFlowState, saveBiteFlowState } from "./utils/storage";
import { hydrateErpState, loadErpState, resetErpState, saveErpState } from "./utils/erpStorage";
import {
  addInventoryItemRecord,
  addMenuItemRecord,
  addSupplierRecord,
  calculateRequiredIngredients,
  cancelCustomerOrder,
  createCustomerOrder,
  createPosOrder,
  formatStockQuantity,
  generateNextGrnNumber,
  isLowStock,
  logInventoryWastage,
  recordPurchaseAndRestock,
  transitionOrderStatus
} from "./utils/storeLogic";
import {
  calculateMovingWeightedAverageCost,
  calculatePoTotalAmount,
  calculateReorderPoint,
  calculateSupplierInvoiceTotals,
  evaluateThreeWayMatch,
  updatePurchaseOrderRecord
} from "./utils/erpLogic";
import {
  buildSystemAlerts,
  computeShiftClosingSummary,
  deductFefoBatches,
  evaluateAutoPoTriggers,
  generateNextTokenNumber,
  generateUniqueInvoiceNumber,
  getPendingDraftPurchasesSummary,
  isAutomaticProcurementType,
  syncMaterialEntriesBatchToStockMaster,
  syncMaterialEntryToInventoryAndAutoPo
} from "./utils/erpExtensions";
import {
  buildOrderDeductionPopupPayload,
  consumeInventoryBatches,
  createLinkedSalesInvoiceFromOrder,
  getPaymentDestinationForMethod,
  parseAndImportJournalEntriesRows,
  parseAndImportMaterialsCsv,
  parseAndImportRecipesRows,
  parseAndImportSalesOrdersRows,
  parseAndImportSupplierCsv,
  syncAllDeliveredOrdersToSalesInvoices,
  syncDeliveredOrderToSalesInvoice,
  validateNewRecipePayload,
  validateSingleMaterialEntry
} from "./utils/erpAdvancedLogic";
import {
  buildDraftPurchaseOrdersFromMrp,
  convertDraftPoToOfficialPo
} from "./utils/fgMrpEngine";
import { TopModeSwitcher } from "./components/TopModeSwitcher";
import { CustomerWebsite } from "./components/CustomerWebsite";
import { LoginPortal } from "./components/LoginPortal";
import { CartDrawer } from "./components/CartDrawer";
import { AdminDashboard } from "./components/AdminDashboard";
import { HybridModals } from "./components/admin/HybridModals";
import { InventoryDeductionModal } from "./components/admin/InventoryDeductionModal";

const VALID_SCREENS = [
  "dashboard",
  "pos-terminal",
  "orders",
  "sales-ledger",
  "sales-invoices",
  "shift-zreport",
  "web-tracker-admin",
  "web-menu-setup",
  "delivery-zones",
  "loyalty-promos",
  "kds",
  "menu",
  "production",
  "inventory",
  "material-creation",
  "rop-uom",
  "batch-expiry",
  "wastage-log",
  "stock-take",
  "purchase-orders",
  "grn-receiving",
  "suppliers",
  "auto-po-rules",
  "supplier-bills",
  "expenses-petty-cash",
  "pnl-food-cost",
  "ai-sales",
  "ai-marketing",
  "ai-menu-rnd",
  "staff-roles",
  "hardware-tax",
  "alert-center"
];

const VALID_MODALS = [
  "pos-order",
  "receive-stock",
  "restock-supplier",
  "add-item",
  "add-supplier",
  "log-wastage"
];

const OFFLINE_QUEUE_KEY = "biteflow_offline_sync_queue_v1";

function readViewFromPathname() {
  if (typeof window === "undefined") return "customer";
  if (window.location.pathname.startsWith("/admin")) return "admin";
  if (window.location.pathname.startsWith("/login")) return "login";
  return "customer";
}

function App() {
  const [state, setState] = useState(() => loadBiteFlowState());
  const [erp, setErp] = useState(() => loadErpState());
  const [activeView, setActiveView] = useState(() => readViewFromPathname());
  const [adminTab, setAdminTab] = useState("dashboard");
  const [fulfillmentType, setFulfillmentType] = useState("Delivery");
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [lastTrackedOrderId, setLastTrackedOrderId] = useState(null);
  const [activeModal, setActiveModal] = useState(null);
  const [modalPrefill, setModalPrefill] = useState(null);
  const [deductionAlertReport, setDeductionAlertReport] = useState(null);
  const [focusedSupplierId, setFocusedSupplierId] = useState(null);
  const [highlights, setHighlights] = useState({});
  const [toast, setToast] = useState(null);
  const [integrationStatus, setIntegrationStatus] = useState(null);
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== "undefined" && navigator.onLine === false
  );
  const [offlineQueueCount, setOfflineQueueCount] = useState(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? JSON.parse(raw).length : 0;
    } catch {
      return 0;
    }
  });
  const [voiceUi, setVoiceUi] = useState({ status: "idle", audioEnabled: true });
  const audioRef = useRef(null);
  const hydratedRef = useRef(false);
  const saveTimerRef = useRef(null);
  const draftNoticeShownRef = useRef(false);

  // Hydrate persistent server state & honest integration status on mount
  useEffect(() => {
    let active = true;
    fetch("/api/integrations/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setIntegrationStatus(data);
      })
      .catch(() => {});

    fetch("/api/state")
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (!active) return;
        let resolvedErp = erp;
        if (payload && payload.persisted && payload.state && payload.erp) {
          setState(payload.state);
          resolvedErp = hydrateErpState(payload.erp);
          setErp(resolvedErp);
        }
        hydratedRef.current = true;
        if (!draftNoticeShownRef.current) {
          const draftSummary = getPendingDraftPurchasesSummary(resolvedErp);
          if (draftSummary.totalCount > 0) {
            draftNoticeShownRef.current = true;
            const id = Date.now();
            setToast({
              id,
              tone: "alert",
              title: `${draftSummary.totalCount} Pending Draft Purchase${draftSummary.totalCount === 1 ? "" : "s"}`,
              detail: `Items are pending in Draft Purchase (${draftSummary.previewItems.join(", ")}).`,
              actionLabel: "Review Draft POs",
              onAction: () => {
                setAdminTab("purchase-orders");
                setActiveView("admin");
              }
            });
            window.setTimeout(() => {
              setToast((current) => (current?.id === id ? null : current));
            }, 9000);
          }
        }
      })
      .catch(() => {
        hydratedRef.current = true;
      });

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Persist to localStorage & debounced server JSON store
  useEffect(() => {
    saveBiteFlowState(state);
    saveErpState(erp);
    if (!hydratedRef.current) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      fetch("/api/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state, erp })
      }).catch(() => {
        setIsOffline(true);
      });
    }, 350);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [state, erp]);

  useEffect(() => {
    const handlePopState = () => setActiveView(readViewFromPathname());
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Automatically ensure every Delivered Sales Order has a synced invoice on Sales Invoices & Pay
  useEffect(() => {
    const delivered = (state.orders || []).filter((o) => o.status === "Delivered");
    if (delivered.length === 0) return;
    setErp((prev) => {
      const syncRes = syncAllDeliveredOrdersToSalesInvoices(
        state.orders,
        prev.salesInvoices || [],
        prev.systemSettings?.taxRatePct ?? 16
      );
      if (!syncRes.changed) return prev;
      return {
        ...prev,
        salesInvoices: syncRes.nextSalesInvoices
      };
    });
  }, [state.orders]);

  const showToast = (tone, title, detail, actionLabel, onAction) => {
    const id = Date.now();
    setToast({ id, tone, title, detail, actionLabel, onAction });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 6500);
  };

  const handleSyncOfflineQueue = async () => {
    try {
      const res = await fetch("/api/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state, erp })
      });
      if (res.ok) {
        localStorage.removeItem(OFFLINE_QUEUE_KEY);
        setOfflineQueueCount(0);
        setIsOffline(false);
        showToast("emerald", "Offline Queue Synced", "All cached POS transactions synced with server.");
      }
    } catch {
      showToast("alert", "Still Offline", "Cached orders remain safely saved locally.");
    }
  };

  const handleSwitchView = (nextView) => {
    setActiveView(nextView);
    const targetPath = nextView === "admin" ? "/admin" : nextView === "login" ? "/login" : "/";
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLoginSuccess = (profile) => {
    setState((prev) => ({ ...prev, adminUser: profile }));
    setAdminTab("dashboard");
    handleSwitchView("admin");
    showToast(
      "emerald",
      `Welcome back, ${profile.name}!`,
      `Signed in as ${profile.role} · BiteFlow Restaurant ERP ready.`
    );
  };

  const handleSwitchStaffProfile = (profile) => {
    setState((prev) => ({ ...prev, adminUser: profile }));
    showToast("emerald", `Switched to ${profile.name}`, `Active RBAC Role: ${profile.role}`);
  };

  // ---- Cart & Website Storefront Handlers ----
  const handleAddToCart = (menuItem, modifiers = []) => {
    const modKey = modifiers.map((m) => m.id).sort().join(",");
    const cartKey = modKey ? `${menuItem.id}::${modKey}` : menuItem.id;
    const modExtra = modifiers.reduce((s, m) => s + m.pricePkr, 0);
    setCart((prev) => {
      const existing = prev.find((item) => (item.cartKey || item.menuItemId) === cartKey);
      if (existing) {
        return prev.map((item) =>
          (item.cartKey || item.menuItemId) === cartKey
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          cartKey,
          menuItemId: menuItem.id,
          name: menuItem.name,
          pricePkr: menuItem.pricePkr + modExtra,
          quantity: 1,
          artwork: menuItem.artwork,
          modifiers
        }
      ];
    });
  };

  const handleUpdateCartQuantity = (keyOrId, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          (item.cartKey || item.menuItemId) === keyOrId || item.menuItemId === keyOrId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (keyOrId) => {
    setCart((prev) =>
      prev.filter((item) => (item.cartKey || item.menuItemId) !== keyOrId && item.menuItemId !== keyOrId)
    );
  };

  const handlePlaceWebsiteOrder = (form) => {
    const baseOrder = createCustomerOrder(state.orders, cart, form, fulfillmentType);
    const tokenNumber = generateNextTokenNumber(state.orders);
    const pkrPerPt = erp.loyaltySettings?.pkrPerPoint || 50;
    const finalTotalPkr = form.totalPkr ?? baseOrder.totalPkr;
    const earnedPts = Math.floor(finalTotalPkr / pkrPerPt);
    const redeemedPts = form.pointsRedeemed || 0;
    const newOrder = {
      ...baseOrder,
      tokenNumber,
      deliveryZoneName: form.deliveryZoneName,
      pickupSlotLabel: form.pickupSlotLabel,
      deliveryFeePkr: form.deliveryFeePkr ?? baseOrder.deliveryFeePkr,
      discountPkr: form.discountPkr ?? 0,
      promoCode: form.promoCode,
      taxPkr: form.taxPkr ?? 0,
      totalPkr: finalTotalPkr,
      paymentMethod: form.paymentMethod || "Cash on Delivery",
      loyaltyPointsEarned: earnedPts,
      loyaltyPointsRedeemed: redeemedPts
    };

    setState((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders]
    }));

    const today = new Date().toISOString().slice(0, 10);

    setErp((prev) => {
      const existing = prev.customers.find((c) => c.phone === form.whatsappNumber);
      const nextCustomers = existing
        ? prev.customers.map((c) =>
            c.id === existing.id
              ? {
                  ...c,
                  ordersCount: c.ordersCount + 1,
                  totalSpentPkr: c.totalSpentPkr + newOrder.totalPkr,
                  loyaltyPoints: Math.max(0, c.loyaltyPoints - redeemedPts + earnedPts),
                  lastOrderDate: today
                }
              : c
          )
        : [
            {
              id: `crm-${Date.now()}`,
              name: form.customerName,
              phone: form.whatsappNumber,
              ordersCount: 1,
              totalSpentPkr: newOrder.totalPkr,
              loyaltyPoints: earnedPts,
              tier: "Bronze",
              lastOrderDate: today
            },
            ...prev.customers
          ];

      const nextPromos = form.promoCode
        ? (prev.promoCodes || []).map((p) =>
            p.code === form.promoCode ? { ...p, usedCount: (p.usedCount || 0) + 1 } : p
          )
        : prev.promoCodes;

      const isPaidNow = newOrder.paymentMethod === "Online Card";
      const newSalesInvoice = {
        id: `sinv-${Date.now()}`,
        invoiceNumber: `SINV-${Date.now().toString().slice(-5)}`,
        orderNumber: newOrder.orderNumber,
        customerName: newOrder.customerName,
        channel: newOrder.source,
        subtotalPkr: newOrder.subtotalPkr,
        discountPkr: newOrder.discountPkr || 0,
        taxPkr: newOrder.taxPkr || 0,
        totalPkr: newOrder.totalPkr,
        paidPkr: isPaidNow ? newOrder.totalPkr : 0,
        paymentMethod: newOrder.paymentMethod,
        status: isPaidNow ? "Paid" : "Unpaid (COD)",
        issuedAt: newOrder.createdAt
      };

      return {
        ...prev,
        customers: nextCustomers,
        promoCodes: nextPromos,
        salesInvoices: [newSalesInvoice, ...(prev.salesInvoices || [])]
      };
    });

    setLastTrackedOrderId(newOrder.id);
    setCart([]);
    return newOrder;
  };

  const handleCancelCustomerOrder = (orderId, cancelReason, cancelledBy = "Customer") => {
    const res = cancelCustomerOrder(state.orders, orderId, cancelReason, cancelledBy);
    if (res.error || !res.cancelledOrder) {
      showToast("alert", "Unable to Cancel Order", res.error || "Order cannot be cancelled right now.");
      return { ok: false, error: res.error || "Unable to cancel order." };
    }

    const cancelled = res.cancelledOrder;
    setState((prev) => ({
      ...prev,
      orders: res.orders
    }));

    setErp((prev) => {
      const nextSalesInvoices = (prev.salesInvoices || []).map((inv) =>
        inv.orderNumber === cancelled.orderNumber
          ? { ...inv, status: "Cancelled", paidPkr: 0 }
          : inv
      );

      const pkrPerPt = prev.loyaltySettings?.pkrPerPoint || 50;
      const earnedToReverse =
        cancelled.loyaltyPointsEarned ?? Math.floor((cancelled.totalPkr || 0) / pkrPerPt);
      const redeemedToRestore = cancelled.loyaltyPointsRedeemed ?? 0;

      const nextCustomers = (prev.customers || []).map((c) => {
        if (!cancelled.whatsappNumber || c.phone !== cancelled.whatsappNumber) return c;
        return {
          ...c,
          ordersCount: Math.max(0, (c.ordersCount || 1) - 1),
          totalSpentPkr: Math.max(0, (c.totalSpentPkr || 0) - (cancelled.totalPkr || 0)),
          loyaltyPoints: Math.max(0, (c.loyaltyPoints || 0) - earnedToReverse + redeemedToRestore)
        };
      });

      return {
        ...prev,
        salesInvoices: nextSalesInvoices,
        customers: nextCustomers
      };
    });

    showToast(
      "alert",
      `Order #${cancelled.orderNumber} Cancelled`,
      `${cancelledBy} cancelled this order (${cancelled.cancelReason}). Synced to Admin & Kitchen.`
    );
    return { ok: true, order: cancelled };
  };

  // ---- POS Checkout Terminal Handler (Screen 3) ----
  const handleCreatePosCheckoutOrder = (payload) => {
    const orderNum = `ORD-${1043 + state.orders.length}`;
    const newOrder = {
      id: `ord-pos-${Date.now()}`,
      orderNumber: orderNum,
      tokenNumber: payload.tokenNumber,
      customerName: payload.customerName,
      whatsappNumber: payload.whatsappNumber,
      deliveryAddress: payload.source === "POS Dine-In" ? "Dine-In Counter" : "Takeaway Counter",
      fulfillmentType: payload.fulfillmentType,
      source: payload.source,
      items: payload.items,
      subtotalPkr: payload.subtotalPkr,
      deliveryFeePkr: 0,
      discountPkr: payload.discountPkr || 0,
      promoCode: payload.promoCode,
      taxPkr: payload.taxPkr || 0,
      totalPkr: payload.totalPkr,
      paymentMethod: payload.paymentMethod,
      paymentBreakdown: payload.paymentBreakdown,
      status: "Pending",
      inventoryDeducted: true,
      stockDeducted: true,
      createdAt: new Date().toISOString()
    };

    // Automatic BoM ingredient backflushing right on POS checkout (SRS Page 5)
    const nowIso = newOrder.createdAt;
    const required = calculateRequiredIngredients(newOrder.items, state.menu);
    const deductedItems = [];
    const nextInventory = state.inventory.map((item) => {
      const deduction = required[item.id];
      if (!deduction || deduction <= 0) return item;
      const nextStock = Math.max(0, Math.round((item.currentStock - deduction) * 100) / 100);
      deductedItems.push({
        id: item.id,
        name: item.name,
        amount: Math.round(deduction * 100) / 100,
        unit: item.unit,
        newStock: nextStock
      });
      return { ...item, currentStock: nextStock, lastUpdated: nowIso };
    });

    setState((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
      inventory: nextInventory
    }));

    const today = new Date().toISOString().slice(0, 10);
    setErp((prev) => {
      const salesInv = {
        id: `sinv-${Date.now()}`,
        invoiceNumber: `SINV-${Date.now().toString().slice(-5)}`,
        orderNumber: newOrder.orderNumber,
        customerName: newOrder.customerName,
        channel: newOrder.source,
        subtotalPkr: newOrder.subtotalPkr,
        discountPkr: newOrder.discountPkr,
        taxPkr: newOrder.taxPkr,
        totalPkr: newOrder.totalPkr,
        paidPkr: newOrder.totalPkr,
        paymentMethod: newOrder.paymentMethod,
        status: "Paid",
        issuedAt: newOrder.createdAt
      };
      const saleJe = {
        id: `je-sale-${Date.now()}`,
        entryNumber: `JE-${Date.now().toString().slice(-6)}`,
        date: today,
        reference: newOrder.orderNumber,
        description: `${newOrder.source} Sale (${newOrder.tokenNumber}) — ${newOrder.paymentMethod}`,
        debitAccount:
          newOrder.paymentMethod === "Card" ? "1020 · Meezan Bank Main" : "1010 · Cash Drawer",
        creditAccount: "4000 · Food & Beverage Sales",
        amountPkr: newOrder.totalPkr
      };
      let nextBatches = prev.batches || [];
      const nextPlanningMeta = { ...(prev.planningMeta || {}) };
      let cogsPkr = 0;
      for (const d of deductedItems) {
        nextBatches = deductFefoBatches(nextBatches, d.id, d.amount);
        const meta = nextPlanningMeta[d.id];
        const invRow = state.inventory.find((x) => x.id === d.id);
        const unitCost = meta?.avgUnitCostPkr ?? invRow?.unitCostEstimatePkr ?? 0;
        cogsPkr += d.amount * unitCost;
        if (meta?.locationBreakdown) {
          const bd = { ...meta.locationBreakdown };
          let rem = d.amount;
          for (const loc of ["Kitchen Line", "Cold Storage", "Dry Store"]) {
            if (rem <= 0) break;
            const avail = Number(bd[loc]) || 0;
            const take = Math.min(avail, rem);
            bd[loc] = Math.max(0, Number((avail - take).toFixed(2)));
            rem = Number((rem - take).toFixed(3));
          }
          nextPlanningMeta[d.id] = { ...meta, locationBreakdown: bd };
        }
      }
      cogsPkr = Math.round(cogsPkr);
      const nextJes = [saleJe, ...(prev.journalEntries || [])];
      if (cogsPkr > 0) {
        nextJes.unshift({
          id: `je-cogs-${Date.now()}`,
          entryNumber: `JE-${(Date.now() + 7).toString().slice(-6)}`,
          date: today,
          reference: newOrder.orderNumber,
          description: `POS Checkout BoM Backflush COGS — ${newOrder.orderNumber}`,
          debitAccount: "5100 · Cost of Goods Sold (Food Cost)",
          creditAccount: "1200 · Kitchen Inventory",
          amountPkr: cogsPkr
        });
      }
      const nextPromos = payload.promoCode
        ? (prev.promoCodes || []).map((p) =>
            p.code === payload.promoCode ? { ...p, usedCount: (p.usedCount || 0) + 1 } : p
          )
        : prev.promoCodes;

      const autoRes = runAutoPoTriggerCheck(nextInventory, {
        ...prev,
        planningMeta: nextPlanningMeta
      });
      const autoLogs =
        autoRes.created.length > 0
          ? [
              ...autoRes.created.map((p) => ({
                id: `log-${Date.now()}-${p.id}`,
                poNumber: p.poNumber,
                summary: `Auto-PO on POS Backflush → ${p.materialName} (${p.orderedQuantity} ${p.unit}) [${p.status}]`,
                timestamp: nowIso
              })),
              ...(prev.autoPoConfig?.executionLog || [])
            ].slice(0, 25)
          : prev.autoPoConfig?.executionLog || [];

      return {
        ...prev,
        promoCodes: nextPromos,
        batches: nextBatches,
        planningMeta: nextPlanningMeta,
        purchaseOrders: autoRes.nextPos,
        supplierNotifications: autoRes.nextSupplierNotifications,
        autoPoConfig: {
          ...(prev.autoPoConfig || {}),
          lastRunAt: autoRes.created.length ? nowIso : prev.autoPoConfig?.lastRunAt,
          executionLog: autoLogs
        },
        salesInvoices: [salesInv, ...(prev.salesInvoices || [])],
        journalEntries: nextJes
      };
    });

    if (isOffline) {
      try {
        const existingQ = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || "[]");
        existingQ.push(newOrder.orderNumber);
        localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(existingQ));
        setOfflineQueueCount(existingQ.length);
      } catch {
        // ignore storage quota errors
      }
    }

    showToast(
      "emerald",
      `POS Token ${newOrder.tokenNumber} Sent to KDS`,
      `Order #${newOrder.orderNumber} (${newOrder.paymentMethod}) queued & BoM stock backflushed.`
    );
    return newOrder;
  };

  // Legacy quick POS modal handler
  const handleCreatePosOrder = (input) => {
    const posOrder = createPosOrder(state.orders, input);
    const withToken = { ...posOrder, tokenNumber: generateNextTokenNumber(state.orders) };
    setState((prev) => ({ ...prev, orders: [withToken, ...prev.orders] }));
    showToast(
      "emerald",
      `POS Order #${withToken.orderNumber} Sent`,
      `Token ${withToken.tokenNumber} logged for ${withToken.customerName}. Bump on KDS to deduct stock.`
    );
  };

  // ---- CRITICAL END-TO-END AUTOMATION: Order Completion → Recipe + Modifier Deduction → FEFO Batches → Multi-Location Stock → Auto-ROP / Auto-PO → Automated GL ----
  const runAutoPoTriggerCheck = (nextInventory, currentErp) => {
    const cfg = currentErp.autoPoConfig || { enabled: true, mode: "draft_approval", dispatchWhatsApp: true };
    if (cfg.enabled === false) {
      return {
        nextPos: currentErp.purchaseOrders || [],
        created: [],
        dispatchNotifications: [],
        nextSupplierNotifications: currentErp.supplierNotifications || []
      };
    }
    const { createdPos = [], dispatchNotifications = [] } = evaluateAutoPoTriggers({
      inventory: nextInventory,
      planningMeta: currentErp.planningMeta || {},
      purchaseOrders: currentErp.purchaseOrders || [],
      suppliers: state.suppliers,
      supplierMappings: currentErp.supplierMappings || [],
      autoPoConfig: cfg
    });
    if (createdPos.length === 0) {
      return {
        nextPos: currentErp.purchaseOrders || [],
        created: [],
        dispatchNotifications: [],
        nextSupplierNotifications: currentErp.supplierNotifications || []
      };
    }
    return {
      nextPos: [...createdPos, ...(currentErp.purchaseOrders || [])],
      created: createdPos,
      dispatchNotifications,
      nextSupplierNotifications: [...dispatchNotifications, ...(currentErp.supplierNotifications || [])]
    };
  };

  const handleChangeOrderStatus = (orderId, nextStatus) => {
    const targetOrder = state.orders.find((o) => o.id === orderId);
    const result = transitionOrderStatus(
      state.orders,
      state.inventory,
      state.menu,
      orderId,
      nextStatus
    );

    // Also deduct modifier-linked inventory items if newly deducted
    let finalInventory = result.inventory;
    const modifierDeductions = [];
    if (result.deductedItems.length > 0 && targetOrder) {
      for (const item of targetOrder.items) {
        for (const mod of item.modifiers || []) {
          if (mod.inventoryItemId && mod.deductQty > 0) {
            const totalModQty = Number((mod.deductQty * item.quantity).toFixed(3));
            finalInventory = finalInventory.map((inv) =>
              inv.id === mod.inventoryItemId
                ? {
                    ...inv,
                    currentStock: Number(Math.max(0, inv.currentStock - totalModQty).toFixed(2)),
                    lastUpdated: new Date().toISOString()
                  }
                : inv
            );
            modifierDeductions.push({ id: mod.inventoryItemId, amount: totalModQty });
          }
        }
      }
    }

    setState((prev) => ({
      ...prev,
      orders: result.orders,
      inventory: finalInventory
    }));

    if (nextStatus === "Cancelled" && targetOrder) {
      setErp((prev) => ({
        ...prev,
        salesInvoices: (prev.salesInvoices || []).map((inv) =>
          inv.orderNumber === targetOrder.orderNumber
            ? { ...inv, status: "Cancelled", paidPkr: 0 }
            : inv
        )
      }));
      showToast(
        "alert",
        `Order #${targetOrder.orderNumber} Cancelled`,
        "Order removed from Kitchen Display & excluded from revenue."
      );
      return;
    }

    if (result.deductedItems.length > 0) {
      const now = Date.now();
      const nextHighlights = {};
      for (const d of result.deductedItems) {
        nextHighlights[d.id] = { itemId: d.id, direction: "down", timestamp: now };
      }
      setHighlights((prev) => ({ ...prev, ...nextHighlights }));

      // Update FEFO batches, Multi-Location Stock, COGS GL Entry, and Auto-PO check!
      const allDeductions = [
        ...result.deductedItems.map((d) => ({ id: d.id, amount: d.amount })),
        ...modifierDeductions
      ];

      let autoCreatedPos = [];
      setErp((prev) => {
        let nextBatches = prev.batches || [];
        const nextPlanningMeta = { ...(prev.planningMeta || {}) };
        let totalCogsPkr = 0;

        for (const ded of allDeductions) {
          nextBatches = deductFefoBatches(nextBatches, ded.id, ded.amount);
          const invRef = state.inventory.find((i) => i.id === ded.id);
          const rate = nextPlanningMeta[ded.id]?.avgUnitCostPkr ?? invRef?.unitCostEstimatePkr ?? 0;
          totalCogsPkr += Math.round(ded.amount * rate);

          if (nextPlanningMeta[ded.id]?.locationBreakdown) {
            const bd = { ...nextPlanningMeta[ded.id].locationBreakdown };
            let rem = ded.amount;
            for (const loc of ["Kitchen Line", "Cold Storage", "Dry Store"]) {
              if (rem <= 0) break;
              const avail = bd[loc] || 0;
              const take = Math.min(avail, rem);
              bd[loc] = Number((avail - take).toFixed(2));
              rem = Number((rem - take).toFixed(2));
            }
            nextPlanningMeta[ded.id] = { ...nextPlanningMeta[ded.id], locationBreakdown: bd };
          }
        }

        const autoRes = runAutoPoTriggerCheck(finalInventory, prev);
        autoCreatedPos = autoRes.created;
        const today = new Date().toISOString().slice(0, 10);

        const nextLog = autoCreatedPos.length
          ? [
              ...autoCreatedPos.map((p) => ({
                id: `log-${Date.now()}-${p.id}`,
                poNumber: p.poNumber,
                summary: `${p.materialName} (${p.orderedQuantity} ${p.unit}) → ${p.status}`,
                timestamp: new Date().toISOString()
              })),
              ...(prev.autoPoConfig?.executionLog || [])
            ].slice(0, 25)
          : prev.autoPoConfig?.executionLog || [];

        const nextJournal =
          totalCogsPkr > 0
            ? [
                {
                  id: `je-cogs-${Date.now()}`,
                  entryNumber: `JE-${Date.now().toString().slice(-6)}`,
                  date: today,
                  reference: targetOrder?.orderNumber || "KDS-BUMP",
                  description: `Auto Recipe COGS Deduction — #${targetOrder?.orderNumber || ""}`,
                  debitAccount: "5100 · Cost of Goods Sold (COGS)",
                  creditAccount: "1200 · Kitchen Inventory",
                  amountPkr: totalCogsPkr
                },
                ...(prev.journalEntries || [])
              ]
            : prev.journalEntries;

        const syncedInvRes =
          nextStatus === "Delivered" && targetOrder
            ? syncDeliveredOrderToSalesInvoice(
                { ...targetOrder, status: "Delivered" },
                prev.salesInvoices || [],
                prev.systemSettings?.taxRatePct ?? 16
              )
            : { created: false, invoice: null, nextSalesInvoices: prev.salesInvoices || [] };

        return {
          ...prev,
          batches: nextBatches,
          planningMeta: nextPlanningMeta,
          purchaseOrders: autoRes.nextPos,
          supplierNotifications: autoRes.nextSupplierNotifications,
          journalEntries: nextJournal,
          salesInvoices: syncedInvRes.nextSalesInvoices,
          autoPoConfig: {
            ...(prev.autoPoConfig || {}),
            lastRunAt: autoCreatedPos.length ? new Date().toISOString() : prev.autoPoConfig?.lastRunAt,
            executionLog: nextLog
          }
        };
      });

      // Open prominent post-delivery Inventory Deduction & Supplier Backup Alert Popup
      if (targetOrder) {
        const popupPayload = buildOrderDeductionPopupPayload({
          order: targetOrder,
          deductedItems: result.deductedItems,
          modifierDeductions,
          inventory: finalInventory,
          suppliers: state.suppliers,
          menu: state.menu,
          supplierMappings: erp.supplierMappings || []
        });
        if (popupPayload && popupPayload.materials.length > 0) {
          setDeductionAlertReport(popupPayload);
        }
      }

      const newlyLow = result.deductedItems.filter((d) => d.becameLowStock || d.becameOutOfStock);
      const lowItem = newlyLow[0];
      if (autoCreatedPos.length > 0) {
        showToast(
          "alert",
          `Auto-PO Triggered (${autoCreatedPos.length} Direct PO)`,
          `Stock deducted & ${autoCreatedPos[0].poNumber} created for ${autoCreatedPos[0].materialName}.`,
          "View Purchase Orders",
          () => setAdminTab("purchase-orders")
        );
      } else if (lowItem) {
        showToast(
          "alert",
          `Low Stock: ${lowItem.name} (${formatStockQuantity(lowItem.newStock, lowItem.unit)})`,
          "FEFO batches & COGS GL updated. Tap to reorder now.",
          "Open Auto-Restock",
          () => handleOpenModal("restock-supplier", lowItem.id)
        );
      } else {
        const summary = result.deductedItems.map((d) => `-${d.amount} ${d.unit} ${d.name}`).join(", ");
        showToast("emerald", "Bumped & Stock Auto-Deducted (FEFO)", summary);
      }
    }
  };

  const handleInspectOrderDeduction = (order) => {
    if (!order) return;
    const popupPayload = buildOrderDeductionPopupPayload({
      order,
      inventory: state.inventory,
      suppliers: state.suppliers,
      menu: state.menu,
      supplierMappings: erp.supplierMappings || []
    });
    if (popupPayload) {
      setDeductionAlertReport(popupPayload);
    }
  };

  const handleNavigateToSupplierFromDeduction = (supplierId) => {
    setDeductionAlertReport(null);
    setFocusedSupplierId(supplierId || null);
    setAdminTab("suppliers");
  };

  // ---- Purchasing, GRN & Auto-PO Handlers ----
  const handleRecordPurchase = (input) => {
    const existingItem = state.inventory.find((i) => i.id === input.inventoryItemId);
    const result = recordPurchaseAndRestock(state.purchases, state.inventory, input);
    if (!result.purchaseRecord) return;
    setState((prev) => ({
      ...prev,
      purchases: result.purchases,
      inventory: result.inventory
    }));
    if (existingItem) {
      const incomingUnitCost = input.totalCostPkr / Math.max(1, input.quantityReceived);
      const putawayLoc = input.storageLocation || erp.planningMeta[existingItem.id]?.storageLocation || "Dry Store";
      setErp((prev) => {
        const meta = prev.planningMeta[existingItem.id];
        const nextMwac = calculateMovingWeightedAverageCost(
          existingItem.currentStock,
          meta?.avgUnitCostPkr ?? existingItem.unitCostEstimatePkr,
          input.quantityReceived,
          incomingUnitCost
        );
        const prevBd = meta?.locationBreakdown || {
          "Dry Store": existingItem.currentStock,
          "Cold Storage": 0,
          "Kitchen Line": 0
        };
        const nextBd = {
          ...prevBd,
          [putawayLoc]: Number(((prevBd[putawayLoc] || 0) + input.quantityReceived).toFixed(2))
        };
        const today = new Date().toISOString().slice(0, 10);
        return {
          ...prev,
          planningMeta: {
            ...prev.planningMeta,
            [existingItem.id]: {
              ...(meta ?? {
                inventoryItemId: existingItem.id,
                avgDailyConsumption: 5,
                planningLeadTimeDays: 2,
                safetyStock: Math.round(existingItem.reorderLevel * 0.4),
                reservedStock: 0,
                blockedStock: 0,
                moq: existingItem.reorderQuantity,
                storageLocation: putawayLoc,
                avgUnitCostPkr: existingItem.unitCostEstimatePkr,
                onTimeDeliveryPct: 95
              }),
              avgUnitCostPkr: nextMwac,
              locationBreakdown: nextBd
            }
          },
          batches: [
            {
              id: `bat-${Date.now()}`,
              batchNumber: `BCH-${existingItem.sku.replace("RM-", "")}-${Date.now().toString().slice(-3)}`,
              inventoryItemId: existingItem.id,
              materialName: existingItem.name,
              supplierName: input.supplierName,
              grnNumber: result.purchaseRecord.grnNumber,
              quantity: input.quantityReceived,
              remainingQuantity: input.quantityReceived,
              unit: existingItem.unit,
              storageLocation: putawayLoc,
              receivedDate: today,
              expiryDate: input.expiryDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
              qualityStatus: "Active"
            },
            ...(prev.batches || [])
          ],
          journalEntries: [
            {
              id: `je-${Date.now()}`,
              entryNumber: `JE-${Date.now().toString().slice(-6)}`,
              date: today,
              reference: result.purchaseRecord.grnNumber,
              description: `Stock Receipt (GRN) — ${existingItem.name} (${input.supplierName})`,
              debitAccount: "1200 · Kitchen Inventory",
              creditAccount:
                input.paymentStatus === "Paid" ? "1010 · Cash Drawer" : "2100 · Accounts Payable",
              amountPkr: input.totalCostPkr
            },
            ...(prev.journalEntries || [])
          ]
        };
      });
    }
    setHighlights((prev) => ({
      ...prev,
      [result.purchaseRecord.inventoryItemId]: {
        itemId: result.purchaseRecord.inventoryItemId,
        direction: "up",
        timestamp: Date.now()
      }
    }));
    showToast(
      "emerald",
      `${result.purchaseRecord.grnNumber} Posted`,
      `+${result.purchaseRecord.quantityReceived} ${result.purchaseRecord.unit} ${result.purchaseRecord.inventoryItemName} added to stock & GL.`
    );
  };

  const handleCreateDirectPo = (input) => {
    const sup = state.suppliers.find((s) => s.id === input.supplierId) || state.suppliers[0];
    if (!sup) return null;

    const rawLines = Array.isArray(input.items) && input.items.length > 0
      ? input.items
      : [
          {
            inventoryItemId: input.inventoryItemId,
            orderedQuantity: input.orderedQuantity,
            unit: input.unit,
            unitPricePkr: input.unitPricePkr,
            netPricePkr: input.netPricePkr ?? Math.round((input.orderedQuantity || 1) * (input.unitPricePkr || 1)),
            deliveryDate: input.expectedDeliveryDate
          }
        ];

    const normalizedItems = rawLines
      .map((line) => {
        const inv = state.inventory.find((i) => i.id === line.inventoryItemId);
        const qty = Math.max(1, Number(line.orderedQuantity) || 1);
        const netPrice = Math.max(
          1,
          Math.round(Number(line.netPricePkr ?? qty * (Number(line.unitPricePkr) || inv?.unitCostEstimatePkr || 100)))
        );
        return {
          inventoryItemId: inv?.id || line.inventoryItemId,
          materialName: line.materialName || inv?.name || "Raw Material",
          orderedQuantity: qty,
          receivedQuantity: 0,
          unit: line.unit || inv?.unit || "kg",
          unitPricePkr: Math.max(1, Math.round(netPrice / qty)),
          netPricePkr: netPrice,
          deliveryDate: line.deliveryDate || input.expectedDeliveryDate || new Date().toISOString().slice(0, 10)
        };
      })
      .filter((l) => l.materialName);

    if (normalizedItems.length === 0) return null;

    const primary = normalizedItems[0];
    const totalAmountPkr = calculatePoTotalAmount(normalizedItems);
    const poId = `po-${Date.now()}`;
    const newPo = {
      id: poId,
      poNumber: `PO-${Date.now().toString().slice(-6)}`,
      supplierId: sup.id,
      supplierName: sup.name,
      inventoryItemId: primary.inventoryItemId,
      materialName:
        normalizedItems.length > 1
          ? `${primary.materialName} (+${normalizedItems.length - 1} more)`
          : primary.materialName,
      orderedQuantity: primary.orderedQuantity,
      receivedQuantity: 0,
      unit: primary.unit,
      unitPricePkr: primary.unitPricePkr,
      totalPkr: totalAmountPkr,
      dispatchDate: new Date().toISOString().slice(0, 10),
      expectedDeliveryDate: primary.deliveryDate,
      paymentTerms: sup.paymentTerms || "Net 7 Days",
      status: "Sent",
      source: "Direct PO",
      createdBy: state.adminUser?.name || "Owner",
      items: normalizedItems
    };
    setErp((prev) => ({ ...prev, purchaseOrders: [newPo, ...(prev.purchaseOrders || [])] }));
    showToast(
      "emerald",
      `${newPo.poNumber} Saved`,
      `Purchase Order for ${sup.name} (${normalizedItems.length} item${normalizedItems.length > 1 ? "s" : ""}) · Total PKR ${totalAmountPkr.toLocaleString()}.`
    );
    return poId;
  };

  const handleApproveDraftPo = (poId) => {
    setErp((prev) => ({
      ...prev,
      purchaseOrders: (prev.purchaseOrders || []).map((p) =>
        p.id === poId ? { ...p, status: "Sent", dispatchDate: new Date().toISOString().slice(0, 10) } : p
      )
    }));
    showToast("emerald", "Draft PO Approved & Dispatched", "Purchase Order status updated to Sent.");
  };

  const handleUpdatePo = (poId, updates) => {
    setErp((prev) => ({
      ...prev,
      purchaseOrders: prev.purchaseOrders.map((po) =>
        po.id === poId ? updatePurchaseOrderRecord(po, updates) : po
      )
    }));
  };

  const handleDeletePo = (poId) => {
    const target = erp.purchaseOrders.find((p) => p.id === poId);
    setErp((prev) => ({
      ...prev,
      purchaseOrders: prev.purchaseOrders.filter((p) => p.id !== poId)
    }));
    if (target) showToast("alert", `${target.poNumber} Deleted`, `Removed PO for ${target.materialName}.`);
  };

  const handleReceivePoGrn = (poId, _receiveQty, acceptedQty, unitCostPkr, extras = {}) => {
    const po = erp.purchaseOrders.find((p) => p.id === poId);
    if (!po || acceptedQty <= 0) return;
    handleSaveGrnDocument({
      grnType: "Purchase Order entry",
      poId: po.id,
      poNumber: po.poNumber,
      supplierName: po.supplierName,
      paymentStatus: "Credit",
      storageLocation: extras.storageLocation || "Cold Storage",
      expiryDate: extras.expiryDate,
      lines: [
        {
          inventoryItemId: po.inventoryItemId,
          materialName: po.materialName,
          quantityReceived: acceptedQty,
          rejectedQuantity: Math.max(0, (_receiveQty || acceptedQty) - acceptedQty),
          unit: po.unit,
          batchNumber: `BCH-${po.poNumber.replace(/[^A-Z0-9]/gi, "")}`,
          unitPricePkr: unitCostPkr
        }
      ]
    });
  };

  // Multi-line PO Entry & Manual GR Entry Document Saver (SRS Page 13)
  const handleSaveGrnDocument = ({
    grnType = "Purchase Order entry",
    poId = null,
    poNumber = "MANUAL",
    supplierName = "Direct Market Vendor",
    paymentStatus = "Credit",
    storageLocation = "Cold Storage",
    expiryDate,
    lines = []
  }) => {
    const validLines = lines.filter((l) => l.inventoryItemId && Number(l.quantityReceived) > 0);
    if (validLines.length === 0) return null;

    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);
    const grnNumber = generateNextGrnNumber(state.purchases);
    const defaultExpiry = expiryDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

    let updatedInventory = [...state.inventory];
    const newPurchaseRecords = [];
    const newBatches = [];
    let grandTotalCostPkr = 0;
    const highlightMap = {};

    const nextPlanningMeta = { ...(erp.planningMeta || {}) };

    validLines.forEach((line, idx) => {
      const qty = Number(line.quantityReceived) || 0;
      const unitRate = Number(line.unitPricePkr) || 0;
      const lineCost = Math.round(qty * unitRate);
      grandTotalCostPkr += lineCost;

      const invIndex = updatedInventory.findIndex((i) => i.id === line.inventoryItemId);
      const existingItem = invIndex >= 0 ? updatedInventory[invIndex] : null;
      const batchNo = (line.batchNumber || `BCH-${grnNumber.slice(-4)}-${idx + 1}`).trim();

      if (existingItem) {
        const nextStock = Number((existingItem.currentStock + qty).toFixed(2));
        updatedInventory[invIndex] = {
          ...existingItem,
          currentStock: nextStock,
          supplierName: supplierName || existingItem.supplierName,
          lastUpdated: nowIso
        };
        highlightMap[existingItem.id] = {
          itemId: existingItem.id,
          direction: "up",
          timestamp: Date.now()
        };

        const meta = nextPlanningMeta[existingItem.id];
        const nextMwac = calculateMovingWeightedAverageCost(
          existingItem.currentStock,
          meta?.avgUnitCostPkr ?? existingItem.unitCostEstimatePkr,
          qty,
          unitRate || existingItem.unitCostEstimatePkr
        );
        const prevBd = meta?.locationBreakdown || {
          "Dry Store": existingItem.currentStock,
          "Cold Storage": 0,
          "Kitchen Line": 0
        };
        const nextBd = {
          ...prevBd,
          [storageLocation]: Number(((prevBd[storageLocation] || 0) + qty).toFixed(2))
        };
        nextPlanningMeta[existingItem.id] = {
          ...(meta || {
            inventoryItemId: existingItem.id,
            avgDailyConsumption: 5,
            planningLeadTimeDays: existingItem.leadDays || 2,
            safetyBufferValue: 1.25,
            safetyStock: Math.round(existingItem.reorderLevel * 0.4),
            reservedStock: 0,
            blockedStock: 0,
            moq: existingItem.reorderQuantity,
            storageLocation,
            avgUnitCostPkr: existingItem.unitCostEstimatePkr
          }),
          avgUnitCostPkr: nextMwac,
          locationBreakdown: nextBd
        };
      }

      newPurchaseRecords.push({
        id: `pur-${Date.now()}-${idx}`,
        grnNumber,
        grnType,
        poNumber,
        inventoryItemId: line.inventoryItemId,
        inventoryItemName: existingItem?.name || line.materialName,
        quantityReceived: qty,
        rejectedQuantity: Number(line.rejectedQuantity) || 0,
        unit: line.unit || existingItem?.unit || "kg",
        batchNumber: batchNo,
        totalCostPkr: lineCost,
        supplierName,
        paymentStatus,
        recordedAt: nowIso
      });

      newBatches.push({
        id: `bat-${Date.now()}-${idx}`,
        batchNumber: batchNo,
        inventoryItemId: line.inventoryItemId,
        materialName: existingItem?.name || line.materialName,
        supplierName,
        grnNumber,
        quantity: qty,
        remainingQuantity: qty,
        unit: line.unit || existingItem?.unit || "kg",
        storageLocation,
        receivedDate: today,
        expiryDate: defaultExpiry,
        qualityStatus: "Active"
      });
    });

    setState((prev) => ({
      ...prev,
      inventory: updatedInventory,
      purchases: [...newPurchaseRecords, ...prev.purchases]
    }));

    setErp((prev) => {
      const nextPurchaseOrders = poId
        ? (prev.purchaseOrders || []).map((po) => {
            if (po.id !== poId) return po;
            const totalAdded = validLines.reduce((s, l) => s + (Number(l.quantityReceived) || 0), 0);
            const updatedItems = Array.isArray(po.items)
              ? po.items.map((itemLine) => {
                  const recMatch = validLines.find((vl) => vl.inventoryItemId === itemLine.inventoryItemId);
                  if (!recMatch) return itemLine;
                  return {
                    ...itemLine,
                    receivedQuantity: Number(((itemLine.receivedQuantity || 0) + Number(recMatch.quantityReceived)).toFixed(2))
                  };
                })
              : undefined;
            const nextRec = Number(((po.receivedQuantity || 0) + totalAdded).toFixed(2));
            const allLinesDone = updatedItems
              ? updatedItems.every((l) => (l.receivedQuantity || 0) >= (l.orderedQuantity || 0))
              : nextRec >= po.orderedQuantity;
            return {
              ...po,
              receivedQuantity: nextRec,
              items: updatedItems || po.items,
              status: allLinesDone ? "Fully Received" : "Partially Received"
            };
          })
        : prev.purchaseOrders;

      const grnJe = {
        id: `je-grn-${Date.now()}`,
        entryNumber: `JE-${Date.now().toString().slice(-6)}`,
        date: today,
        reference: grnNumber,
        description: `${grnType} (${grnNumber}) — ${validLines.length} material line(s) from ${supplierName}`,
        debitAccount: "1200 · Kitchen Inventory",
        creditAccount: paymentStatus === "Paid" ? "1010 · Cash Drawer" : "2100 · Accounts Payable",
        amountPkr: grandTotalCostPkr
      };

      return {
        ...prev,
        planningMeta: nextPlanningMeta,
        batches: [...newBatches, ...(prev.batches || [])],
        purchaseOrders: nextPurchaseOrders,
        journalEntries: [grnJe, ...(prev.journalEntries || [])]
      };
    });

    setHighlights((prev) => ({ ...prev, ...highlightMap }));
    showToast(
      "emerald",
      `GRN Document ${grnNumber} Saved`,
      `${grnType} posted ${validLines.length} item(s) to ${storageLocation} (${supplierName}).`
    );
    return {
      grnNumber,
      grnType,
      lineCount: validLines.length,
      totalCostPkr: grandTotalCostPkr,
      storageLocation
    };
  };

  const handleGenerateMrpConsolidatedPos = (shortageRows, expectedDate) => {
    const today = new Date().toISOString().slice(0, 10);
    const created = shortageRows.map((row, idx) => {
      const inv = state.inventory.find((i) => i.id === row.inventoryItemId);
      const unitPrice = erp.planningMeta?.[row.inventoryItemId]?.avgUnitCostPkr ?? inv?.unitCostEstimatePkr ?? 100;
      return {
        id: `po-mrp-${Date.now()}-${idx}`,
        poNumber: `PO-M${(Date.now() + idx).toString().slice(-5)}`,
        supplierId: inv?.supplierId || state.suppliers[0]?.id || "sup-poultry",
        supplierName: row.preferredSupplierName,
        inventoryItemId: row.inventoryItemId,
        materialName: row.materialName,
        orderedQuantity: row.suggestedOrderQty,
        receivedQuantity: 0,
        unit: row.unit,
        unitPricePkr: unitPrice,
        totalPkr: Math.round(row.suggestedOrderQty * unitPrice),
        dispatchDate: today,
        expectedDeliveryDate: expectedDate || today,
        paymentTerms: "Net 7 Days",
        status: erp.autoPoConfig?.mode === "full-auto" ? "Sent" : "Draft",
        source: "Date-Range MRP",
        createdBy: "MRP Engine"
      };
    });
    if (created.length === 0) return;
    setErp((prev) => ({ ...prev, purchaseOrders: [...created, ...(prev.purchaseOrders || [])] }));
    setAdminTab("purchase-orders");
    showToast(
      "emerald",
      `${created.length} Consolidated Direct POs Created`,
      "Switched to Purchase Orders Ledger for dispatch & receiving."
    );
  };

  // ---- Production-Driven FG-Based MRP Handlers ----
  const handleUpdateFgInventory = (menuItemId, nextStock) => {
    setErp((prev) => ({
      ...prev,
      fgInventory: {
        ...(prev.fgInventory || {}),
        [menuItemId]: {
          menuItemId,
          onHand: Math.max(0, Number(nextStock.onHand) || 0),
          reserved: Math.max(0, Number(nextStock.reserved) || 0),
          blocked: Math.max(0, Number(nextStock.blocked) || 0)
        }
      }
    }));
  };

  const handleAddFgProductionPlan = (input) => {
    const planNum = `FGP-${Date.now().toString().slice(-6)}`;
    const nextPlan = {
      id: `fgp-${Date.now()}`,
      planNumber: planNum,
      menuItemId: input.menuItemId,
      dishName: input.dishName,
      category: input.category || "Signature Burgers",
      variant: input.variant || "Standard",
      kitchenPlant: input.kitchenPlant,
      sourceType: input.sourceType || "Manual Plan",
      plannedQuantity: Math.max(1, Number(input.plannedQuantity) || 1),
      requirementDate: input.requirementDate,
      bomVersion: input.bomVersion || "v1.0",
      status: "Active",
      coversOrderIds: []
    };
    setErp((prev) => ({
      ...prev,
      fgProductionPlans: [nextPlan, ...(prev.fgProductionPlans || [])]
    }));
    showToast(
      "emerald",
      `${planNum} Added to FG Demand`,
      `${nextPlan.plannedQuantity} × ${nextPlan.dishName} (${nextPlan.variant}) scheduled for ${nextPlan.requirementDate}.`
    );
  };

  const handleToggleFgPlanStatus = (planId) => {
    let toggledPlan = null;
    setErp((prev) => ({
      ...prev,
      fgProductionPlans: (prev.fgProductionPlans || []).map((p) => {
        if (p.id !== planId) return p;
        const nextStatus = p.status === "Cancelled" ? "Active" : "Cancelled";
        toggledPlan = { ...p, status: nextStatus };
        return toggledPlan;
      })
    }));
    if (toggledPlan) {
      showToast(
        toggledPlan.status === "Cancelled" ? "alert" : "emerald",
        `${toggledPlan.planNumber} ${toggledPlan.status}`,
        toggledPlan.status === "Cancelled"
          ? "Production plan cancelled — MRP material requirements recalculated."
          : "Production plan restored to active MRP demand."
      );
    }
  };

  const handleGenerateFgMrpDraftPos = (mrpResult) => {
    const built = buildDraftPurchaseOrdersFromMrp({
      mrpResult,
      existingDraftPos: erp.mrpDraftPos || [],
      createdBy: state.adminUser?.name || "MRP Engine"
    });
    if (built.createdDraftPos.length === 0) {
      showToast(
        "alert",
        "No New Draft POs Needed",
        built.exceptions.length > 0
          ? `${built.exceptions.length} material(s) have procurement exceptions requiring manual supplier review.`
          : "All eligible material shortages are already covered by existing Draft POs, Open POs, or PRs (duplicate prevention active)."
      );
      return;
    }
    setErp((prev) => ({
      ...prev,
      mrpDraftPos: [...built.createdDraftPos, ...(prev.mrpDraftPos || [])],
      mrpRunHistory: [
        {
          id: `run-${Date.now()}`,
          runDate: mrpResult.mrpRunDate,
          kitchenPlant: mrpResult.kitchenPlant,
          horizonDays: mrpResult.planningHorizonDays,
          fgCount: mrpResult.summary.fgProductsCount,
          netProduction: mrpResult.summary.totalNetFgProduction,
          materialsChecked: mrpResult.summary.materialsCheckedCount,
          draftPosCreated: built.createdDraftPos.length,
          exceptionsCount: built.exceptions.length,
          createdAt: new Date().toISOString()
        },
        ...(prev.mrpRunHistory || [])
      ].slice(0, 20)
    }));
    showToast(
      "emerald",
      `${built.createdDraftPos.length} Draft PO(s) Generated`,
      `Consolidated by supplier & terms (${built.createdDraftPos.map((d) => d.dpoNumber).join(", ")}). Review & approve before sending.`
    );
  };

  const handleUpdateMrpDraftPo = (dpoId, updates) => {
    setErp((prev) => ({
      ...prev,
      mrpDraftPos: (prev.mrpDraftPos || []).map((d) =>
        d.id === dpoId ? { ...d, ...updates } : d
      )
    }));
    showToast("emerald", "Draft PO Saved", "Updated quantities and unit pricing saved to draft.");
  };

  const handleSubmitMrpDraftPo = (dpoId) => {
    const target = (erp.mrpDraftPos || []).find((d) => d.id === dpoId);
    setErp((prev) => ({
      ...prev,
      mrpDraftPos: (prev.mrpDraftPos || []).map((d) =>
        d.id === dpoId ? { ...d, status: "Submitted for Approval" } : d
      )
    }));
    if (target) {
      showToast("emerald", `${target.dpoNumber} Submitted`, `Sent to management approval queue for ${target.supplierName}.`);
    }
  };

  const handleConvertMrpDraftPoToOfficial = (dpoId) => {
    const target = (erp.mrpDraftPos || []).find((d) => d.id === dpoId);
    if (!target || target.status === "Converted to PO") return;
    const officialPo = convertDraftPoToOfficialPo(
      target,
      erp.purchaseOrders || [],
      state.adminUser?.name || "Admin"
    );
    setErp((prev) => ({
      ...prev,
      mrpDraftPos: (prev.mrpDraftPos || []).map((d) =>
        d.id === dpoId ? { ...d, status: "Converted to PO", convertedPoNumber: officialPo.poNumber } : d
      ),
      purchaseOrders: [officialPo, ...(prev.purchaseOrders || [])]
    }));
    showToast(
      "emerald",
      `${target.dpoNumber} → ${officialPo.poNumber}`,
      `Approved and converted to Official Purchase Order for ${officialPo.supplierName} (ready for GRN Receiving).`
    );
  };

  const handleDeleteMrpDraftPo = (dpoId) => {
    const target = (erp.mrpDraftPos || []).find((d) => d.id === dpoId);
    setErp((prev) => ({
      ...prev,
      mrpDraftPos: (prev.mrpDraftPos || []).filter((d) => d.id !== dpoId)
    }));
    if (target) {
      showToast("alert", `${target.dpoNumber} Discarded`, "Removed Draft PO — shortages are now uncovered again.");
    }
  };

  const handleRunAutoPoScan = () => {
    const res = runAutoPoTriggerCheck(state.inventory, erp);
    if (res.created.length === 0) {
      showToast("emerald", "Auto-PO ROP Scan Complete", "All below-ROP items already have open Direct POs.");
      return;
    }
    setErp((prev) => ({
      ...prev,
      purchaseOrders: res.nextPos,
      supplierNotifications: res.nextSupplierNotifications,
      autoPoConfig: {
        ...(prev.autoPoConfig || {}),
        lastRunAt: new Date().toISOString(),
        executionLog: [
          ...res.created.map((p) => ({
            id: `log-${Date.now()}-${p.id}`,
            poNumber: p.poNumber,
            summary: `Manual ROP Scan → ${p.materialName} (${p.orderedQuantity} ${p.unit}) [${p.status}]`,
            timestamp: new Date().toISOString()
          })),
          ...(prev.autoPoConfig?.executionLog || [])
        ].slice(0, 25)
      }
    }));
    const dispatchedCount = res.created.filter((p) => p.autoDispatched).length;
    const draftCount = res.created.length - dispatchedCount;
    showToast(
      "emerald",
      `${res.created.length} Reorder PO(s) Generated`,
      `${dispatchedCount} auto-sent via WhatsApp/Email · ${draftCount} saved as Draft PO (not auto-sent).`
    );
  };

  // ---- Sales Invoices, Shift Z-Report, eCommerce, Inventory Extended, Finance, AI & System Admin Handlers ----
  const handleRecordInvoicePayment = (invoiceId) => {
    const targetInv = (erp.salesInvoices || []).find((inv) => inv.id === invoiceId);
    const dest = getPaymentDestinationForMethod(targetInv?.paymentMethod || "Cash");
    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);

    setErp((prev) => {
      const matched = (prev.salesInvoices || []).find((inv) => inv.id === invoiceId);
      const collectedAmount = matched ? Math.max(0, (matched.totalPkr || 0) - (matched.paidPkr || 0)) : 0;
      const nextSalesInvoices = (prev.salesInvoices || []).map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              paidPkr: inv.totalPkr,
              status: "Paid",
              paidAt: nowIso,
              paymentDestination: dest.label
            }
          : inv
      );

      const nextJournal =
        matched && collectedAmount > 0
          ? [
              {
                id: `je-sinv-pay-${Date.now()}`,
                entryNumber: `JE-${Date.now().toString().slice(-6)}`,
                date: today,
                reference: matched.invoiceNumber || matched.orderNumber,
                description: `Customer Payment Collected — ${matched.customerName} (#${matched.orderNumber})`,
                debitAccount: dest.glAccount,
                creditAccount: "4000 · Restaurant Sales Revenue",
                amountPkr: collectedAmount
              },
              ...(prev.journalEntries || [])
            ]
          : prev.journalEntries || [];

      return {
        ...prev,
        salesInvoices: nextSalesInvoices,
        journalEntries: nextJournal
      };
    });
    showToast(
      "emerald",
      "Customer Payment Collected",
      `Sales invoice marked as Paid and posted to ${dest.label} (GL synced).`
    );
  };

  const handleCloseShiftZReport = (shiftId, countedCashPkr, notes) => {
    const shift = (erp.shifts || []).find((s) => s.id === shiftId);
    if (!shift) return;
    const summary = computeShiftClosingSummary(shift, state.orders, countedCashPkr);
    const today = new Date().toISOString().slice(0, 10);
    setErp((prev) => ({
      ...prev,
      shifts: (prev.shifts || []).map((s) =>
        s.id === shiftId
          ? {
              ...s,
              status: "Closed",
              closedAt: new Date().toISOString(),
              grossSalesPkr: summary.grossSalesPkr,
              cashSalesPkr: summary.cashSalesPkr,
              cardSalesPkr: summary.cardSalesPkr,
              expectedCashPkr: summary.expectedCashInDrawerPkr,
              countedCashPkr: summary.countedCashPkr,
              variancePkr: summary.variancePkr,
              notes
            }
          : s
      ),
      journalEntries: [
        {
          id: `je-shift-${Date.now()}`,
          entryNumber: `JE-${Date.now().toString().slice(-6)}`,
          date: today,
          reference: shift.shiftNumber,
          description: `Shift Z-Report Cash Reconciliation (${shift.cashierName})`,
          debitAccount: "1020 · Safe / Bank Deposit",
          creditAccount: "1010 · Cash Drawer",
          amountPkr: Math.max(0, summary.countedCashPkr)
        },
        ...(prev.journalEntries || [])
      ]
    }));
    showToast(
      Math.abs(summary.variancePkr) >= 100 ? "alert" : "emerald",
      `Z-Report Closed (${shift.shiftNumber})`,
      `Counted PKR ${summary.countedCashPkr.toLocaleString()} · Variance: PKR ${summary.variancePkr.toLocaleString()}`
    );
  };

  const handleOpenNewShift = (openingFloatPkr) => {
    const num = `SHF-${Date.now().toString().slice(-4)}`;
    setErp((prev) => ({
      ...prev,
      shifts: [
        {
          id: `shf-${Date.now()}`,
          shiftNumber: num,
          cashierName: state.adminUser?.name || "Cashier",
          openedAt: new Date().toISOString(),
          openingFloatPkr,
          status: "Open"
        },
        ...(prev.shifts || [])
      ]
    }));
    showToast("emerald", `Shift ${num} Opened`, `Opening float set to PKR ${openingFloatPkr.toLocaleString()}.`);
  };

  const handleLogWastage = (inventoryItemId, quantityLost, reason) => {
    const result = logInventoryWastage(
      state.inventory,
      state.wastageLogs,
      inventoryItemId,
      quantityLost,
      reason
    );
    if (!result.updatedItem) return;
    setState((prev) => ({
      ...prev,
      inventory: result.inventory,
      wastageLogs: result.wastageLogs
    }));
    const rate =
      erp.planningMeta?.[inventoryItemId]?.avgUnitCostPkr ??
      result.updatedItem.unitCostEstimatePkr;
    const lossVal = Math.round(quantityLost * rate);
    let triggeredWastagePos = [];
    setErp((prev) => {
      const autoRes = runAutoPoTriggerCheck(result.inventory, prev);
      triggeredWastagePos = autoRes.created;
      const nowIso = new Date().toISOString();
      const autoLogs =
        autoRes.created.length > 0
          ? [
              ...autoRes.created.map((p) => ({
                id: `log-${Date.now()}-${p.id}`,
                poNumber: p.poNumber,
                summary: `Wastage ROP Trigger → ${p.materialName} (${p.orderedQuantity} ${p.unit}) [${p.status}]`,
                timestamp: nowIso
              })),
              ...(prev.autoPoConfig?.executionLog || [])
            ].slice(0, 25)
          : prev.autoPoConfig?.executionLog || [];
      return {
        ...prev,
        batches: deductFefoBatches(prev.batches || [], inventoryItemId, quantityLost),
        purchaseOrders: autoRes.nextPos,
        supplierNotifications: autoRes.nextSupplierNotifications,
        autoPoConfig: {
          ...(prev.autoPoConfig || {}),
          lastRunAt: autoRes.created.length ? nowIso : prev.autoPoConfig?.lastRunAt,
          executionLog: autoLogs
        },
        journalEntries: [
          {
            id: `je-wst-${Date.now()}`,
            entryNumber: `JE-${Date.now().toString().slice(-6)}`,
            date: new Date().toISOString().slice(0, 10),
            reference: `WST-${Date.now().toString().slice(-4)}`,
            description: `Kitchen Wastage (${reason}) — ${result.updatedItem.name}`,
            debitAccount: "5150 · Wastage & Spoilage Expense",
            creditAccount: "1200 · Kitchen Inventory",
            amountPkr: lossVal
          },
          ...(prev.journalEntries || [])
        ]
      };
    });
    setHighlights((prev) => ({
      ...prev,
      [result.updatedItem.id]: { itemId: result.updatedItem.id, direction: "down", timestamp: Date.now() }
    }));
    const poNotice =
      triggeredWastagePos.length > 0
        ? triggeredWastagePos[0].autoDispatched
          ? ` · Auto-PO ${triggeredWastagePos[0].poNumber} dispatched via WhatsApp/Email.`
          : ` · Draft PO ${triggeredWastagePos[0].poNumber} created (not auto-sent).`
        : "";
    showToast(
      "alert",
      `Wastage Logged: -${formatStockQuantity(quantityLost, result.updatedItem.unit)} ${result.updatedItem.name}`,
      `Reason: ${reason} · Posted PKR ${lossVal.toLocaleString()} to P&L Wastage Expense.${poNotice}`
    );
  };

  const handlePostStockTake = (location, varianceResult) => {
    const nextInv = state.inventory.map((inv) => {
      const line = varianceResult.lines.find((l) => l.inventoryItemId === inv.id);
      if (!line || line.varianceQty === 0) return inv;
      return { ...inv, currentStock: line.countedQty, lastUpdated: new Date().toISOString() };
    });
    setState((prev) => ({ ...prev, inventory: nextInv }));
    const today = new Date().toISOString().slice(0, 10);
    const stNum = `ST-${Date.now().toString().slice(-5)}`;
    setErp((prev) => {
      const autoRes = runAutoPoTriggerCheck(nextInv, prev);
      const nowIso = new Date().toISOString();
      const autoLogs =
        autoRes.created.length > 0
          ? [
              ...autoRes.created.map((p) => ({
                id: `log-${Date.now()}-${p.id}`,
                poNumber: p.poNumber,
                summary: `Stock-Take ROP Trigger → ${p.materialName} (${p.orderedQuantity} ${p.unit}) [${p.status}]`,
                timestamp: nowIso
              })),
              ...(prev.autoPoConfig?.executionLog || [])
            ].slice(0, 25)
          : prev.autoPoConfig?.executionLog || [];
      return {
        ...prev,
        purchaseOrders: autoRes.nextPos,
        supplierNotifications: autoRes.nextSupplierNotifications,
        autoPoConfig: {
          ...(prev.autoPoConfig || {}),
          lastRunAt: autoRes.created.length ? nowIso : prev.autoPoConfig?.lastRunAt,
          executionLog: autoLogs
        },
        stockTakes: [
          {
            id: `st-${Date.now()}`,
            stockTakeNumber: stNum,
            date: today,
            location,
            countedBy: state.adminUser?.name || "Storekeeper",
            itemsAdjusted: varianceResult.changedCount,
            netVariancePkr: varianceResult.totalVarianceValuePkr
          },
          ...(prev.stockTakes || [])
        ],
        journalEntries:
          varianceResult.totalVarianceValuePkr !== 0
            ? [
                {
                  id: `je-st-${Date.now()}`,
                  entryNumber: `JE-${Date.now().toString().slice(-6)}`,
                  date: today,
                  reference: stNum,
                  description: `Physical Stock-Take Reconciliation (${location})`,
                  debitAccount:
                    varianceResult.totalVarianceValuePkr < 0
                      ? "5160 · Inventory Variance Loss"
                      : "1200 · Kitchen Inventory",
                  creditAccount:
                    varianceResult.totalVarianceValuePkr < 0
                      ? "1200 · Kitchen Inventory"
                      : "5160 · Inventory Variance Gain",
                  amountPkr: Math.abs(varianceResult.totalVarianceValuePkr)
                },
                ...(prev.journalEntries || [])
              ]
            : prev.journalEntries
      };
    });
    showToast("emerald", `${stNum} Reconciled`, `Adjusted ${varianceResult.changedCount} SKU(s) & posted GL entry.`);
  };

  const handleTransferLocationStock = (itemId, fromLoc, toLoc, qty) => {
    setErp((prev) => {
      const meta = prev.planningMeta?.[itemId];
      const inv = state.inventory.find((i) => i.id === itemId);
      const bd = {
        ...(meta?.locationBreakdown || {
          "Dry Store": inv?.currentStock || 0,
          "Cold Storage": 0,
          "Kitchen Line": 0
        })
      };
      const movable = Math.min(bd[fromLoc] || 0, qty);
      bd[fromLoc] = Number(Math.max(0, (bd[fromLoc] || 0) - movable).toFixed(2));
      bd[toLoc] = Number(((bd[toLoc] || 0) + movable).toFixed(2));
      return {
        ...prev,
        planningMeta: {
          ...prev.planningMeta,
          [itemId]: { ...(meta || { inventoryItemId: itemId }), locationBreakdown: bd }
        }
      };
    });
    showToast("emerald", "Stock Transferred", `Moved ${qty} unit(s) from ${fromLoc} → ${toLoc}.`);
  };

  const handleUpdateRopRule = (itemId, updates) => {
    const matchedSupplier = updates.autoPoSupplierId
      ? state.suppliers.find((s) => s.id === updates.autoPoSupplierId)
      : null;

    setErp((prev) => {
      const current = prev.planningMeta?.[itemId] || {
        inventoryItemId: itemId,
        avgDailyConsumption: 5,
        planningLeadTimeDays: 2,
        safetyBufferValue: 1.25,
        safetyStock: 5
      };
      const merged = {
        ...current,
        ...updates,
        ...(updates.procurementType === "Draft PO"
          ? { autoPoSupplierId: "", autoPoSupplierName: "" }
          : matchedSupplier
            ? { autoPoSupplierId: matchedSupplier.id, autoPoSupplierName: matchedSupplier.name }
            : {})
      };
      const computedRop = calculateReorderPoint(
        merged.avgDailyConsumption,
        merged.planningLeadTimeDays,
        merged.safetyBufferValue ?? 1.25
      );
      const nextRop =
        merged.reorderPointOverride !== undefined &&
        merged.reorderPointOverride !== null &&
        Number(merged.reorderPointOverride) > 0
          ? Number(merged.reorderPointOverride)
          : computedRop;

      setState((sPrev) => ({
        ...sPrev,
        inventory: sPrev.inventory.map((i) =>
          i.id === itemId
            ? {
                ...i,
                reorderLevel: nextRop,
                leadDays: merged.planningLeadTimeDays ?? i.leadDays,
                ...(merged.procurementType === "Automatic Purchase Order to Supplier" && matchedSupplier
                  ? { supplierId: matchedSupplier.id, supplierName: matchedSupplier.name }
                  : {})
              }
            : i
        )
      }));

      const nextAutoPoConfig = { ...(prev.autoPoConfig || {}) };
      if (merged.procurementType) {
        const mappedMode =
          merged.procurementType === "Automatic Purchase Order to Supplier"
            ? "full_auto_dispatch"
            : "draft_approval";
        nextAutoPoConfig.applyMode = "per-material";
        nextAutoPoConfig.perMaterialModes = {
          ...(nextAutoPoConfig.perMaterialModes || {}),
          [itemId]: mappedMode
        };
      }

      return {
        ...prev,
        planningMeta: { ...prev.planningMeta, [itemId]: merged },
        autoPoConfig: nextAutoPoConfig
      };
    });

    if (updates.showSavedToast) {
      const invItem = state.inventory.find((i) => i.id === itemId);
      const modeDesc =
        updates.procurementType === "Automatic Purchase Order to Supplier"
          ? `Auto-PO → ${matchedSupplier?.name || updates.autoPoSupplierName || "Assigned Supplier"}`
          : "Draft PO (Admin Approval)";
      showToast(
        "emerald",
        "Reorder Rule Saved",
        `${invItem?.name || "Material"} updated · ${modeDesc}.`
      );
    }
  };

  // ---- Finance, Suppliers, AI & System Admin Handlers ----
  const handleCreateInvoice = (input) => {
    const po = erp.purchaseOrders.find((p) => p.id === input.poId);
    if (!po) return null;
    const billedQty = Math.max(1, Number(input.invoiceQuantity) || po.orderedQuantity || 1);
    const billedRate = Math.max(1, Number(input.invoiceUnitPricePkr) || po.unitPricePkr || 1);
    const rawSubtotal =
      input.subtotalPkr !== undefined && Number(input.subtotalPkr) > 0
        ? Math.round(Number(input.subtotalPkr))
        : Math.round(billedQty * billedRate);

    const discountType = input.discountType || "flat";
    const discountValue = Math.max(0, Number(input.discountValue ?? input.discountPkr ?? 0));
    const taxType = input.taxType || (input.taxPkr !== undefined ? "flat" : "percent");
    const taxValue = Math.max(0, Number(input.taxValue ?? input.taxPkr ?? 0));

    const totals = calculateSupplierInvoiceTotals({
      subtotalPkr: rawSubtotal,
      discountType,
      discountValue,
      taxType,
      taxValue
    });

    const hasOverride =
      input.finalBillOverridePkr !== undefined &&
      Number.isFinite(Number(input.finalBillOverridePkr)) &&
      Number(input.finalBillOverridePkr) > 0;
    const finalPayablePkr = hasOverride
      ? Math.round(Number(input.finalBillOverridePkr))
      : totals.finalBillPkr;

    const match = evaluateThreeWayMatch({
      poQuantity: po.orderedQuantity,
      poUnitPricePkr: po.unitPricePkr,
      grnAcceptedQuantity: po.receivedQuantity > 0 ? po.receivedQuantity : po.orderedQuantity,
      invoiceQuantity: billedQty,
      invoiceUnitPricePkr: billedRate
    });

    const today = new Date().toISOString().slice(0, 10);
    const schemeNote = (input.specialScheme || input.notes || "").trim();
    const resolvedInvoiceNumber =
      input.invoiceNumber && String(input.invoiceNumber).trim()
        ? String(input.invoiceNumber).trim()
        : generateUniqueInvoiceNumber(erp.invoices || [], "INV-V");
    const manualPaidRaw = Math.max(0, Math.round(Number(input.paidAmountPkr) || 0));
    const initialPaid = Math.min(finalPayablePkr, manualPaidRaw);
    const resolvedStatus =
      initialPaid >= finalPayablePkr && finalPayablePkr > 0
        ? "Fully Paid"
        : initialPaid > 0
          ? "Partially Paid"
          : match.matchStatus === "Matched"
            ? "Ready for Payment"
            : "Exception";
    const payNumber = `PAY-${Date.now().toString().slice(-6)}`;

    const newInv = {
      id: `inv-doc-${Date.now()}`,
      invoiceNumber: resolvedInvoiceNumber,
      poId: po.id,
      poNumber: po.poNumber,
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      linkedPoNumber: po.poNumber,
      linkedGrnNumber: input.linkedGrnNumber || `GRN-${Date.now().toString().slice(-6)}`,
      materialName: po.materialName,
      items: Array.isArray(input.items) && input.items.length > 0 ? input.items : po.items || [],
      poQuantity: po.orderedQuantity,
      grnAcceptedQuantity: po.receivedQuantity > 0 ? po.receivedQuantity : po.orderedQuantity,
      invoiceQuantity: billedQty,
      unit: po.unit,
      poUnitPricePkr: po.unitPricePkr,
      invoiceUnitPricePkr: billedRate,
      subtotalPkr: totals.subtotalPkr,
      discountType,
      discountValue,
      discountPkr: totals.discountPkr,
      taxType,
      taxValue,
      taxPkr: totals.taxPkr,
      totalPayablePkr: finalPayablePkr,
      paidAmountPkr: initialPaid,
      invoiceDate: today,
      dueDate: input.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      specialScheme: (input.specialScheme || "").trim(),
      notes: schemeNote,
      matchStatus: match.matchStatus,
      exceptionReason: match.exceptionReason,
      status: resolvedStatus
    };

    const newPayments =
      initialPaid > 0
        ? [
            {
              id: `pay-${Date.now()}`,
              paymentNumber: payNumber,
              invoiceId: newInv.id,
              invoiceNumber: newInv.invoiceNumber,
              supplierName: po.supplierName,
              amountPkr: initialPaid,
              method: input.paymentMethod || "Manual Entry",
              account: input.paymentAccount || "Meezan Bank Main",
              reference: input.paymentReference || newInv.invoiceNumber,
              paymentDate: today,
              recordedBy: state.adminUser?.name || "Admin"
            }
          ]
        : [];

    const newJournalEntries = [
      ...(initialPaid > 0
        ? [
            {
              id: `je-pay-${Date.now()}`,
              entryNumber: `JE-${(Date.now() + 1).toString().slice(-6)}`,
              date: today,
              reference: payNumber,
              description: `Initial Payment — ${po.supplierName} (${newInv.invoiceNumber})`,
              debitAccount: "2100 · Accounts Payable",
              creditAccount:
                (input.paymentAccount || "Meezan Bank Main") === "Cash Drawer"
                  ? "1010 · Cash Drawer"
                  : "1020 · Meezan Bank Main",
              amountPkr: initialPaid
            }
          ]
        : []),
      {
        id: `je-inv-${Date.now()}`,
        entryNumber: `JE-${Date.now().toString().slice(-6)}`,
        date: today,
        reference: newInv.invoiceNumber,
        description: `Supplier Invoice — ${po.supplierName} (Subtotal PKR ${totals.subtotalPkr.toLocaleString()}, Disc -PKR ${totals.discountPkr.toLocaleString()}, Tax +PKR ${totals.taxPkr.toLocaleString()})`,
        debitAccount: "1200 · Purchases & Input Tax",
        creditAccount: "2100 · Accounts Payable",
        amountPkr: finalPayablePkr
      }
    ];

    setErp((prev) => ({
      ...prev,
      invoices: [newInv, ...(prev.invoices || [])],
      payments: [...newPayments, ...(prev.payments || [])],
      journalEntries: [...newJournalEntries, ...(prev.journalEntries || [])]
    }));

    showToast(
      "emerald",
      `Invoice ${newInv.invoiceNumber} Saved`,
      initialPaid > 0
        ? `Total PKR ${finalPayablePkr.toLocaleString()} · Paid PKR ${initialPaid.toLocaleString()} (${resolvedStatus}).`
        : `Final Bill PKR ${finalPayablePkr.toLocaleString()} (Disc -${totals.discountPkr.toLocaleString()} · Tax +${totals.taxPkr.toLocaleString()}). Ready for payment.`
    );
    return newInv;
  };

  const handleResolveInvoiceException = (invoiceId) => {
    setErp((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const correctedSub = Math.round(inv.grnAcceptedQuantity * inv.poUnitPricePkr);
        const totals = calculateSupplierInvoiceTotals({
          subtotalPkr: correctedSub,
          discountType: inv.discountType || "flat",
          discountValue: inv.discountValue ?? inv.discountPkr ?? 0,
          taxType: inv.taxType || "flat",
          taxValue: inv.taxValue ?? inv.taxPkr ?? 0
        });
        return {
          ...inv,
          invoiceQuantity: inv.grnAcceptedQuantity,
          invoiceUnitPricePkr: inv.poUnitPricePkr,
          subtotalPkr: totals.subtotalPkr,
          discountPkr: totals.discountPkr,
          taxPkr: totals.taxPkr,
          totalPayablePkr: totals.finalBillPkr,
          matchStatus: "Matched",
          exceptionReason: undefined,
          status: "Ready for Payment"
        };
      })
    }));
    showToast("emerald", "3-Way Match Resolved", "Adjusted invoice to GRN Accepted qty and approved for AP payment.");
  };

  const handleRecordSupplierPayment = (input) => {
    const inv = erp.invoices.find((i) => i.id === input.invoiceId) || input.invoiceSnapshot;
    if (!inv) return;
    const today = new Date().toISOString().slice(0, 10);
    const payNumber = `PAY-${Date.now().toString().slice(-6)}`;
    setErp((prev) => {
      const existsInState = (prev.invoices || []).some((i) => i.id === input.invoiceId);
      const updatedInvoices = existsInState
        ? prev.invoices.map((i) => {
            if (i.id !== input.invoiceId) return i;
            const nextPaid = Math.min(i.totalPayablePkr, (i.paidAmountPkr || 0) + input.amountPkr);
            return {
              ...i,
              paidAmountPkr: nextPaid,
              status: nextPaid >= i.totalPayablePkr ? "Fully Paid" : "Partially Paid"
            };
          })
        : [
            {
              ...inv,
              paidAmountPkr: Math.min(inv.totalPayablePkr, (inv.paidAmountPkr || 0) + input.amountPkr),
              status:
                (inv.paidAmountPkr || 0) + input.amountPkr >= inv.totalPayablePkr
                  ? "Fully Paid"
                  : "Partially Paid"
            },
            ...(prev.invoices || [])
          ];
      return {
        ...prev,
        invoices: updatedInvoices,
        payments: [
          {
            id: `pay-${Date.now()}`,
            paymentNumber: payNumber,
            invoiceId: inv.id,
            invoiceNumber: inv.invoiceNumber,
            supplierName: inv.supplierName,
            amountPkr: input.amountPkr,
            method: input.method,
            account: input.account,
            reference: input.reference,
            paymentDate: today,
            recordedBy: state.adminUser?.name || "Admin"
          },
          ...(prev.payments || [])
        ],
        journalEntries: [
          {
            id: `je-${Date.now()}`,
            entryNumber: `JE-${Date.now().toString().slice(-6)}`,
            date: today,
            reference: payNumber,
            description: `Supplier AP Settlement — ${inv.supplierName} (${inv.invoiceNumber})`,
            debitAccount: "2100 · Accounts Payable",
            creditAccount: input.account === "Cash Drawer" ? "1010 · Cash Drawer" : "1020 · Meezan Bank Main",
            amountPkr: input.amountPkr
          },
          ...(prev.journalEntries || [])
        ]
      };
    });
    showToast("emerald", `${payNumber} Posted`, `Paid PKR ${input.amountPkr.toLocaleString()} toward ${inv.invoiceNumber}.`);
  };

  const handleAddExpense = (input) => {
    const today = new Date().toISOString().slice(0, 10);
    const expNum = `EXP-${Date.now().toString().slice(-6)}`;
    setErp((prev) => ({
      ...prev,
      expenses: [
        {
          id: `exp-${Date.now()}`,
          expenseNumber: expNum,
          category: input.category,
          vendor: input.vendor,
          amountPkr: input.amountPkr,
          paymentMethod: input.paymentMethod,
          date: today,
          status: "Approved",
          notes: input.notes
        },
        ...(prev.expenses || [])
      ],
      journalEntries: [
        {
          id: `je-${Date.now()}`,
          entryNumber: `JE-${Date.now().toString().slice(-6)}`,
          date: today,
          reference: expNum,
          description: `${input.category} Expense — ${input.vendor}`,
          debitAccount: `5200 · ${input.category} Expense`,
          creditAccount: input.paymentMethod === "Cash" ? "1010 · Cash Drawer" : "1020 · Meezan Bank Main",
          amountPkr: input.amountPkr
        },
        ...(prev.journalEntries || [])
      ]
    }));
    showToast("emerald", `${expNum} Recorded`, `Posted PKR ${input.amountPkr.toLocaleString()} to P&L & GL.`);
  };

  const handleAddPettyCashEntry = (input) => {
    const today = new Date().toISOString().slice(0, 10);
    setErp((prev) => ({
      ...prev,
      pettyCashEntries: [
        {
          id: `pc-${Date.now()}`,
          date: today,
          type: input.type,
          description: input.description,
          amountPkr: input.amountPkr,
          recordedBy: state.adminUser?.name || "Admin"
        },
        ...(prev.pettyCashEntries || [])
      ],
      journalEntries: [
        {
          id: `je-pc-${Date.now()}`,
          entryNumber: `JE-${Date.now().toString().slice(-6)}`,
          date: today,
          reference: "PETTY-CASH",
          description: `Petty Cash ${input.type} — ${input.description}`,
          debitAccount: input.type === "Cash Out" ? "5290 · Petty Kitchen Expenses" : "1015 · Petty Cash Box",
          creditAccount: input.type === "Cash Out" ? "1015 · Petty Cash Box" : "1010 · Cash Drawer",
          amountPkr: input.amountPkr
        },
        ...(prev.journalEntries || [])
      ]
    }));
    showToast("emerald", "Petty Cash Updated", `${input.type}: PKR ${input.amountPkr.toLocaleString()}`);
  };

  // ---- AI Growth Actionable Conversions ----
  const handlePublishComboToMenu = (combo) => {
    const comboTitle = combo.comboName || combo.name || "AI Signature Combo";
    const recipe = [
      { inventoryItemId: state.inventory[0]?.id || "inv-chicken", quantity: 0.2 },
      { inventoryItemId: state.inventory[1]?.id || "inv-buns", quantity: 2 }
    ];
    setState((prev) => ({
      ...prev,
      menu: [
        {
          id: `combo-ai-${Date.now()}`,
          name: comboTitle,
          category: "Crispy Box Deals",
          pricePkr: Math.max(250, Math.round(combo.recommendedPricePkr || 1150)),
          description: combo.rationale || (combo.includedItems || []).join(" + "),
          ingredients: combo.includedItems || ["Zinger Burger", "Masala Fries", "Cold Drink"],
          artwork: "box-deal",
          featuredTag: "AI Combo",
          recipe
        },
        ...prev.menu
      ]
    }));
    showToast("emerald", "AI Combo Published!", `"${comboTitle}" is now live on Storefront & POS.`);
  };

  const handleConvertRndToRecipe = (proposal) => {
    const rawIngredients = proposal.ingredients || proposal.recipe || [];
    const mappedRecipe = rawIngredients
      .map((ing) => {
        const label = ing.name || ing.ingredientName || "";
        const match =
          state.inventory.find((i) => i.id === ing.inventoryItemId) ||
          state.inventory.find((i) => i.name.toLowerCase().includes(label.toLowerCase().split(" ")[0])) ||
          state.inventory[0];
        return match ? { inventoryItemId: match.id, quantity: Math.max(0.05, Number(ing.quantity) || 0.2) } : null;
      })
      .filter(Boolean);

    setState((prev) => ({
      ...prev,
      menu: [
        {
          id: `rnd-${Date.now()}`,
          name: proposal.name,
          category: proposal.category || "Signature Burgers",
          pricePkr: Math.max(200, Math.round(proposal.recommendedPricePkr || 790)),
          description: proposal.description || "Seasonal AI R&D Chef Special",
          ingredients: rawIngredients.map((i) => i.name || i.ingredientName),
          artwork: "zinger",
          featuredTag: "Seasonal R&D",
          recipe: mappedRecipe.length > 0 ? mappedRecipe : [{ inventoryItemId: prev.inventory[0]?.id, quantity: 0.2 }]
        },
        ...prev.menu
      ]
    }));
    showToast("emerald", "Converted to Live Recipe & BoM!", `"${proposal.name}" added to Recipes & BoM and Storefront.`);
  };

  // ---- Voice Agent Handler ----
  const playGeminiTtsReply = async (text) => {
    if (!voiceUi.audioEnabled || !text.trim()) return;
    try {
      setVoiceUi((prev) => ({ ...prev, status: "speaking" }));
      const ttsResp = await fetch("/api/voice-tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text })
      });
      if (!ttsResp.ok) {
        setVoiceUi((prev) => ({ ...prev, status: "done" }));
        return;
      }
      const ttsJson = await ttsResp.json();
      if (!ttsJson.audioBase64) {
        setVoiceUi((prev) => ({ ...prev, status: "done" }));
        return;
      }
      if (audioRef.current) audioRef.current.pause();
      const audio = new Audio(`data:${ttsJson.mimeType || "audio/wav"};base64,${ttsJson.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setVoiceUi((prev) => ({ ...prev, status: "done" }));
      audio.onerror = () => setVoiceUi((prev) => ({ ...prev, status: "done" }));
      await audio.play().catch(() => setVoiceUi((prev) => ({ ...prev, status: "done" })));
    } catch {
      setVoiceUi((prev) => ({ ...prev, status: "done" }));
    }
  };

  const handleRunVoiceCommand = async (transcript) => {
    const clean = transcript.trim();
    if (!clean) return;
    setVoiceUi((prev) => ({
      ...prev,
      status: "thinking",
      transcript: clean,
      replyText: undefined,
      error: undefined
    }));
    try {
      const response = await fetch("/api/voice-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: clean,
          context: {
            inventory: state.inventory.map((i) => ({
              id: i.id,
              name: i.name,
              currentStock: i.currentStock,
              unit: i.unit,
              reorderLevel: i.reorderLevel,
              supplierName: i.supplierName
            })),
            menu: state.menu.map((m) => ({ id: m.id, name: m.name, pricePkr: m.pricePkr })),
            activeOrdersCount: state.orders.filter((o) => o.status !== "Delivered").length,
            lowStockCount: state.inventory.filter((i) => isLowStock(i)).length,
            openPoCount: erp.purchaseOrders.filter((p) => p.status !== "Fully Received").length,
            invoiceExceptionsCount: erp.invoices.filter((i) => i.matchStatus === "Exception").length
          }
        })
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        setVoiceUi((prev) => ({
          ...prev,
          status: "error",
          error: data.error || `Voice agent request failed (${response.status}).`
        }));
        return;
      }
      setVoiceUi((prev) => ({
        ...prev,
        status: "done",
        replyText: data.replyText,
        model: data.model
      }));
      if (data.actionType === "open_modal" && data.modal && VALID_MODALS.includes(data.modal)) {
        setModalPrefill({
          modal: data.modal,
          rawTranscript: clean,
          inventoryItemId: data.inventoryItemId,
          menuItemId: data.menuItemId,
          quantity: data.quantity,
          itemName: data.itemName,
          summary: data.replyText
        });
        setActiveModal(data.modal);
      } else if (data.actionType === "navigate_tab" && data.tab && VALID_SCREENS.includes(data.tab)) {
        setAdminTab(data.tab);
      } else if (data.actionType === "run_mrp") {
        setAdminTab("production");
      }
      void playGeminiTtsReply(data.replyText);
    } catch (err) {
      setVoiceUi((prev) => ({
        ...prev,
        status: "error",
        error: err instanceof Error ? err.message : "Unable to reach Gemini Voice Agent API."
      }));
    }
  };

  // ---- Remaining CRUD Helpers ----
  const handleOpenModal = (modal, itemIdOrOpts) => {
    if (itemIdOrOpts && typeof itemIdOrOpts === "object") {
      setModalPrefill({ modal, rawTranscript: "", summary: "", ...itemIdOrOpts });
    } else if (itemIdOrOpts) {
      setModalPrefill({ modal, rawTranscript: "", inventoryItemId: itemIdOrOpts, summary: "" });
    } else {
      setModalPrefill(null);
    }
    setActiveModal(modal);
  };

  // ---- Master Enhancement Handlers (Backend-First with Offline Fallback) ----
  const flushStateBeforeApiCall = async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      try {
        await fetch("/api/state", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ state, erp })
        });
      } catch {
        // Ignore network error; endpoint call will handle offline fallback
      }
    }
  };

  const handleCreateNewRecipe = async (payload) => {
    await flushStateBeforeApiCall();
    try {
      const resp = await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        setState((prev) => ({
          ...prev,
          menu: Array.isArray(data.menu) ? data.menu : [data.recipe, ...prev.menu]
        }));
        showToast("emerald", "New Recipe Added", `"${data.recipe?.name}" saved with BoM components.`);
        return data;
      }
      return { ok: false, errors: data?.errors || ["Failed to save recipe."] };
    } catch {
      const check = validateNewRecipePayload(payload, state.inventory);
      if (!check.valid) return { ok: false, errors: check.errors, fieldErrors: check.fieldErrors };
      setState((prev) => ({ ...prev, menu: [check.normalized, ...prev.menu] }));
      showToast("emerald", "New Recipe Added (Local)", `"${check.normalized.name}" saved locally.`);
      return { ok: true, recipe: check.normalized };
    }
  };

  const handleImportRecipesRows = (rows, fileName) => {
    const parsed = parseAndImportRecipesRows(rows, state.menu, state.inventory);
    if (!parsed.ok) return parsed;
    setState((prev) => ({
      ...prev,
      menu: parsed.nextMenu
    }));
    showToast("emerald", "Recipes & BoM Imported", `${parsed.summary} (${fileName})`);
    return parsed;
  };

  const handleImportSalesOrdersRows = (rows, fileName) => {
    const parsed = parseAndImportSalesOrdersRows(rows, state.orders, state.menu);
    if (!parsed.ok) return parsed;
    setState((prev) => ({
      ...prev,
      orders: [...parsed.newOrders, ...prev.orders]
    }));
    showToast("emerald", "Sales Orders Imported", `${parsed.summary} (${fileName})`);
    return parsed;
  };

  const handleImportJournalEntries = (rows, fileName) => {
    const parsed = parseAndImportJournalEntriesRows(rows, erp.journalEntries || []);
    if (!parsed.ok) return parsed;
    setErp((prev) => ({
      ...prev,
      journalEntries: [...parsed.newEntries, ...(prev.journalEntries || [])]
    }));
    showToast("emerald", "General Ledger Imported", `${parsed.summary} (${fileName})`);
    return parsed;
  };

  const handleImportSuppliersCsv = async (csvText, fileName) => {
    await flushStateBeforeApiCall();
    try {
      const resp = await fetch("/api/suppliers/import-csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText, fileName })
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        if (Array.isArray(data.suppliers)) {
          setState((prev) => ({ ...prev, suppliers: data.suppliers }));
        }
        if (Array.isArray(data.supplierMappings)) {
          setErp((prev) => ({ ...prev, supplierMappings: data.supplierMappings }));
        }
        showToast("emerald", "Suppliers CSV Imported", data.summary || `Imported from ${fileName}.`);
        return data;
      }
      return { ok: false, errors: data?.errors || ["Supplier CSV validation failed."] };
    } catch {
      const parsed = parseAndImportSupplierCsv(
        csvText,
        state.suppliers,
        erp.supplierMappings || [],
        state.inventory
      );
      if (!parsed.ok) return parsed;
      setState((prev) => ({ ...prev, suppliers: [...parsed.newSuppliers, ...prev.suppliers] }));
      setErp((prev) => ({
        ...prev,
        supplierMappings: [...parsed.newMappings, ...(prev.supplierMappings || [])]
      }));
      showToast("emerald", "Suppliers CSV Imported (Local)", parsed.summary);
      return parsed;
    }
  };

  const handleAddMaterialEntry = async (payload) => {
    await flushStateBeforeApiCall();
    try {
      const resp = await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        if (Array.isArray(data.inventory)) {
          setState((prev) => ({ ...prev, inventory: data.inventory }));
        }
        setErp((prev) => ({
          ...prev,
          materialEntries: Array.isArray(data.materialEntries)
            ? data.materialEntries
            : [data.entry, ...(prev.materialEntries || [])],
          planningMeta: data.planningMeta || prev.planningMeta,
          supplierMappings: Array.isArray(data.supplierMappings) ? data.supplierMappings : prev.supplierMappings,
          purchaseOrders: Array.isArray(data.purchaseOrders) ? data.purchaseOrders : prev.purchaseOrders,
          supplierNotifications: Array.isArray(data.supplierNotifications)
            ? data.supplierNotifications
            : prev.supplierNotifications,
          autoPoConfig: data.autoPoConfig || prev.autoPoConfig
        }));
        const triggered = Array.isArray(data.triggeredPos) && data.triggeredPos.length > 0 ? data.triggeredPos[0] : null;
        if (triggered) {
          showToast(
            triggered.autoDispatched ? "emerald" : "alert",
            triggered.autoDispatched ? `Auto-PO ${triggered.poNumber} Sent` : `Draft PO ${triggered.poNumber} Created`,
            triggered.autoDispatched
              ? `"${data.entry?.material}" hit ROP → PO sent to ${triggered.supplierName} via WhatsApp / Email.`
              : `"${data.entry?.material}" hit ROP → Draft PO created for ${triggered.supplierName} (not auto-sent).`
          );
        } else {
          showToast(
            "emerald",
            "Material Created",
            `"${data.entry?.material}" saved (${data.entry?.procurementType} · Supplier: ${data.entry?.supplierName}).`
          );
        }
        return data;
      }
      return { ok: false, errors: data?.errors || ["Failed to add material record."] };
    } catch {
      const check = validateSingleMaterialEntry(payload, erp.materialEntries || [], state.suppliers);
      if (!check.valid) return { ok: false, errors: check.errors };
      const synced = syncMaterialEntryToInventoryAndAutoPo({
        entry: check.entry,
        inventory: state.inventory,
        suppliers: state.suppliers,
        erp
      });
      setState((prev) => ({ ...prev, inventory: synced.inventory }));
      setErp((prev) => ({
        ...synced.erp,
        materialEntries: [synced.entry, ...(prev.materialEntries || [])]
      }));
      const triggered = synced.triggeredPos?.[0] || null;
      showToast(
        "emerald",
        triggered ? `Material Saved & ${triggered.poNumber} Triggered` : "Material Created (Local)",
        `"${synced.entry.material}" saved locally (${synced.entry.procurementType}).`
      );
      return { ok: true, entry: synced.entry, triggeredPos: synced.triggeredPos };
    }
  };

  const handleImportMaterialsCsvFile = async (csvText, fileName) => {
    await flushStateBeforeApiCall();
    try {
      const resp = await fetch("/api/materials/import-csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText, fileName })
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        if (Array.isArray(data.inventory)) {
          setState((prev) => ({ ...prev, inventory: data.inventory }));
        }
        setErp((prev) => ({
          ...prev,
          materialEntries: Array.isArray(data.materialEntries) ? data.materialEntries : prev.materialEntries,
          planningMeta: data.planningMeta || prev.planningMeta,
          supplierMappings: Array.isArray(data.supplierMappings) ? data.supplierMappings : prev.supplierMappings,
          purchaseOrders: Array.isArray(data.purchaseOrders) ? data.purchaseOrders : prev.purchaseOrders,
          supplierNotifications: Array.isArray(data.supplierNotifications)
            ? data.supplierNotifications
            : prev.supplierNotifications,
          autoPoConfig: data.autoPoConfig || prev.autoPoConfig
        }));
        showToast(
          "emerald",
          "Materials CSV Imported & Synced",
          data.summary || `Imported from ${fileName} and synced to Stock Master.`
        );
        return data;
      }
      return { ok: false, errors: data?.errors || ["Materials CSV validation failed."] };
    } catch {
      const parsed = parseAndImportMaterialsCsv(csvText, erp.materialEntries || [], state.suppliers);
      if (!parsed.ok) return parsed;
      const synced = syncMaterialEntriesBatchToStockMaster({
        entries: parsed.importedRows,
        inventory: state.inventory,
        suppliers: state.suppliers,
        erp
      });
      setState((prev) => ({ ...prev, inventory: synced.inventory }));
      setErp((prev) => ({
        ...synced.erp,
        materialEntries: [...synced.entries, ...(prev.materialEntries || [])]
      }));
      showToast("emerald", "Materials CSV Imported & Synced (Local)", parsed.summary);
      return parsed;
    }
  };

  const handleDeleteMaterialEntry = (entryId) => {
    const targetEntry = (erp.materialEntries || []).find((m) => m.id === entryId);
    const linkedInvId = targetEntry?.inventoryItemId;
    const usedInRecipe = linkedInvId
      ? state.menu.some((m) => (m.recipe || []).some((r) => r.inventoryItemId === linkedInvId))
      : false;
    const usedInOtherEntry = linkedInvId
      ? (erp.materialEntries || []).some((m) => m.id !== entryId && m.inventoryItemId === linkedInvId)
      : false;
    const usedInPo = linkedInvId
      ? (erp.purchaseOrders || []).some(
          (po) =>
            po.inventoryItemId === linkedInvId ||
            (po.items || []).some((it) => it.inventoryItemId === linkedInvId)
        )
      : false;

    setErp((prev) => ({
      ...prev,
      materialEntries: (prev.materialEntries || []).filter((m) => m.id !== entryId)
    }));

    if (linkedInvId && !usedInRecipe && !usedInOtherEntry && !usedInPo) {
      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((inv) => inv.id !== linkedInvId)
      }));
      showToast("alert", "Material & Stock Master Synced", "Deleted material entry and removed its unused SKU from Stock Master.");
      return;
    }

    showToast("alert", "Material Removed", "Deleted material entry from Material Creation table.");
  };

  const handleConsumeInventoryBatch = async (payload) => {
    await flushStateBeforeApiCall();
    try {
      const resp = await fetch("/api/inventory/consume-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        const nextInv = Array.isArray(data.inventory) ? data.inventory : state.inventory;
        if (Array.isArray(data.inventory)) {
          setState((prev) => ({ ...prev, inventory: data.inventory }));
        }
        let batchTriggeredPos = [];
        setErp((prev) => {
          const baseNotifications = Array.isArray(data.supplierNotifications)
            ? data.supplierNotifications
            : [...(data.newNotifications || []), ...(prev.supplierNotifications || [])];
          const autoRes = runAutoPoTriggerCheck(nextInv, {
            ...prev,
            supplierNotifications: baseNotifications
          });
          batchTriggeredPos = autoRes.created;
          return {
            ...prev,
            batches: Array.isArray(data.batches) ? data.batches : prev.batches,
            batchConsumptionLogs: Array.isArray(data.batchConsumptionLogs)
              ? data.batchConsumptionLogs
              : [...(data.newLogs || []), ...(prev.batchConsumptionLogs || [])],
            purchaseOrders: autoRes.nextPos,
            supplierNotifications: autoRes.nextSupplierNotifications,
            processedBatchTxIds: Array.isArray(data.processedBatchTxIds)
              ? data.processedBatchTxIds
              : prev.processedBatchTxIds
          };
        });
        const depletedCount = data.newNotifications?.length || 0;
        const poExtra =
          batchTriggeredPos.length > 0
            ? batchTriggeredPos[0].autoDispatched
              ? ` Auto-PO ${batchTriggeredPos[0].poNumber} dispatched via WhatsApp/Email.`
              : ` Draft PO ${batchTriggeredPos[0].poNumber} created (not auto-sent).`
            : "";
        showToast(
          depletedCount > 0 || batchTriggeredPos.length > 0 ? "alert" : "emerald",
          depletedCount > 0 ? "Batch Depleted — Supplier Notified" : "Batch Stock Consumed",
          depletedCount > 0
            ? `Deducted ${data.totalDeducted} unit(s). Triggered ${depletedCount} supplier notification(s).${poExtra}`
            : `Deducted ${data.totalDeducted} unit(s) cleanly across ${data.newLogs?.length || 1} batch(es).${poExtra}`
        );
        return data;
      }
      return { ok: false, error: data?.error || "Batch consumption failed." };
    } catch {
      const out = consumeInventoryBatches({
        batches: erp.batches || [],
        inventory: state.inventory,
        suppliers: state.suppliers,
        existingNotifications: erp.supplierNotifications || [],
        processedTxIds: erp.processedBatchTxIds || [],
        ...payload,
        integrationStatus: {
          emailLive: Boolean(integrationStatus?.email?.connected),
          whatsappLive: Boolean(integrationStatus?.whatsapp?.connected)
        }
      });
      if (!out.ok) return out;
      setState((prev) => ({ ...prev, inventory: out.nextInventory }));
      setErp((prev) => {
        const autoRes = runAutoPoTriggerCheck(out.nextInventory, {
          ...prev,
          supplierNotifications: [...out.newNotifications, ...(prev.supplierNotifications || [])]
        });
        return {
          ...prev,
          batches: out.nextBatches,
          batchConsumptionLogs: [...out.newLogs, ...(prev.batchConsumptionLogs || [])],
          purchaseOrders: autoRes.nextPos,
          supplierNotifications: autoRes.nextSupplierNotifications,
          processedBatchTxIds: out.nextProcessedTxIds
        };
      });
      showToast(
        out.newNotifications.length > 0 ? "alert" : "emerald",
        out.newNotifications.length > 0 ? "Batch Depleted — Supplier Notified" : "Batch Stock Consumed",
        `Deducted ${out.totalDeducted} unit(s) locally.`
      );
      return out;
    }
  };

  const handleUpdateBatchRotationConfig = (nextConfig) => {
    setErp((prev) => ({
      ...prev,
      batchRotationConfig: { ...(prev.batchRotationConfig || {}), ...nextConfig }
    }));
    showToast(
      "emerald",
      `Rotation Mode: ${nextConfig.mode || "FEFO"}`,
      "Batch consumption priority order updated."
    );
  };

  const handleCreateSalesInvoiceFromOrder = async (order) => {
    await flushStateBeforeApiCall();
    try {
      const resp = await fetch("/api/sales-invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order?.id, orderNumber: order?.orderNumber, order })
      });
      const data = await resp.json();
      if (resp.ok && data?.ok) {
        setErp((prev) => ({
          ...prev,
          salesInvoices: Array.isArray(data.salesInvoices)
            ? data.salesInvoices
            : [data.invoice, ...(prev.salesInvoices || [])]
        }));
        showToast(
          "emerald",
          `Invoice ${data.invoice?.invoiceNumber} Created`,
          `Linked to #${order?.orderNumber} and synced to Sales Invoices & Pay.`
        );
        return data;
      }
      return { ok: false, error: data?.error || "Unable to create invoice." };
    } catch {
      const res = createLinkedSalesInvoiceFromOrder(
        order,
        erp.salesInvoices || [],
        erp.systemSettings?.taxRatePct ?? 16
      );
      if (!res.ok) return res;
      setErp((prev) => ({
        ...prev,
        salesInvoices: [res.invoice, ...(prev.salesInvoices || [])]
      }));
      showToast(
        "emerald",
        `Invoice ${res.invoice.invoiceNumber} Created (Local)`,
        `Linked to #${order?.orderNumber} and synced to Sales Invoices & Pay.`
      );
      return res;
    }
  };

  const handleResetDemoData = () => {
    const fresh = resetBiteFlowState();
    const freshErp = resetErpState();
    setState(fresh);
    setErp(freshErp);
    setCart([]);
    setHighlights({});
    setActiveModal(null);
    setVoiceUi((prev) => ({ ...prev, status: "idle", replyText: undefined, error: undefined }));
    fetch("/api/state/reset", { method: "POST" }).catch(() => {});
    showToast("emerald", "Demo Data Restored", "All 33 ERP screens and server storage reset cleanly.");
  };

  const alertCount = buildSystemAlerts({
    inventory: state.inventory,
    batches: erp.batches || [],
    purchaseOrders: erp.purchaseOrders || [],
    shifts: erp.shifts || [],
    invoices: erp.invoices || [],
    dismissedIds: erp.dismissedAlertIds || []
  }).length;

  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#1E1B18]">
      <TopModeSwitcher
        activeView={activeView}
        onSwitchView={handleSwitchView}
        alertCount={alertCount}
      />

      {activeView === "customer" && (
        <CustomerWebsite
          menu={state.menu}
          inventory={state.inventory}
          cart={cart}
          orders={state.orders}
          erp={erp}
          fulfillmentType={fulfillmentType}
          onChangeFulfillment={setFulfillmentType}
          onAddToCart={handleAddToCart}
          onUpdateCartQuantity={handleUpdateCartQuantity}
          onOpenCart={() => setIsCartOpen(true)}
          lastTrackedOrderId={lastTrackedOrderId}
          onCancelOrder={handleCancelCustomerOrder}
        />
      )}

      {activeView === "login" && (
        <LoginPortal onLoginSuccess={handleLoginSuccess} employees={erp.employees} />
      )}

      {activeView === "admin" && (
        <AdminDashboard
          activeTab={adminTab}
          onSelectTab={setAdminTab}
          menu={state.menu}
          orders={state.orders}
          inventory={state.inventory}
          purchases={state.purchases}
          wastageLogs={state.wastageLogs}
          suppliers={state.suppliers}
          erp={erp}
          adminUser={state.adminUser}
          integrationStatus={integrationStatus}
          isOffline={isOffline}
          offlineQueueCount={offlineQueueCount}
          onSyncOfflineQueue={handleSyncOfflineQueue}
          highlights={highlights}
          voiceUi={voiceUi}
          onToggleVoiceAudio={() => setVoiceUi((prev) => ({ ...prev, audioEnabled: !prev.audioEnabled }))}
          onDismissVoiceBanner={() =>
            setVoiceUi((prev) => ({ ...prev, status: "idle", replyText: undefined, error: undefined }))
          }
          onChangeOrderStatus={handleChangeOrderStatus}
          onDeleteOrder={(id) =>
            setState((prev) => ({ ...prev, orders: prev.orders.filter((o) => o.id !== id) }))
          }
          onDeleteSupplier={(id) =>
            setState((prev) => ({ ...prev, suppliers: prev.suppliers.filter((s) => s.id !== id) }))
          }
          onUpdateRecipe={(id, nextRecipe) => {
            setState((prev) => ({
              ...prev,
              menu: prev.menu.map((m) => (m.id === id ? { ...m, recipe: nextRecipe } : m))
            }));
            showToast("emerald", "Recipe BoM Updated", "Auto-deduction quantities saved.");
          }}
          onUpdateMenuPrice={(id, nextPrice) =>
            setState((prev) => ({
              ...prev,
              menu: prev.menu.map((m) => (m.id === id ? { ...m, pricePkr: Math.max(10, Math.round(nextPrice)) } : m))
            }))
          }
          onDeleteMenuItem={(id) =>
            setState((prev) => ({ ...prev, menu: prev.menu.filter((m) => m.id !== id) }))
          }
          onUpdateInventoryCost={(id, nextCost) => {
            const safe = Math.max(1, Math.round(nextCost));
            setState((prev) => ({
              ...prev,
              inventory: prev.inventory.map((i) =>
                i.id === id ? { ...i, unitCostEstimatePkr: safe, lastUpdated: new Date().toISOString() } : i
              )
            }));
            setErp((prev) => ({
              ...prev,
              planningMeta: prev.planningMeta?.[id]
                ? { ...prev.planningMeta, [id]: { ...prev.planningMeta[id], avgUnitCostPkr: safe } }
                : prev.planningMeta
            }));
          }}
          onDeleteInventoryItem={(id) =>
            setState((prev) => ({
              ...prev,
              inventory: prev.inventory.filter((i) => i.id !== id),
              menu: prev.menu.map((m) => ({
                ...m,
                recipe: m.recipe.filter((r) => r.inventoryItemId !== id)
              }))
            }))
          }
          onOpenModal={handleOpenModal}
          onRunVoiceCommand={handleRunVoiceCommand}
          onOpenLoginPortal={() => handleSwitchView("login")}
          onOpenStorefront={() => handleSwitchView("customer")}
          onSwitchStaffProfile={handleSwitchStaffProfile}
          onResetDemoData={handleResetDemoData}
          onCreatePosCheckoutOrder={handleCreatePosCheckoutOrder}
          onRecordInvoicePayment={handleRecordInvoicePayment}
          onImportRecipesRows={handleImportRecipesRows}
          onImportSalesOrdersRows={handleImportSalesOrdersRows}
          onImportJournalEntries={handleImportJournalEntries}
          onCloseShiftZReport={handleCloseShiftZReport}
          onOpenNewShift={handleOpenNewShift}
          onToggleWebMenuVisibility={(id) =>
            setErp((prev) => {
              const cur = prev.webMenuHiddenIds || [];
              return {
                ...prev,
                webMenuHiddenIds: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
              };
            })
          }
          onAddModifier={(m) =>
            setErp((prev) => ({
              ...prev,
              modifiers: [{ id: `mod-${Date.now()}`, active: true, ...m }, ...(prev.modifiers || [])]
            }))
          }
          onToggleModifier={(id) =>
            setErp((prev) => ({
              ...prev,
              modifiers: (prev.modifiers || []).map((m) =>
                m.id === id ? { ...m, active: m.active === false } : m
              )
            }))
          }
          onDeleteModifier={(id) =>
            setErp((prev) => ({
              ...prev,
              modifiers: (prev.modifiers || []).filter((m) => m.id !== id)
            }))
          }
          onAddDeliveryZone={(z) =>
            setErp((prev) => ({
              ...prev,
              deliveryZones: [{ id: `zone-${Date.now()}`, active: true, ...z }, ...(prev.deliveryZones || [])]
            }))
          }
          onToggleDeliveryZone={(id) =>
            setErp((prev) => ({
              ...prev,
              deliveryZones: (prev.deliveryZones || []).map((z) =>
                z.id === id ? { ...z, active: z.active === false } : z
              )
            }))
          }
          onDeleteDeliveryZone={(id) =>
            setErp((prev) => ({
              ...prev,
              deliveryZones: (prev.deliveryZones || []).filter((z) => z.id !== id)
            }))
          }
          onAddPickupSlot={(s) =>
            setErp((prev) => ({
              ...prev,
              pickupSlots: [{ id: `slot-${Date.now()}`, bookedCount: 0, active: true, ...s }, ...(prev.pickupSlots || [])]
            }))
          }
          onTogglePickupSlot={(id) =>
            setErp((prev) => ({
              ...prev,
              pickupSlots: (prev.pickupSlots || []).map((s) =>
                s.id === id ? { ...s, active: s.active === false } : s
              )
            }))
          }
          onAddPromoCode={(p) => {
            setErp((prev) => ({
              ...prev,
              promoCodes: [
                { id: `prm-${Date.now()}`, usedCount: 0, maxUses: 200, active: true, ...p },
                ...(prev.promoCodes || [])
              ]
            }));
            showToast("emerald", `Promo ${p.code} Active`, "Ready to redeem on Customer Storefront & POS.");
          }}
          onTogglePromoCode={(id) =>
            setErp((prev) => ({
              ...prev,
              promoCodes: (prev.promoCodes || []).map((p) =>
                p.id === id ? { ...p, active: p.active === false } : p
              )
            }))
          }
          onDeletePromoCode={(id) =>
            setErp((prev) => ({
              ...prev,
              promoCodes: (prev.promoCodes || []).filter((p) => p.id !== id)
            }))
          }
          onUpdateLoyaltySettings={(settings) =>
            setErp((prev) => ({ ...prev, loyaltySettings: settings }))
          }
          onAddSubAssembly={(sub) =>
            setErp((prev) => ({
              ...prev,
              subAssemblies: [{ id: `sub-${Date.now()}`, ...sub }, ...(prev.subAssemblies || [])]
            }))
          }
          onDeleteSubAssembly={(id) =>
            setErp((prev) => ({
              ...prev,
              subAssemblies: (prev.subAssemblies || []).filter((s) => s.id !== id)
            }))
          }
          onGenerateMrpConsolidatedPos={handleGenerateMrpConsolidatedPos}
          onUpdateFgInventory={handleUpdateFgInventory}
          onAddFgProductionPlan={handleAddFgProductionPlan}
          onToggleFgPlanStatus={handleToggleFgPlanStatus}
          onGenerateDraftPos={handleGenerateFgMrpDraftPos}
          onUpdateDraftPo={handleUpdateMrpDraftPo}
          onSubmitDraftPoForApproval={handleSubmitMrpDraftPo}
          onConvertDraftPoToOfficial={handleConvertMrpDraftPoToOfficial}
          onDeleteDraftPo={handleDeleteMrpDraftPo}
          onCreateProductionOrder={(input) => {
            const ing = state.inventory.find((i) => i.id === input.ingredientId);
            const unitCost =
              (ing && (erp.planningMeta[ing.id]?.avgUnitCostPkr ?? ing.unitCostEstimatePkr)) || 500;
            const orderNum = `PROD-${Date.now().toString().slice(-6)}`;
            setErp((prev) => ({
              ...prev,
              productionOrders: [
                {
                  id: `prod-${Date.now()}`,
                  orderNumber: orderNum,
                  finishedProductName: input.finishedProductName,
                  productType: "Semi-Finished Good",
                  bomVersion: "v2.2",
                  plannedQuantity: input.plannedQuantity,
                  acceptedQuantity: 0,
                  rejectedQuantity: 0,
                  unit: "units",
                  assignedEmployee: input.assignedEmployee,
                  storageLocation: "Kitchen Line",
                  plannedMaterialCostPkr: Math.round(input.plannedIngredientQty * unitCost),
                  actualMaterialCostPkr: Math.round(input.plannedIngredientQty * unitCost),
                  status: "Materials Reserved",
                  scheduledDate: new Date().toISOString().slice(0, 10),
                  ingredientId: input.ingredientId,
                  plannedIngredientQty: input.plannedIngredientQty,
                  actualIngredientQty: input.plannedIngredientQty
                },
                ...(prev.productionOrders || [])
              ]
            }));
            showToast("emerald", `${orderNum} Scheduled`, `${input.finishedProductName} queued.`);
          }}
          onCompleteProductionOrder={(orderId, acceptedQuantity, rejectedQuantity, actualIngredientQty, varianceReason) => {
            const prod = erp.productionOrders.find((p) => p.id === orderId);
            if (!prod) return;
            const ing = state.inventory.find((i) => i.id === prod.ingredientId);
            const unitCost =
              (ing && (erp.planningMeta[ing.id]?.avgUnitCostPkr ?? ing.unitCostEstimatePkr)) || 500;
            if (ing) {
              setState((prev) => ({
                ...prev,
                inventory: prev.inventory.map((i) =>
                  i.id === ing.id
                    ? { ...i, currentStock: Number(Math.max(0, i.currentStock - actualIngredientQty).toFixed(2)) }
                    : i
                )
              }));
            }
            setErp((prev) => ({
              ...prev,
              productionOrders: prev.productionOrders.map((p) =>
                p.id === orderId
                  ? {
                      ...p,
                      acceptedQuantity,
                      rejectedQuantity,
                      actualIngredientQty,
                      actualMaterialCostPkr: Math.round(actualIngredientQty * unitCost),
                      varianceReason,
                      status: "Completed"
                    }
                  : p
              )
            }));
            showToast("emerald", `${prod.orderNumber} Completed`, "Raw material backflushed cleanly.");
          }}
          onTransferLocationStock={handleTransferLocationStock}
          onUpdateRopRule={handleUpdateRopRule}
          onAddUomRule={(rule) =>
            setErp((prev) => ({
              ...prev,
              uomRules: [{ id: `uom-${Date.now()}`, ...rule }, ...(prev.uomRules || [])]
            }))
          }
          onDeleteUomRule={(id) =>
            setErp((prev) => ({
              ...prev,
              uomRules: (prev.uomRules || []).filter((r) => r.id !== id)
            }))
          }
          onAddBatch={(b) => {
            const today = new Date().toISOString().slice(0, 10);
            const invItem = state.inventory.find((i) => i.id === b.inventoryItemId);
            const qtyNum = Number(b.quantity) || 0;
            if (invItem && qtyNum > 0) {
              setState((prev) => ({
                ...prev,
                inventory: prev.inventory.map((i) =>
                  i.id === invItem.id
                    ? {
                        ...i,
                        currentStock: Number((Number(i.currentStock || 0) + qtyNum).toFixed(2)),
                        lastUpdated: new Date().toISOString()
                      }
                    : i
                )
              }));
            }
            setErp((prev) => ({
              ...prev,
              batches: [
                {
                  id: `bat-${Date.now()}`,
                  batchNumber: `BCH-${Date.now().toString().slice(-5)}`,
                  grnNumber: "MANUAL-LOT",
                  initialQuantity: qtyNum,
                  remainingQuantity: qtyNum,
                  receivedDate: today,
                  qualityStatus: "Active",
                  supplierId: invItem?.supplierId || "",
                  supplierName: invItem?.supplierName || "Primary Supplier",
                  ...b
                },
                ...(prev.batches || [])
              ]
            }));
            showToast("emerald", "Separate Batch Registered", `${qtyNum} ${b.unit} ${b.materialName} added as a distinct batch.`);
          }}
          onToggleBatchQuarantine={(batchId) =>
            setErp((prev) => ({
              ...prev,
              batches: prev.batches.map((b) =>
                b.id === batchId
                  ? { ...b, qualityStatus: b.qualityStatus === "Quarantined" ? "Active" : "Quarantined" }
                  : b
              )
            }))
          }
          onLogWastage={handleLogWastage}
          onPostStockTake={handlePostStockTake}
          onCreateDirectPo={handleCreateDirectPo}
          onUpdatePo={handleUpdatePo}
          onApproveDraftPo={handleApproveDraftPo}
          onDeletePo={handleDeletePo}
          onReceivePoGrn={handleReceivePoGrn}
          onSaveGrnDocument={handleSaveGrnDocument}
          onAddSupplierMapping={(m) =>
            setErp((prev) => ({
              ...prev,
              supplierMappings: [{ id: `smap-${Date.now()}`, ...m }, ...(prev.supplierMappings || [])]
            }))
          }
          onDeleteSupplierMapping={(id) =>
            setErp((prev) => ({
              ...prev,
              supplierMappings: (prev.supplierMappings || []).filter((m) => m.id !== id)
            }))
          }
          onTogglePreferredMapping={(id) =>
            setErp((prev) => ({
              ...prev,
              supplierMappings: (prev.supplierMappings || []).map((m) =>
                m.id === id ? { ...m, preferred: !m.preferred } : m
              )
            }))
          }
          onUpdateAutoPoConfig={(cfg) => setErp((prev) => ({ ...prev, autoPoConfig: cfg }))}
          onRunAutoPoScan={handleRunAutoPoScan}
          onCreateInvoice={handleCreateInvoice}
          onDeleteInvoice={(id) =>
            setErp((prev) => ({ ...prev, invoices: prev.invoices.filter((i) => i.id !== id) }))
          }
          onResolveInvoiceException={handleResolveInvoiceException}
          onRecordSupplierPayment={handleRecordSupplierPayment}
          onAddExpense={handleAddExpense}
          onAddPettyCashEntry={handleAddPettyCashEntry}
          onImportMaterialsCsv={(filename, rows, duplicatePolicy) => {
            const defaultSup = state.suppliers[0];
            setState((prev) => {
              const nextInv = [...prev.inventory];
              rows.forEach((row, idx) => {
                const existingIdx = nextInv.findIndex(
                  (i) => i.sku.toLowerCase() === String(row.sku).toLowerCase()
                );
                if (existingIdx >= 0 && duplicatePolicy === "Update") {
                  nextInv[existingIdx] = {
                    ...nextInv[existingIdx],
                    name: row.name,
                    currentStock: Number(row.stock) || 0,
                    reorderLevel: Number(row.reorderLevel) || 10,
                    unitCostEstimatePkr: Number(row.unitCost) || 350,
                    lastUpdated: new Date().toISOString()
                  };
                } else if (existingIdx < 0) {
                  nextInv.push({
                    id: `inv-csv-${Date.now()}-${idx}`,
                    sku: row.sku,
                    name: row.name,
                    currentStock: Number(row.stock) || 0,
                    unit: row.unit || "kg",
                    reorderLevel: Number(row.reorderLevel) || 10,
                    reorderQuantity: 20,
                    supplierId: defaultSup?.id || "sup-drygoods",
                    supplierName: defaultSup?.name || "Ravi Fine Flour & Dry Mills",
                    unitCostEstimatePkr: Number(row.unitCost) || 350,
                    lastUpdated: new Date().toISOString()
                  });
                }
              });
              return { ...prev, inventory: nextInv };
            });
            showToast("emerald", "CSV Imported", `Synced ${rows.length} SKU(s) from ${filename}.`);
          }}
          onPublishComboToMenu={handlePublishComboToMenu}
          onActivateMarketingPromo={(p) => {
            setErp((prev) => ({
              ...prev,
              promoCodes: [
                { id: `prm-${Date.now()}`, usedCount: 0, maxUses: 250, active: true, ...p },
                ...(prev.promoCodes || [])
              ]
            }));
            showToast("emerald", `Campaign Promo ${p.code} Activated!`, "Customers can redeem it right now.");
          }}
          onSaveAiCampaign={(c) =>
            setErp((prev) => ({
              ...prev,
              aiCampaigns: [
                { id: `camp-${Date.now()}`, createdAt: new Date().toISOString(), ...c },
                ...(prev.aiCampaigns || [])
              ]
            }))
          }
          onConvertRndToRecipe={handleConvertRndToRecipe}
          onToggleEmployeeClock={(empId) =>
            setErp((prev) => ({
              ...prev,
              employees: (prev.employees || []).map((e) =>
                e.id === empId
                  ? {
                      ...e,
                      status: e.status === "Clocked In" ? "Clocked Out" : "Clocked In",
                      clockInTime:
                        e.status === "Clocked In"
                          ? undefined
                          : new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                    }
                  : e
              )
            }))
          }
          onAddEmployee={(emp) => {
            setErp((prev) => ({
              ...prev,
              employees: [
                ...(prev.employees || []),
                { id: `emp-${Date.now()}`, status: "Clocked Out", ...emp }
              ]
            }));
            showToast("emerald", "Staff Member Added", `${emp.name} (${emp.role}) PIN ${emp.pin} ready.`);
          }}
          onUpdateEmployeePin={(empId, nextPin) =>
            setErp((prev) => ({
              ...prev,
              employees: (prev.employees || []).map((e) =>
                e.id === empId ? { ...e, pin: nextPin } : e
              )
            }))
          }
          onDeleteEmployee={(empId) =>
            setErp((prev) => ({
              ...prev,
              employees: (prev.employees || []).filter((e) => e.id !== empId)
            }))
          }
          onUpdateSystemSettings={(nextSettings) =>
            setErp((prev) => ({ ...prev, systemSettings: nextSettings }))
          }
          onUpdateRolePermissions={(nextRolePermissions) => {
            setErp((prev) => ({ ...prev, rolePermissions: nextRolePermissions }));
            showToast("emerald", "Role Permissions Updated", "Dynamic screen access rules saved.");
          }}
          onDismissAlert={(alertId) =>
            setErp((prev) => ({
              ...prev,
              dismissedAlertIds: [...new Set([...(prev.dismissedAlertIds || []), alertId])]
            }))
          }
          onCreateNewRecipe={handleCreateNewRecipe}
          onImportSuppliersCsv={handleImportSuppliersCsv}
          onAddMaterialEntry={handleAddMaterialEntry}
          onImportMaterialsCsvFile={handleImportMaterialsCsvFile}
          onDeleteMaterialEntry={handleDeleteMaterialEntry}
          onConsumeInventoryBatch={handleConsumeInventoryBatch}
          onUpdateBatchRotationConfig={handleUpdateBatchRotationConfig}
          onCreateSalesInvoiceFromOrder={handleCreateSalesInvoiceFromOrder}
          onInspectOrderDeduction={handleInspectOrderDeduction}
          focusedSupplierId={focusedSupplierId}
          onClearFocusedSupplier={() => setFocusedSupplierId(null)}
        />
      )}

      {activeView === "admin" && (
        <InventoryDeductionModal
          report={deductionAlertReport}
          onClose={() => setDeductionAlertReport(null)}
          onNavigateToSupplier={handleNavigateToSupplierFromDeduction}
        />
      )}

      <CartDrawer
        isOpen={isCartOpen}
        cart={cart}
        orders={state.orders}
        erp={erp}
        integrationStatus={integrationStatus}
        fulfillmentType={fulfillmentType}
        onChangeFulfillment={setFulfillmentType}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onPlaceOrder={handlePlaceWebsiteOrder}
        onCancelOrder={handleCancelCustomerOrder}
        onViewAdminOrders={() => {
          setAdminTab("web-tracker-admin");
          handleSwitchView("admin");
        }}
      />

      <HybridModals
        activeModal={activeModal}
        prefill={modalPrefill}
        menu={state.menu}
        inventory={state.inventory}
        suppliers={state.suppliers}
        onClose={() => {
          setActiveModal(null);
          setModalPrefill(null);
        }}
        onCreatePosOrder={handleCreatePosOrder}
        onRecordPurchase={handleRecordPurchase}
        onLogWastage={handleLogWastage}
        onAddMenuItem={(input) => {
          setState((prev) => ({ ...prev, menu: addMenuItemRecord(prev.menu, input, prev.inventory) }));
          showToast("emerald", "New Dish Published", `"${input.name}" is now live.`);
        }}
        onAddInventoryItem={(input) => {
          const nextInv = addInventoryItemRecord(state.inventory, state.suppliers, input);
          const created = nextInv[0];
          setState((prev) => ({ ...prev, inventory: nextInv }));
          let triggeredPo = null;
          if (created) {
            const isAutoPo = isAutomaticProcurementType(created.procurementType);
            const lead = Math.max(1, Number(created.leadDays) || 2);
            const avgDaily = Math.max(1, Number((created.reorderLevel / (lead * 1.25)).toFixed(2)));
            const nowIso = new Date().toISOString();
            setErp((prev) => {
              const nextPlanningMeta = {
                ...(prev.planningMeta || {}),
                [created.id]: {
                  inventoryItemId: created.id,
                  avgUnitCostPkr: created.unitCostEstimatePkr,
                  avgDailyConsumption: avgDaily,
                  planningLeadTimeDays: lead,
                  safetyBufferValue: 1.25,
                  safetyStock: Math.round(created.reorderLevel * 0.4),
                  reorderPointOverride: created.reorderLevel,
                  moq: created.reorderQuantity,
                  reservedStock: 0,
                  blockedStock: 0,
                  procurementType: created.procurementType,
                  autoPoSupplierId: created.supplierId || "",
                  autoPoSupplierName: created.supplierName || "",
                  storageLocation: "Dry Store",
                  locationBreakdown: { "Dry Store": created.currentStock, "Cold Storage": 0, "Kitchen Line": 0 }
                }
              };
              const nextSupplierMappings = created.supplierId
                ? [
                    {
                      id: `smap-${Date.now()}`,
                      inventoryItemId: created.id,
                      supplierId: created.supplierId,
                      contractedPricePkr: created.unitCostEstimatePkr,
                      leadTimeDays: lead,
                      moq: created.reorderQuantity,
                      preferred: true
                    },
                    ...(prev.supplierMappings || [])
                  ]
                : prev.supplierMappings || [];
              const nextAutoPoConfig = {
                enabled: true,
                mode: "draft_approval",
                dispatchWhatsApp: true,
                ...(prev.autoPoConfig || {}),
                applyMode: "per-material",
                perMaterialModes: {
                  ...(prev.autoPoConfig?.perMaterialModes || {}),
                  [created.id]: isAutoPo ? "full_auto_dispatch" : "draft_approval"
                }
              };
              const trig = evaluateAutoPoTriggers({
                inventory: [created],
                planningMeta: nextPlanningMeta,
                purchaseOrders: prev.purchaseOrders || [],
                suppliers: state.suppliers,
                supplierMappings: nextSupplierMappings,
                autoPoConfig: nextAutoPoConfig,
                nowIso
              });
              triggeredPo = trig.createdPos?.[0] || null;
              return {
                ...prev,
                planningMeta: nextPlanningMeta,
                supplierMappings: nextSupplierMappings,
                purchaseOrders: [...(trig.createdPos || []), ...(prev.purchaseOrders || [])],
                supplierNotifications: [
                  ...(trig.dispatchNotifications || []),
                  ...(prev.supplierNotifications || [])
                ],
                autoPoConfig: {
                  ...nextAutoPoConfig,
                  lastRunAt: trig.createdPos?.length ? nowIso : nextAutoPoConfig.lastRunAt,
                  executionLog: trig.createdPos?.length
                    ? [
                        ...trig.createdPos.map((p) => ({
                          id: `log-${Date.now()}-${p.id}`,
                          poNumber: p.poNumber,
                          summary: `${p.materialName} (${p.orderedQuantity} ${p.unit}) → ${p.supplierName} [${p.status}]`,
                          timestamp: nowIso
                        })),
                        ...(nextAutoPoConfig.executionLog || [])
                      ].slice(0, 25)
                    : nextAutoPoConfig.executionLog || []
                }
              };
            });
          }
          showToast(
            "emerald",
            triggeredPo
              ? triggeredPo.autoDispatched
                ? `Material Saved & Auto-PO ${triggeredPo.poNumber} Sent`
                : `Material Saved & Draft PO ${triggeredPo.poNumber} Created`
              : "Material Created & Synced",
            triggeredPo
              ? triggeredPo.autoDispatched
                ? `${input.sku} · ${input.name} hit ROP → Dispatched to ${triggeredPo.supplierName} via WhatsApp / Email.`
                : `${input.sku} · ${input.name} hit ROP → Draft PO created for ${triggeredPo.supplierName} (not auto-sent).`
              : `${input.sku} · ${input.name} (${input.procurementType || "Draft Purchasing (Draft PO)"}) saved.`
          );
        }}
        onAddSupplier={(input) => {
          setState((prev) => ({ ...prev, suppliers: addSupplierRecord(prev.suppliers, input) }));
          showToast("emerald", "Supplier Added", `${input.name} ready for Direct POs & WhatsApp.`);
        }}
        onSwitchModal={(nextModal, nextPrefill) => {
          setModalPrefill(nextPrefill ?? null);
          setActiveModal(nextModal);
        }}
        onVoicePhraseInsideModal={handleRunVoiceCommand}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border px-4 py-3.5 shadow-xl animate-toast-in flex items-start gap-3 ${
            toast.tone === "alert"
              ? "bg-[#FEF9C3] border-[#F59E0B]/60 text-[#1E1B18]"
              : "bg-white border-[#25D366]/50 text-[#14532D]"
          }`}
        >
          {toast.tone === "alert" ? (
            <AlertTriangle className="h-5 w-5 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-5 w-5 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold leading-snug">{toast.title}</p>
            <p className="text-xs mt-0.5 opacity-85 leading-snug">{toast.detail}</p>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  setToast(null);
                }}
                className="mt-2 inline-flex items-center rounded-lg bg-[#1E1B18] px-2.5 py-1 text-[11px] font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
              >
                {toast.actionLabel}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-current opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export { App as default };
