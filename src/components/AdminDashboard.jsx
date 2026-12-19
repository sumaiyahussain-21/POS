import { useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Bell,
  Boxes,
  Calculator,
  ChefHat,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Cpu,
  FileText,
  Gift,
  KeyRound,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  Mic,
  MicOff,
  Monitor,
  PackageCheck,
  PackagePlus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wallet,
  X
} from "lucide-react";
import { buildSystemAlerts, canRoleAccessModule, getPendingDraftPurchasesSummary } from "../utils/erpExtensions";
import { useVoiceRecognition } from "../utils/voiceSpeech";
import { BrandLogo } from "./BrandLogo";
import { CommandDashboardTab } from "./admin/CommandDashboardTab";
import { LiveOrdersTab } from "./admin/LiveOrdersTab";
import { InventoryTab } from "./admin/InventoryTab";
import { SuppliersHubTab } from "./admin/SuppliersHubTab";
import { MenuRecipesTab } from "./admin/MenuRecipesTab";
import { ProductionMrpTab } from "./admin/ProductionMrpTab";
import { PosSalesModule } from "./admin/PosSalesModule";
import { KdsModule } from "./admin/KdsModule";
import { EcommerceAdminModule } from "./admin/EcommerceAdminModule";
import { InventoryExtendedModule } from "./admin/InventoryExtendedModule";
import { MaterialCreationTab } from "./admin/MaterialCreationTab";
import { PurchasingModule } from "./admin/PurchasingModule";
import { FinanceAccountingModule } from "./admin/FinanceAccountingModule";
import { AiGrowthModule } from "./admin/AiGrowthModule";
import { SystemAdminModule } from "./admin/SystemAdminModule";

function AdminDashboard({
  activeTab,
  onSelectTab,
  menu,
  orders,
  inventory,
  purchases,
  wastageLogs,
  suppliers,
  erp,
  adminUser,
  integrationStatus,
  isOffline,
  offlineQueueCount,
  onSyncOfflineQueue,
  highlights,
  voiceUi,
  onToggleVoiceAudio,
  onDismissVoiceBanner,
  onChangeOrderStatus,
  onDeleteOrder,
  onDeleteSupplier,
  onUpdateRecipe,
  onUpdateMenuPrice,
  onDeleteMenuItem,
  onUpdateInventoryCost,
  onDeleteInventoryItem,
  onOpenModal,
  onRunVoiceCommand,
  onOpenLoginPortal,
  onOpenStorefront,
  onSwitchStaffProfile,
  onResetDemoData,
  // Extended ERP Handlers
  onCreatePosCheckoutOrder,
  onRecordInvoicePayment,
  onCloseShiftZReport,
  onOpenNewShift,
  onToggleWebMenuVisibility,
  onAddModifier,
  onToggleModifier,
  onDeleteModifier,
  onAddDeliveryZone,
  onToggleDeliveryZone,
  onDeleteDeliveryZone,
  onAddPickupSlot,
  onTogglePickupSlot,
  onAddPromoCode,
  onTogglePromoCode,
  onDeletePromoCode,
  onUpdateLoyaltySettings,
  onAddSubAssembly,
  onDeleteSubAssembly,
  onGenerateMrpConsolidatedPos,
  onGenerateMrpPrs,
  onCreateProductionOrder,
  onCompleteProductionOrder,
  onTransferLocationStock,
  onUpdateRopRule,
  onAddUomRule,
  onDeleteUomRule,
  onAddBatch,
  onToggleBatchQuarantine,
  onLogWastage,
  onPostStockTake,
  onCreateDirectPo,
  onUpdatePo,
  onApproveDraftPo,
  onDeletePo,
  onReceivePoGrn,
  onSaveGrnDocument,
  onAddSupplierMapping,
  onDeleteSupplierMapping,
  onTogglePreferredMapping,
  onUpdateAutoPoConfig,
  onRunAutoPoScan,
  onCreateInvoice,
  onDeleteInvoice,
  onResolveInvoiceException,
  onRecordSupplierPayment,
  onAddExpense,
  onAddPettyCashEntry,
  onImportMaterialsCsv,
  onPublishComboToMenu,
  onActivateMarketingPromo,
  onSaveAiCampaign,
  onConvertRndToRecipe,
  onToggleEmployeeClock,
  onAddEmployee,
  onUpdateEmployeePin,
  onDeleteEmployee,
  onUpdateSystemSettings,
  onUpdateRolePermissions,
  onDismissAlert,
  // New Master Enhancement Handlers
  onCreateNewRecipe,
  onImportRecipesRows,
  onImportSalesOrdersRows,
  onImportJournalEntries,
  onImportSuppliersCsv,
  onAddMaterialEntry,
  onImportMaterialsCsvFile,
  onDeleteMaterialEntry,
  onConsumeInventoryBatch,
  onUpdateBatchRotationConfig,
  onCreateSalesInvoiceFromOrder,
  onInspectOrderDeduction,
  focusedSupplierId,
  onClearFocusedSupplier,
  // FG-Based MRP Handlers
  onUpdateFgInventory,
  onAddFgProductionPlan,
  onToggleFgPlanStatus,
  onGenerateDraftPos,
  onUpdateDraftPo,
  onSubmitDraftPoForApproval,
  onConvertDraftPoToOfficial,
  onDeleteDraftPo
}) {
  const [commandInput, setCommandInput] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState(() => ({
    dashboard: true,
    pos: true,
    ecommerce: false,
    kitchen: true,
    inventory: true,
    purchasing: false,
    finance: false,
    ai: false,
    admin: false
  }));
  const [showPinSwitcher, setShowPinSwitcher] = useState(false);
  const [pinEntry, setPinEntry] = useState("");
  const [pinErr, setPinErr] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const { isListening, unsupportedMessage, startListening } = useVoiceRecognition((transcript) => {
    setCommandInput(transcript);
    onRunVoiceCommand(transcript);
  });

  const activeAlerts = useMemo(
    () =>
      buildSystemAlerts({
        inventory,
        batches: erp.batches || [],
        purchaseOrders: erp.purchaseOrders || [],
        shifts: erp.shifts || [],
        invoices: erp.invoices || [],
        dismissedIds: erp.dismissedAlertIds || []
      }),
    [inventory, erp.batches, erp.purchaseOrders, erp.shifts, erp.invoices, erp.dismissedAlertIds]
  );

  const pendingPoApprovals = (erp.purchaseOrders || []).filter(
    (p) => p.status === "Draft" || p.status === "Draft (Pending Approval)"
  ).length;
  const [draftBannerDismissed, setDraftBannerDismissed] = useState(false);
  const pendingDraftSummary = useMemo(
    () => getPendingDraftPurchasesSummary(erp),
    [erp]
  );
  const draftPurchaseBanner =
    pendingDraftSummary.totalCount > 0 && !draftBannerDismissed ? (
      <div
        role="alert"
        data-testid="draft-purchase-notification-banner"
        className="mb-4 rounded-2xl border-2 border-[#F59E0B] bg-[#FEF9C3] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <Bell className="h-5 w-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0 text-xs">
            <p className="font-display text-sm font-extrabold text-[#1E1B18]">
              {pendingDraftSummary.totalCount} Item{pendingDraftSummary.totalCount === 1 ? "" : "s"} Pending in Draft Purchase
            </p>
            <p className="text-[#574E42] mt-0.5">
              Action required: {pendingDraftSummary.poCount} Draft PO{pendingDraftSummary.poCount === 1 ? "" : "s"}
              {pendingDraftSummary.mrpDraftPoCount > 0
                ? ` and ${pendingDraftSummary.mrpDraftPoCount} MRP Draft PO${pendingDraftSummary.mrpDraftPoCount === 1 ? "" : "s"}`
                : ""}{" "}
              waiting for review
              {pendingDraftSummary.previewItems.length > 0
                ? ` (${pendingDraftSummary.previewItems.join(" · ")})`
                : ""}.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="draft-purchase-review-btn"
            onClick={() => onSelectTab("purchase-orders")}
            className="rounded-xl bg-[#1E1B18] hover:bg-[#332E29] px-3.5 py-2 text-xs font-bold text-[#FDE047] cursor-pointer whitespace-nowrap"
          >
            Review Draft Purchases
          </button>
          <button
            type="button"
            aria-label="Dismiss draft purchase notification"
            onClick={() => setDraftBannerDismissed(true)}
            className="rounded-lg p-1.5 text-[#574E42] hover:bg-[#FDE047]/40 hover:text-[#1E1B18] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    ) : null;
  const activeKdsCount = orders.filter((o) => o.status !== "Delivered" && o.status !== "Cancelled").length;
  const userRole = adminUser?.role || "Owner/Admin";

  // Cleanly organized 9 logical ERP sections (preserving all 33 screens + Material Creation)
  const navGroups = useMemo(
    () => [
      {
        key: "dashboard",
        heading: "Overview",
        icon: LayoutGrid,
        items: [
          { id: "dashboard", label: "Executive Dashboard", icon: LayoutGrid },
          { id: "staff-pin-switch", label: "Staff PIN Switcher", icon: KeyRound, action: "pin" }
        ]
      },
      {
        key: "pos",
        heading: "POS & Sales",
        icon: ShoppingCart,
        items: [
          { id: "pos-terminal", label: "POS Checkout Terminal", icon: ShoppingCart },
          {
            id: "orders",
            label: "Omnichannel Queue",
            icon: ClipboardList,
            badge: activeKdsCount > 0 ? String(activeKdsCount) : undefined
          },
          { id: "sales-ledger", label: "All Sales Orders", icon: FileText },
          { id: "sales-invoices", label: "Sales Invoices & Pay", icon: Receipt },
          { id: "shift-zreport", label: "Shift Closing & Z-Report", icon: Lock }
        ]
      },
      {
        key: "ecommerce",
        heading: "Online Storefront",
        icon: Store,
        items: [
          { id: "storefront-link", label: "Online Storefront", icon: Store, action: "storefront" },
          { id: "web-tracker-admin", label: "Web Checkout & Tracker", icon: PackageCheck },
          { id: "web-menu-setup", label: "Web Menu & Modifiers", icon: SlidersHorizontal },
          { id: "delivery-zones", label: "Delivery Zones & Slots", icon: MapPin },
          { id: "loyalty-promos", label: "Loyalty & Promo Codes", icon: Gift }
        ]
      },
      {
        key: "kitchen",
        heading: "Kitchen & Production",
        icon: UtensilsCrossed,
        items: [
          {
            id: "kds",
            label: "Kitchen Display (KDS)",
            icon: Monitor,
            badge: activeKdsCount > 0 ? String(activeKdsCount) : undefined
          },
          { id: "menu", label: "Recipes & BoM", icon: UtensilsCrossed },
          { id: "production", label: "FG-Based MRP Planner", icon: Cpu }
        ]
      },
      {
        key: "inventory",
        heading: "Inventory Control",
        icon: Boxes,
        items: [
          { id: "inventory", label: "Stock Master & Locations", icon: Boxes },
          { id: "material-creation", label: "Material Creation", icon: PackagePlus },
          { id: "rop-uom", label: "ROP & UoM Rules", icon: Calculator },
          { id: "batch-expiry", label: "Batch & Expiry (FEFO)", icon: Layers },
          { id: "wastage-log", label: "Wastage & Scrap Log", icon: Trash2 },
          { id: "stock-take", label: "Physical Stock-Take", icon: ClipboardCheck }
        ]
      },
      {
        key: "purchasing",
        heading: "Purchasing & Vendors",
        icon: RefreshCw,
        items: [
          {
            id: "purchase-orders",
            label: "Purchase Orders (PO)",
            icon: RefreshCw,
            badge: pendingPoApprovals > 0 ? `${pendingPoApprovals} draft` : undefined
          },
          { id: "grn-receiving", label: "Goods Receipt (GRN)", icon: PackageCheck },
          { id: "suppliers", label: "Suppliers & Mapping", icon: Users },
          { id: "auto-po-rules", label: "Auto-PO Automation", icon: Settings2 }
        ]
      },
      {
        key: "finance",
        heading: "Finance & Accounts",
        icon: Wallet,
        items: [
          { id: "supplier-bills", label: "Supplier Bills & AP", icon: FileText },
          { id: "expenses-petty-cash", label: "Expenses & Petty Cash", icon: Wallet },
          { id: "pnl-food-cost", label: "P&L & Food Cost", icon: BarChart3 }
        ]
      },
      {
        key: "ai",
        heading: "AI Growth & R&D",
        icon: Sparkles,
        items: [
          { id: "ai-sales", label: "AI Sales & Combos", icon: TrendingUp },
          { id: "ai-marketing", label: "AI Marketing Studio", icon: Megaphone },
          { id: "ai-menu-rnd", label: "AI Seasonal Menu R&D", icon: ChefHat }
        ]
      },
      {
        key: "admin",
        heading: "Administration",
        icon: ShieldCheck,
        items: [
          { id: "staff-roles", label: "Staff Roles & PINs", icon: ShieldCheck },
          { id: "hardware-tax", label: "Hardware, Printers & Tax", icon: Printer },
          {
            id: "alert-center",
            label: "Notification Center",
            icon: Bell,
            badge: activeAlerts.length > 0 ? String(activeAlerts.length) : undefined
          }
        ]
      }
    ],
    [activeKdsCount, pendingPoApprovals, activeAlerts.length]
  );

  // Determine which module key activeTab belongs to for RBAC guard
  const activeGroupKey = useMemo(() => {
    for (const g of navGroups) {
      if (g.items.some((it) => it.id === activeTab)) return g.key;
    }
    return "dashboard";
  }, [navGroups, activeTab]);

  const hasAccessToActive = canRoleAccessModule(userRole, activeGroupKey, erp.rolePermissions);

  const toggleGroup = (key) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSelectNavItem = (item, groupKey) => {
    setMobileNavOpen(false);
    if (item.action === "pin") {
      setShowPinSwitcher(true);
      setPinEntry("");
      setPinErr(null);
      return;
    }
    if (item.action === "storefront") {
      onOpenStorefront();
      return;
    }
    setExpandedGroups((prev) => ({ ...prev, [groupKey]: true }));
    onSelectTab(item.id);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const handleCommandSubmit = (e) => {
    e.preventDefault();
    if (!commandInput.trim()) return;
    onRunVoiceCommand(commandInput.trim());
    setCommandInput("");
  };

  const handleVerifyInlinePin = (e) => {
    e.preventDefault();
    const match = (erp.employees || []).find((emp) => String(emp.pin) === pinEntry.trim());
    if (!match) {
      setPinErr("No staff member matched that 4-digit PIN.");
      return;
    }
    onSwitchStaffProfile({
      id: match.id,
      name: match.name,
      email: match.email || `${match.name.toLowerCase().replace(/\s+/g, ".")}@biteflow.pk`,
      role: match.role
    });
    setShowPinSwitcher(false);
    setPinEntry("");
    setPinErr(null);
  };

  const renderSidebarNav = () => (
    <nav
      aria-label="Restaurant ERP Navigation"
      data-testid="admin-sidebar-nav"
      className="flex-1 overflow-y-auto sidebar-scroll px-3 py-2.5 space-y-2"
    >
      {navGroups.map((group) => {
        const allowed = canRoleAccessModule(userRole, group.key, erp.rolePermissions);
        const isOpen = expandedGroups[group.key] || activeGroupKey === group.key;
        const GroupIcon = group.icon;
        const hasActiveChild = group.items.some((it) => it.id === activeTab);

        return (
          <div
            key={group.key}
            className="rounded-xl transition-colors"
            data-testid={`nav-group-${group.key}`}
          >
            <button
              type="button"
              onClick={() => toggleGroup(group.key)}
              aria-expanded={isOpen}
              data-testid={`nav-group-toggle-${group.key}`}
              className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-[11px] font-extrabold uppercase tracking-[0.07em] transition-colors cursor-pointer ${
                hasActiveChild
                  ? "text-[#1E1B18] bg-[#E6DAC4]/65"
                  : "text-[#6D6252] hover:text-[#1E1B18] hover:bg-[#E6DAC4]/40"
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <GroupIcon className="h-3.5 w-3.5 shrink-0 text-[#8A7B64]" aria-hidden="true" />
                <span className="truncate">{group.heading}</span>
                {!allowed && <Lock className="h-3 w-3 text-[#A89F91] shrink-0" />}
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                {!isOpen && (
                  <span className="text-[10px] font-mono font-semibold text-[#8A7B64]">
                    {group.items.length}
                  </span>
                )}
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 text-[#7A6F5D]" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-[#7A6F5D]" />
                )}
              </span>
            </button>

            {isOpen && (
              <div className="mt-1 ml-2 pl-2.5 border-l border-[#DDD0BA] space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`nav-${item.id}`}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => handleSelectNavItem(item, group.key)}
                      className={`group w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-[12.5px] font-semibold transition-all duration-150 cursor-pointer ${
                        isActive
                          ? "bg-[#1E1B18] text-[#FDE047] shadow-xs"
                          : allowed
                            ? "text-[#433B31] hover:bg-[#E5D9C3]/80 hover:text-[#1E1B18]"
                            : "text-[#9A9081] hover:bg-[#E4D8C1]/40"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 transition-colors ${
                            isActive
                              ? "text-[#FDE047]"
                              : allowed
                                ? "text-[#6D6252] group-hover:text-[#1E1B18]"
                                : "text-[#9A9081]"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-bold shrink-0 ${
                            isActive
                              ? "bg-[#FDE047]/15 text-[#FDE047]"
                              : "bg-white/90 border border-[#E2D8C7] text-[#1E1B18]"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );

  const renderSidebarFooter = () => (
    <div className="p-3 space-y-2 border-t border-[#E2D8C7] bg-[#EAE2D4]/70 shrink-0">
      <div className="rounded-2xl bg-white border border-[#E7E0D5] px-3 py-2.5 flex items-center justify-between gap-2 shadow-[0_4px_14px_rgba(62,48,20,0.05)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 shrink-0 rounded-full overflow-hidden border border-[#E2D8C7] bg-[#F5EFE2]">
            <img
              src="/assets/avatar-admin-user.webp"
              alt="Staff profile portrait"
              width={36}
              height={36}
              loading="eager"
              decoding="sync"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover scale-115"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-bold text-[#1E1B18] truncate leading-tight">
              {adminUser?.name ?? "Basit"}
            </p>
            <p className="text-[11px] text-[#7A6F5D] truncate">{userRole}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setShowPinSwitcher(true);
            }}
            title="Switch Staff via PIN"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#FEF9C3] text-[#B45309] hover:bg-[#FAF6EC] cursor-pointer"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenLoginPortal}
            title="Full Login Portal"
            aria-label="Open full login portal"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5EFE2] text-[#6A5F4E] hover:bg-[#EAE0CC] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          setMobileNavOpen(false);
          setConfirmReset(true);
        }}
        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DDD2BE] bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#574E42] transition-colors hover:bg-white hover:text-[#1E1B18] cursor-pointer"
      >
        <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Reset Demo Data</span>
      </button>
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-44px)] bg-kitchen-doodle text-[#1E1B18] flex flex-col lg:flex-row">
      {/* Mobile / Tablet Compact Top Bar with Drawer Toggle */}
      <div className="lg:hidden sticky top-11 z-40 flex items-center justify-between px-4 py-3 bg-kitchen-doodle-sidebar border-b border-[#E2D8C7]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            data-testid="mobile-sidebar-toggle"
            aria-label="Open navigation menu"
            onClick={() => setMobileNavOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-[#DDD1B8] text-[#1E1B18] shadow-2xs cursor-pointer"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>
          <BrandLogo compact />
        </div>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          aria-label="Reset demo data"
          className="inline-flex items-center gap-1 rounded-lg bg-white/90 border border-[#DDD1B8] px-2.5 py-1.5 text-xs font-semibold text-[#574E42] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#1E1B18]/45 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-[285px] max-w-[84vw] h-full bg-kitchen-doodle-sidebar border-r border-[#E2D8C7] flex flex-col shadow-2xl">
            <div className="px-4 py-3.5 border-b border-[#E2D8C7] flex items-center justify-between shrink-0">
              <BrandLogo compact />
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/80 text-[#574E42] hover:text-[#1E1B18] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarNav()}
            {renderSidebarFooter()}
          </aside>
        </div>
      )}

      {/* Desktop Sticky Full-Height Vertically Scrollable Sidebar */}
      <aside
        data-testid="admin-desktop-sidebar"
        className="hidden lg:flex lg:flex-col lg:w-[272px] shrink-0 lg:sticky lg:top-11 lg:h-[calc(100vh-44px)] bg-kitchen-doodle-sidebar border-r border-[#E2D8C7]"
      >
        <div className="px-5 py-4 border-b border-[#E2D8C7]/80 flex items-center justify-between shrink-0">
          <BrandLogo compact />
        </div>
        {renderSidebarNav()}
        {renderSidebarFooter()}
      </aside>

      {/* Right Column: Top Gemini Voice Bar + 33-Screen Router Canvas */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-11 z-30 bg-[#F7F4EF]/95 backdrop-blur-md border-b border-[#E7E0D5] px-4 sm:px-6 lg:px-7 py-3">
          <div className="max-w-[1220px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <form
              onSubmit={handleCommandSubmit}
              className="flex-1 max-w-[560px] flex items-center gap-2 rounded-full bg-[#ECE6D9] border border-[#DDD4C1] pl-4 pr-1.5 py-1.5 focus-within:border-[#F59E0B] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#FDE047]/60 transition-all"
            >
              <Search className="h-4 w-4 text-[#786E5E] shrink-0" aria-hidden="true" />
              <input
                type="text"
                autoComplete="off"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                aria-label="Ask AI or hold Mic to receive stock, call, or order"
                placeholder="Ask Chef BiteFlow AI (e.g. open KDS, check low stock, receive chicken)..."
                className="w-full min-w-0 truncate bg-transparent pr-1 text-xs sm:text-sm text-[#1E1B18] placeholder:text-[#786E5E] focus:outline-none"
              />
              <button
                type="button"
                onClick={onToggleVoiceAudio}
                title={voiceUi.audioEnabled ? "Mute Gemini voice audio" : "Enable Gemini voice audio"}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/75 text-[#574E42] hover:bg-white cursor-pointer shrink-0"
              >
                {voiceUi.audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={startListening}
                aria-label={isListening ? "Stop voice listening" : "Start voice command"}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer shrink-0 ${
                  isListening
                    ? "bg-red-600 text-white animate-low-stock-pulse"
                    : "bg-[#E1D8C5] text-[#4B4338] hover:bg-[#1E1B18] hover:text-[#FDE047]"
                }`}
              >
                {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              </button>
              {commandInput.trim().length > 0 && (
                <button
                  type="submit"
                  disabled={voiceUi.status === "thinking"}
                  className="rounded-full bg-[#1E1B18] px-3 py-1 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer shrink-0 disabled:opacity-60"
                >
                  {voiceUi.status === "thinking" ? "..." : "Ask"}
                </button>
              )}
            </form>

            <div className="flex items-center justify-end gap-2.5 shrink-0">
              <div className="hidden md:flex items-center -space-x-2" aria-label="Active kitchen crew">
                {["/assets/avatar-crew-1.webp", "/assets/avatar-crew-2.webp", "/assets/avatar-crew-3.webp"].map(
                  (src, idx) => (
                    <span
                      key={idx}
                      className="h-8 w-8 rounded-full overflow-hidden border-2 border-[#F7F4EF] shadow-2xs bg-[#EFE9DF]"
                    >
                      <img
                        src={src}
                        alt={`Staff member ${idx + 1}`}
                        width={32}
                        height={32}
                        loading="eager"
                        decoding="sync"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover scale-115"
                      />
                    </span>
                  )
                )}
              </div>

              <button
                type="button"
                onClick={() => onSelectTab("alert-center")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5C158] hover:bg-[#D9B140] border border-[#D4AE40] px-3.5 py-2 text-xs font-bold text-[#1E1B18] shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5 fill-[#1E1B18] shrink-0" aria-hidden="true" />
                <span className="font-mono tabular-nums">
                  {activeAlerts.length} {activeAlerts.length === 1 ? "Alert" : "Alerts"}
                </span>
              </button>
            </div>
          </div>

          {(isListening || unsupportedMessage || voiceUi.status !== "idle") && (
            <div className="max-w-[1220px] mt-2.5">
              {isListening && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-semibold text-[#B91C1C]">
                  Listening via browser microphone... speak your command for Chef BiteFlow Voice Agent.
                </div>
              )}
              {unsupportedMessage && !isListening && (
                <div className="rounded-xl bg-[#FEF9C3] border border-[#F59E0B]/40 px-3.5 py-2 text-xs text-[#B45309]">
                  {unsupportedMessage}
                </div>
              )}
              {voiceUi.status !== "idle" && (
                <div
                  data-testid="gemini-voice-banner"
                  className={`mt-1.5 rounded-xl border px-3.5 py-2.5 text-xs flex items-start justify-between gap-3 ${
                    voiceUi.status === "error"
                      ? "bg-red-50 border-red-200 text-[#B91C1C]"
                      : "bg-white border-[#E7E0D5] text-[#1E1B18] shadow-xs"
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {voiceUi.status === "thinking" ? (
                      <Loader2 className="h-4 w-4 text-[#B45309] animate-spin shrink-0 mt-0.5" />
                    ) : voiceUi.status === "error" ? (
                      <AlertCircle className="h-4 w-4 text-[#B91C1C] shrink-0 mt-0.5" />
                    ) : (
                      <Sparkles className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold">
                        {voiceUi.status === "thinking"
                          ? `Chef BiteFlow AI is analyzing "${voiceUi.transcript}"...`
                          : voiceUi.status === "error"
                          ? "Voice Agent API Notice"
                          : "Chef BiteFlow Voice Agent"}
                      </p>
                      {voiceUi.replyText && <p className="mt-0.5 text-[#4B4338] leading-snug">{voiceUi.replyText}</p>}
                      {voiceUi.error && <p className="mt-0.5 text-[#B91C1C] leading-snug">{voiceUi.error}</p>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onDismissVoiceBanner}
                    className="text-[#786F63] hover:text-[#1E1B18] cursor-pointer shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </header>

        {/* Main Content Canvas with RBAC Guard */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-7 py-5 max-w-[1250px]">
          {draftPurchaseBanner}
          {!hasAccessToActive ? (
            <div className="rounded-2xl bg-white border border-[#E7E0D5] p-10 text-center max-w-lg mx-auto my-8 space-y-4">
              <div className="h-12 w-12 rounded-2xl bg-[#FEF9C3] text-[#B45309] flex items-center justify-center mx-auto">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#1E1B18]">
                Role Permission Required
              </h2>
              <p className="text-xs text-[#574E42] leading-relaxed">
                You are signed in as <strong>{adminUser?.name}</strong> ({userRole}). This module requires Owner/Admin or an authorized department PIN.
              </p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPinSwitcher(true)}
                  className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1E1B18] cursor-pointer"
                >
                  Switch Staff PIN
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab("dashboard")}
                  className="rounded-xl border border-[#D8CFC2] px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Back to Dashboard
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeTab === "dashboard" && (
                <CommandDashboardTab
                  menu={menu}
                  orders={orders}
                  inventory={inventory}
                  purchases={purchases}
                  wastageLogs={wastageLogs}
                  suppliers={suppliers}
                  erp={erp}
                  onNavigateTab={onSelectTab}
                  onOpenModal={onOpenModal}
                  onRunVoiceCommand={onRunVoiceCommand}
                  onTriggerChefAssistant={() =>
                    onRunVoiceCommand("Give me a quick kitchen stock, low-stock, and open order status briefing")
                  }
                />
              )}

              {(activeTab === "pos-terminal" ||
                activeTab === "sales-ledger" ||
                activeTab === "sales-invoices" ||
                activeTab === "shift-zreport") && (
                <PosSalesModule
                  screen={activeTab}
                  menu={menu}
                  inventory={inventory}
                  orders={orders}
                  erp={erp}
                  adminUser={adminUser}
                  isOffline={isOffline}
                  offlineQueueCount={offlineQueueCount}
                  onSyncOfflineQueue={onSyncOfflineQueue}
                  onCreatePosCheckoutOrder={onCreatePosCheckoutOrder}
                  onChangeOrderStatus={onChangeOrderStatus}
                  onDeleteOrder={onDeleteOrder}
                  onRecordInvoicePayment={onRecordInvoicePayment}
                  onCreateSalesInvoiceFromOrder={onCreateSalesInvoiceFromOrder}
                  onImportSalesOrdersRows={onImportSalesOrdersRows}
                  onInspectOrderDeduction={onInspectOrderDeduction}
                  onNavigateToInvoices={() => onSelectTab("sales-invoices")}
                  onCloseShiftZReport={onCloseShiftZReport}
                  onOpenNewShift={onOpenNewShift}
                />
              )}

              {activeTab === "orders" && (
                <LiveOrdersTab
                  orders={orders}
                  initialViewMode="table"
                  onChangeOrderStatus={onChangeOrderStatus}
                  onDeleteOrder={onDeleteOrder}
                  onOpenPosModal={() => onSelectTab("pos-terminal")}
                />
              )}

              {(activeTab === "web-tracker-admin" ||
                activeTab === "web-menu-setup" ||
                activeTab === "delivery-zones" ||
                activeTab === "loyalty-promos") && (
                <EcommerceAdminModule
                  screen={activeTab}
                  menu={menu}
                  inventory={inventory}
                  orders={orders}
                  erp={erp}
                  onChangeOrderStatus={onChangeOrderStatus}
                  onToggleWebMenuVisibility={onToggleWebMenuVisibility}
                  onAddModifier={onAddModifier}
                  onToggleModifier={onToggleModifier}
                  onDeleteModifier={onDeleteModifier}
                  onAddDeliveryZone={onAddDeliveryZone}
                  onToggleDeliveryZone={onToggleDeliveryZone}
                  onDeleteDeliveryZone={onDeleteDeliveryZone}
                  onAddPickupSlot={onAddPickupSlot}
                  onTogglePickupSlot={onTogglePickupSlot}
                  onAddPromoCode={onAddPromoCode}
                  onTogglePromoCode={onTogglePromoCode}
                  onDeletePromoCode={onDeletePromoCode}
                  onUpdateLoyaltySettings={onUpdateLoyaltySettings}
                  onOpenStorefront={onOpenStorefront}
                />
              )}

              {activeTab === "kds" && (
                <KdsModule
                  orders={orders}
                  menu={menu}
                  onChangeOrderStatus={onChangeOrderStatus}
                />
              )}

              {activeTab === "menu" && (
                <MenuRecipesTab
                  menu={menu}
                  inventory={inventory}
                  erp={erp}
                  onOpenAddMenuModal={() => onOpenModal("add-item")}
                  onCreateNewRecipe={onCreateNewRecipe}
                  onImportRecipesRows={onImportRecipesRows}
                  onUpdateRecipe={onUpdateRecipe}
                  onUpdateMenuPrice={onUpdateMenuPrice}
                  onDeleteMenuItem={onDeleteMenuItem}
                  onAddSubAssembly={onAddSubAssembly}
                  onDeleteSubAssembly={onDeleteSubAssembly}
                />
              )}

              {activeTab === "production" && (
                <ProductionMrpTab
                  menu={menu}
                  orders={orders}
                  inventory={inventory}
                  suppliers={suppliers}
                  erp={erp}
                  onGenerateMrpConsolidatedPos={onGenerateMrpConsolidatedPos}
                  onGenerateMrpPrs={onGenerateMrpPrs}
                  onCreateProductionOrder={onCreateProductionOrder}
                  onCompleteProductionOrder={onCompleteProductionOrder}
                  onToggleBatchQuarantine={onToggleBatchQuarantine}
                  onUpdateFgInventory={onUpdateFgInventory}
                  onAddFgProductionPlan={onAddFgProductionPlan}
                  onToggleFgPlanStatus={onToggleFgPlanStatus}
                  onGenerateDraftPos={onGenerateDraftPos}
                  onUpdateDraftPo={onUpdateDraftPo}
                  onSubmitDraftPoForApproval={onSubmitDraftPoForApproval}
                  onConvertDraftPoToOfficial={onConvertDraftPoToOfficial}
                  onDeleteDraftPo={onDeleteDraftPo}
                  onCreateDirectPo={onCreateDirectPo}
                  onNavigateToPurchaseOrders={() => onSelectTab("purchase-orders")}
                />
              )}

              {activeTab === "inventory" && (
                <InventoryTab
                  inventory={inventory}
                  suppliers={suppliers}
                  wastageLogs={wastageLogs}
                  erp={erp}
                  highlights={highlights}
                  onOpenReceiveModal={(id) => onOpenModal("receive-stock", id)}
                  onOpenWastageModal={(id) => onOpenModal("log-wastage", id)}
                  onOpenAddStockModal={() => onOpenModal("add-item", { defaultTab: "stock" })}
                  onUpdateInventoryCost={onUpdateInventoryCost}
                  onDeleteInventoryItem={onDeleteInventoryItem}
                  onTransferLocationStock={onTransferLocationStock}
                />
              )}

              {activeTab === "material-creation" && (
                <MaterialCreationTab
                  materialEntries={erp.materialEntries || []}
                  suppliers={suppliers}
                  onAddMaterialEntry={onAddMaterialEntry}
                  onImportMaterialsCsvFile={onImportMaterialsCsvFile}
                  onDeleteMaterialEntry={onDeleteMaterialEntry}
                />
              )}

              {(activeTab === "rop-uom" ||
                activeTab === "batch-expiry" ||
                activeTab === "wastage-log" ||
                activeTab === "stock-take") && (
                <InventoryExtendedModule
                  screen={activeTab}
                  inventory={inventory}
                  suppliers={suppliers}
                  wastageLogs={wastageLogs}
                  erp={erp}
                  adminUser={adminUser}
                  onUpdateRopRule={onUpdateRopRule}
                  onAddUomRule={onAddUomRule}
                  onDeleteUomRule={onDeleteUomRule}
                  onAddBatch={onAddBatch}
                  onToggleBatchQuarantine={onToggleBatchQuarantine}
                  onConsumeInventoryBatch={onConsumeInventoryBatch}
                  onUpdateBatchRotationConfig={onUpdateBatchRotationConfig}
                  onLogWastage={onLogWastage}
                  onPostStockTake={onPostStockTake}
                />
              )}

              {(activeTab === "purchase-orders" ||
                activeTab === "grn-receiving" ||
                activeTab === "auto-po-rules") && (
                <PurchasingModule
                  screen={activeTab}
                  inventory={inventory}
                  suppliers={suppliers}
                  purchases={purchases}
                  erp={erp}
                  integrationStatus={integrationStatus}
                  onCreateDirectPo={onCreateDirectPo}
                  onUpdatePo={onUpdatePo}
                  onApproveDraftPo={onApproveDraftPo}
                  onDeletePo={onDeletePo}
                  onReceivePoGrn={onReceivePoGrn}
                  onSaveGrnDocument={onSaveGrnDocument}
                  onUpdateAutoPoConfig={onUpdateAutoPoConfig}
                  onRunAutoPoScan={onRunAutoPoScan}
                  onCreateInvoice={onCreateInvoice}
                  onRecordSupplierPayment={onRecordSupplierPayment}
                  onNavigateToSupplierBills={() => onSelectTab("supplier-bills")}
                />
              )}

              {activeTab === "suppliers" && (
                <SuppliersHubTab
                  suppliers={suppliers}
                  inventory={inventory}
                  erp={erp}
                  focusedSupplierId={focusedSupplierId}
                  onClearFocusedSupplier={onClearFocusedSupplier}
                  onOpenAddSupplier={() => onOpenModal("add-supplier")}
                  onImportSuppliersCsv={onImportSuppliersCsv}
                  onDeleteSupplier={onDeleteSupplier}
                  onAddSupplierMapping={onAddSupplierMapping}
                  onDeleteSupplierMapping={onDeleteSupplierMapping}
                  onTogglePreferredMapping={onTogglePreferredMapping}
                />
              )}

              {(activeTab === "supplier-bills" ||
                activeTab === "expenses-petty-cash" ||
                activeTab === "pnl-food-cost") && (
                <FinanceAccountingModule
                  screen={activeTab}
                  orders={orders}
                  menu={menu}
                  inventory={inventory}
                  purchases={purchases}
                  wastageLogs={wastageLogs}
                  erp={erp}
                  onCreateInvoice={onCreateInvoice}
                  onDeleteInvoice={onDeleteInvoice}
                  onResolveInvoiceException={onResolveInvoiceException}
                  onRecordSupplierPayment={onRecordSupplierPayment}
                  onAddExpense={onAddExpense}
                  onAddPettyCashEntry={onAddPettyCashEntry}
                  onImportMaterialsCsv={onImportMaterialsCsv}
                  onImportJournalEntries={onImportJournalEntries}
                />
              )}

              {(activeTab === "ai-sales" ||
                activeTab === "ai-marketing" ||
                activeTab === "ai-menu-rnd") && (
                <AiGrowthModule
                  screen={activeTab}
                  menu={menu}
                  inventory={inventory}
                  orders={orders}
                  erp={erp}
                  onPublishComboToMenu={onPublishComboToMenu}
                  onActivateMarketingPromo={onActivateMarketingPromo}
                  onSaveAiCampaign={onSaveAiCampaign}
                  onConvertRndToRecipe={onConvertRndToRecipe}
                />
              )}

              {(activeTab === "staff-roles" ||
                activeTab === "hardware-tax" ||
                activeTab === "alert-center") && (
                <SystemAdminModule
                  screen={activeTab}
                  inventory={inventory}
                  erp={erp}
                  integrationStatus={integrationStatus}
                  onToggleEmployeeClock={onToggleEmployeeClock}
                  onAddEmployee={onAddEmployee}
                  onUpdateEmployeePin={onUpdateEmployeePin}
                  onDeleteEmployee={onDeleteEmployee}
                  onUpdateSystemSettings={onUpdateSystemSettings}
                  onUpdateRolePermissions={onUpdateRolePermissions}
                  onDismissAlert={onDismissAlert}
                  onApproveDraftPo={onApproveDraftPo}
                  onNavigateScreen={onSelectTab}
                  onOpenRestockModal={(id) => onOpenModal("restock-supplier", id)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Quick Staff PIN Switcher Modal (Screen 1 inside ERP) */}
      {showPinSwitcher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setShowPinSwitcher(false)} />
          <div className="relative z-10 w-full max-w-sm rounded-2xl bg-white border border-[#E7E0D5] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#1E1B18]">Quick Staff PIN Switcher</h3>
              <button type="button" onClick={() => setShowPinSwitcher(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleVerifyInlinePin} className="space-y-3">
              <input
                type="password"
                maxLength={4}
                value={pinEntry}
                onChange={(e) => {
                  setPinEntry(e.target.value.replace(/[^\d]/g, "").slice(0, 4));
                  setPinErr(null);
                }}
                placeholder="Enter 4-digit PIN (e.g. 1111)"
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3.5 py-2.5 text-center font-mono text-lg font-bold tracking-widest"
              />
              {pinErr && <p className="text-xs font-semibold text-[#B91C1C]">{pinErr}</p>}
              <button
                type="submit"
                className="w-full rounded-xl bg-[#1E1B18] py-2.5 text-xs font-bold text-[#FDE047] cursor-pointer"
              >
                Switch Staff Session
              </button>
            </form>
            <div className="pt-2 border-t border-[#EFE9DF] space-y-1.5">
              <p className="text-[11px] font-bold text-[#6B6359]">Active Staff Profiles</p>
              {(erp.employees || []).map((emp) => (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => {
                    onSwitchStaffProfile({
                      id: emp.id,
                      name: emp.name,
                      email: emp.email || `${emp.name.toLowerCase().replace(/\s+/g, ".")}@biteflow.pk`,
                      role: emp.role
                    });
                    setShowPinSwitcher(false);
                  }}
                  className="w-full flex items-center justify-between rounded-xl border border-[#E7E0D5] bg-[#FAF6EC]/70 px-3 py-2 text-xs hover:border-[#F59E0B] cursor-pointer"
                >
                  <span className="font-bold text-[#1E1B18]">
                    {emp.name} <span className="font-normal text-[#6B6359]">({emp.role})</span>
                  </span>
                  <span className="font-mono font-bold text-[#B45309]">PIN {emp.pin}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Reset Demo Data */}
      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setConfirmReset(false)} />
          <div className="relative z-10 max-w-sm w-full rounded-2xl bg-white p-5 border border-[#E7E0D5] shadow-2xl space-y-4">
            <h3 className="font-display text-base font-bold text-[#1E1B18]">Reset All Demo Data?</h3>
            <p className="text-xs text-[#574E42]">
              This restores initial BiteFlow Burgers inventory, orders, POs, recipes, shifts, and GL records on both client and server.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl border border-[#D8CFC2] px-4 py-2 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmReset(false);
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { AdminDashboard };
