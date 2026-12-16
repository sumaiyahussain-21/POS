import { useMemo, useState } from "react";
import {
  ShoppingBag,
  Plus,
  Minus,
  ArrowRight,
  Flame,
  Clock,
  MessageCircle,
  Bike,
  Store,
  AlertCircle,
  Phone,
  Search,
  SlidersHorizontal,
  X,
  CheckCircle2,
  MapPin,
  Sparkles,
  PackageCheck,
  XCircle
} from "lucide-react";
import {
  CUSTOMER_CANCEL_REASONS,
  calculateCartCount,
  calculateCartSubtotal,
  canCustomerCancelOrder,
  formatPKR,
  formatRelativeTime,
  getMenuItemAvailability
} from "../utils/storeLogic";
import { RESTAURANT_WHATSAPP_NUMBER } from "../data/seedData";
import { FoodArtwork, HeroBurgerArtwork } from "./FoodArtwork";
import { BrandLogo } from "./BrandLogo";

const CATEGORIES = [
  "All",
  "Everyday Value",
  "Signature Burgers",
  "Crispy Box Deals",
  "Fries & Sides",
  "Beverages"
];

const TRACKER_STEPS = ["Pending", "Preparing", "Ready", "Delivered"];

function CustomerWebsite({
  menu,
  inventory,
  cart,
  orders = [],
  erp,
  fulfillmentType,
  onChangeFulfillment,
  onAddToCart,
  onUpdateCartQuantity,
  onOpenCart,
  lastTrackedOrderId,
  onCancelOrder
}) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [navSearchFocused, setNavSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [customizingItem, setCustomizingItem] = useState(null);
  const [selectedModifierIds, setSelectedModifierIds] = useState([]);
  const [showTracker, setShowTracker] = useState(false);
  const [trackerInput, setTrackerInput] = useState("");
  const [confirmingCancelOrderId, setConfirmingCancelOrderId] = useState(null);
  const [trackerCancelReason, setTrackerCancelReason] = useState(CUSTOMER_CANCEL_REASONS[0]);
  const [trackerCancelError, setTrackerCancelError] = useState("");

  const hiddenIds = useMemo(() => new Set(erp?.webMenuHiddenIds || []), [erp?.webMenuHiddenIds]);
  const visibleMenu = useMemo(() => menu.filter((m) => !hiddenIds.has(m.id)), [menu, hiddenIds]);
  const activeModifiers = useMemo(
    () => (erp?.modifiers || []).filter((m) => m.active !== false),
    [erp?.modifiers]
  );
  const activeZones = useMemo(
    () => (erp?.deliveryZones || []).filter((z) => z.active !== false),
    [erp?.deliveryZones]
  );
  const activePromos = useMemo(
    () => (erp?.promoCodes || []).filter((p) => p.active !== false),
    [erp?.promoCodes]
  );

  const cartCount = calculateCartCount(cart);
  const cartSubtotal = calculateCartSubtotal(cart);
  const cartQuantityById = useMemo(() => {
    const map = new Map();
    for (const item of cart) {
      map.set(item.menuItemId, (map.get(item.menuItemId) || 0) + item.quantity);
    }
    return map;
  }, [cart]);

  const featuredBoxDeal =
    visibleMenu.find((m) => m.id === "deal-crispy-zinger-box") ?? visibleMenu[0];
  const featuredBoxAvail = featuredBoxDeal
    ? getMenuItemAvailability(featuredBoxDeal, inventory)
    : { available: true, missingIngredients: [] };
  const familyBucketDeal = visibleMenu.find((m) => m.id === "deal-duo-feast") ?? featuredBoxDeal;
  const familyBucketAvail = familyBucketDeal
    ? getMenuItemAvailability(familyBucketDeal, inventory)
    : { available: true, missingIngredients: [] };
  const dealsShowcase = visibleMenu.filter((item) => item.category === "Crispy Box Deals");

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleMenu.filter((item) => {
      const catOk = selectedCategory === "All" || item.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.ingredients || []).some((ing) => ing.toLowerCase().includes(q))
      );
    });
  }, [visibleMenu, selectedCategory, searchQuery]);

  // Live Order Tracker lookup
  const trackedOrder = useMemo(() => {
    const query = trackerInput.trim().toLowerCase();
    if (query) {
      return orders.find(
        (o) =>
          o.orderNumber.toLowerCase().includes(query) ||
          (o.tokenNumber && o.tokenNumber.toLowerCase().includes(query)) ||
          (o.whatsappNumber && o.whatsappNumber.toLowerCase().includes(query))
      );
    }
    if (lastTrackedOrderId) {
      return orders.find((o) => o.id === lastTrackedOrderId) || null;
    }
    return orders.find((o) => o.source === "Website" || o.source === "WhatsApp") || orders[0] || null;
  }, [orders, trackerInput, lastTrackedOrderId]);

  const quickWhatsappUrl = `https://wa.me/${RESTAURANT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    "Assalam-o-Alaikum BiteFlow Burgers! I would like to place a fresh order from your Gulberg III kitchen."
  )}`;

  const navbarSearchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return visibleMenu
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          (item.ingredients || []).some((ing) => ing.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [visibleMenu, searchQuery]);

  const handleNavbarSearchChange = (value) => {
    setSearchQuery(value);
    if (value.trim() && selectedCategory !== "All") {
      setSelectedCategory("All");
    }
  };

  const handleNavbarSearchSubmit = (e) => {
    e.preventDefault();
    setNavSearchFocused(false);
    setMobileSearchOpen(false);
    const menuEl = document.getElementById("menu");
    if (menuEl) {
      menuEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleCategoryJump = (category) => {
    setSelectedCategory(category);
    const menuEl = document.getElementById("menu");
    if (menuEl) {
      menuEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleCtaPrimaryOrder = () => {
    if (cartCount > 0) {
      onOpenCart();
      return;
    }
    if (featuredBoxDeal && featuredBoxAvail.available) {
      onAddToCart(featuredBoxDeal);
      onOpenCart();
      return;
    }
    handleCategoryJump("All");
  };

  const openCustomizeModal = (item) => {
    setCustomizingItem(item);
    setSelectedModifierIds([]);
  };

  const handleConfirmCustomizedAdd = () => {
    if (!customizingItem) return;
    const chosenModifiers = activeModifiers.filter((m) => selectedModifierIds.includes(m.id));
    onAddToCart(customizingItem, chosenModifiers);
    setCustomizingItem(null);
    setSelectedModifierIds([]);
  };

  const toggleModifierId = (id) => {
    setSelectedModifierIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const customizedExtraPrice = activeModifiers
    .filter((m) => selectedModifierIds.includes(m.id))
    .reduce((sum, m) => sum + m.pricePkr, 0);

  const trackedStepIdx = trackedOrder
    ? Math.max(0, TRACKER_STEPS.indexOf(trackedOrder.status === "Out for Delivery" ? "Ready" : trackedOrder.status))
    : 0;

  return (
    <div className="min-h-screen bg-kitchen-doodle text-[#1E1B18]">
      {/* 3-Zone Editorial Top Navigation Header */}
      <header className="sticky top-11 z-30 bg-[#FAF6EC]/95 backdrop-blur-md border-b border-[#E5DAC2]">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 h-16">
          <a
            href="#top"
            className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D99116] rounded-lg shrink-0"
          >
            <BrandLogo compact />
          </a>

          <nav
            aria-label="Menu categories"
            className="hidden xl:flex items-center gap-4 text-[13px] font-medium text-[#574E42]"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryJump(cat)}
                className={`relative py-1 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer hover:text-[#1E1B18] ${
                  selectedCategory === cat ? "text-[#1E1B18] font-bold" : ""
                }`}
              >
                {cat === "All" ? "All Menu" : cat}
                {selectedCategory === cat && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-[#F59E0B]" />
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {/* Desktop Navbar Search */}
            <div className="relative hidden md:block w-52 lg:w-64">
              <form onSubmit={handleNavbarSearchSubmit} role="search" aria-label="Search website menu">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#7A7165]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setNavSearchFocused(true)}
                  onBlur={() => setTimeout(() => setNavSearchFocused(false), 180)}
                  onChange={(e) => handleNavbarSearchChange(e.target.value)}
                  placeholder="Search burgers, deals..."
                  aria-label="Search menu items"
                  data-testid="navbar-search-input"
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white pl-8.5 pr-8 py-2 text-xs text-[#1E1B18] placeholder:text-[#8A8073] focus:border-[#F59E0B] focus:outline-none transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear navbar search"
                    data-testid="navbar-search-clear"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A7165] hover:text-[#1E1B18] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </form>

              {navSearchFocused && searchQuery.trim().length > 0 && (
                <div
                  data-testid="navbar-search-dropdown"
                  className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E5DAC2] bg-white shadow-xl overflow-hidden z-50"
                >
                  {navbarSearchMatches.length === 0 ? (
                    <div className="px-4 py-4 text-center text-xs text-[#6B6257]">
                      No menu items match &ldquo;{searchQuery.trim()}&rdquo;
                    </div>
                  ) : (
                    <>
                      <div className="divide-y divide-[#F0E8DA] max-h-72 overflow-y-auto">
                        {navbarSearchMatches.map((item) => {
                          const avail = getMenuItemAvailability(item, inventory);
                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 hover:bg-[#FAF6EC] transition-colors"
                            >
                              <button
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setNavSearchFocused(false);
                                  const menuEl = document.getElementById("menu");
                                  if (menuEl) menuEl.scrollIntoView({ behavior: "smooth", block: "start" });
                                }}
                                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <div className="h-10 w-10 rounded-lg overflow-hidden bg-[#F7F4EF] shrink-0">
                                  <FoodArtwork artwork={item.artwork} imageUrl={item.imageUrl} className="h-full w-full" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#1E1B18] truncate">{item.name}</p>
                                  <p className="text-[11px] font-mono font-semibold text-[#B45309]">
                                    {formatPKR(item.pricePkr)}
                                  </p>
                                </div>
                              </button>
                              <button
                                type="button"
                                disabled={!avail.available}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  if (avail.available) onAddToCart(item);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#1E1B18] px-2.5 py-1.5 text-[11px] font-bold text-[#FDE047] hover:bg-[#332E29] disabled:opacity-40 cursor-pointer shrink-0"
                              >
                                <Plus className="h-3 w-3" />
                                Add
                              </button>
                            </div>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setNavSearchFocused(false);
                          const menuEl = document.getElementById("menu");
                          if (menuEl) menuEl.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className="w-full border-t border-[#E5DAC2] bg-[#FAF6EC] px-3.5 py-2 text-center text-[11px] font-bold text-[#B45309] hover:text-[#1E1B18] cursor-pointer"
                      >
                        View all matching items in menu ({filteredItems.length}) →
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Toggle menu search"
              data-testid="mobile-navbar-search-toggle"
              className={`md:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                mobileSearchOpen || searchQuery
                  ? "bg-[#FEF9C3] border-[#F59E0B] text-[#1E1B18]"
                  : "bg-white border-[#D8CFC2] text-[#574E42] hover:border-[#1E1B18]"
              }`}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setShowTracker((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                showTracker
                  ? "bg-[#FEF9C3] border-[#F59E0B] text-[#1E1B18]"
                  : "bg-white border-[#D8CFC2] text-[#574E42] hover:border-[#1E1B18] hover:text-[#1E1B18]"
              }`}
            >
              <PackageCheck className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
              <span className="hidden sm:inline">Track Order</span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open bucket cart, ${cartCount} items`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1E1B18] px-3.5 py-2 text-sm font-semibold text-[#F7F4EF] transition-all duration-200 hover:bg-[#332E29] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
            >
              <ShoppingBag className="h-4 w-4 text-[#D97706] shrink-0" aria-hidden="true" />
              <span>Bucket</span>
              <span
                data-testid="header-cart-count"
                className="inline-flex min-w-[22px] items-center justify-center rounded-md bg-[#1E1B18] px-1.5 py-0.5 text-xs font-mono tabular-nums font-bold text-[#FDE047]"
              >
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Expandable Search Strip */}
        {mobileSearchOpen && (
          <div className="md:hidden border-t border-[#E5DAC2] bg-[#FAF6EC] px-4 py-2.5">
            <form onSubmit={handleNavbarSearchSubmit} className="relative flex items-center gap-2">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7A7165]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleNavbarSearchChange(e.target.value)}
                placeholder="Search burgers, crispy deals, fries..."
                aria-label="Search menu items mobile"
                data-testid="mobile-navbar-search-input"
                autoFocus
                className="w-full rounded-xl border border-[#D8CFC2] bg-white pl-9 pr-9 py-2 text-xs text-[#1E1B18] placeholder:text-[#8A8073] focus:border-[#F59E0B] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear mobile search"
                  className="absolute right-18 top-1/2 -translate-y-1/2 text-[#7A7165] hover:text-[#1E1B18] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="submit"
                className="rounded-xl bg-[#1E1B18] px-3 py-2 text-xs font-bold text-[#FDE047] shrink-0 cursor-pointer"
              >
                Go
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Collapsible Live Order Tracker Panel (Screen 9) */}
      {(showTracker || lastTrackedOrderId) && (() => {
        const trackerCancelCheck = trackedOrder
          ? canCustomerCancelOrder(trackedOrder)
          : { allowed: false, reason: "" };
        const isTrackedCancelled = trackedOrder?.status === "Cancelled";
        const isConfirmingThisOrder =
          Boolean(trackedOrder) && confirmingCancelOrderId === trackedOrder.id;
        const recentWebOrders = orders
          .filter((o) => o.source === "Website" || o.source === "WhatsApp")
          .slice(0, 4);

        const handleConfirmTrackerCancel = () => {
          if (!trackedOrder || !onCancelOrder) return;
          const res = onCancelOrder(trackedOrder.id, trackerCancelReason, "Customer");
          if (res && !res.ok) {
            setTrackerCancelError(res.error || "Unable to cancel order.");
            return;
          }
          setConfirmingCancelOrderId(null);
          setTrackerCancelError("");
        };

        return (
          <section
            aria-label="Live order status tracker"
            className="bg-white border-b border-[#E5DAC2] shadow-xs"
          >
            <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border shrink-0 ${
                      isTrackedCancelled
                        ? "bg-red-50 text-[#B91C1C] border-red-200"
                        : "bg-[#FEF9C3] text-[#B45309] border-[#F59E0B]/30"
                    }`}
                  >
                    {isTrackedCancelled ? (
                      <XCircle className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <PackageCheck className="h-5 w-5" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-sm font-bold text-[#1E1B18]">
                        Live Kitchen Order Tracker
                      </h2>
                      {trackedOrder && (
                        <span
                          className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md ${
                            isTrackedCancelled
                              ? "bg-red-50 text-[#B91C1C]"
                              : "text-[#B45309] bg-[#FEF9C3]"
                          }`}
                        >
                          #{trackedOrder.orderNumber}
                          {trackedOrder.tokenNumber ? ` · Token ${trackedOrder.tokenNumber}` : ""}
                        </span>
                      )}
                      {isTrackedCancelled && (
                        <span className="rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                          Cancelled
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#6B6359] mt-0.5">
                      {trackedOrder
                        ? `${trackedOrder.customerName} · ${trackedOrder.fulfillmentType} · ${formatPKR(trackedOrder.totalPkr)} · Status: ${trackedOrder.status}`
                        : "Enter your order number (e.g. ORD-1042) or phone to track or cancel your order."}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {trackedOrder && onCancelOrder && !isTrackedCancelled && trackerCancelCheck.allowed && !isConfirmingThisOrder && (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmingCancelOrderId(trackedOrder.id);
                        setTrackerCancelReason(CUSTOMER_CANCEL_REASONS[0]);
                        setTrackerCancelError("");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-[#B91C1C] hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cancel Order</span>
                    </button>
                  )}

                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8C8275]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={trackerInput}
                      onChange={(e) => {
                        setTrackerInput(e.target.value);
                        setConfirmingCancelOrderId(null);
                        setTrackerCancelError("");
                      }}
                      placeholder="Order # or Phone..."
                      aria-label="Search order number or phone"
                      className="w-44 sm:w-52 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] pl-8 pr-3 py-1.5 text-xs text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>
                  {showTracker && (
                    <button
                      type="button"
                      onClick={() => setShowTracker(false)}
                      aria-label="Close live order tracker"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6359] hover:bg-[#EFE9DF] cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Recent Customer Orders Quick Switcher */}
              {recentWebOrders.length > 1 && (
                <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-semibold text-[#786F63] mr-1">Your Recent Orders:</span>
                  {recentWebOrders.map((ord) => {
                    const isSelected = trackedOrder?.id === ord.id;
                    return (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => {
                          setTrackerInput(ord.orderNumber);
                          setConfirmingCancelOrderId(null);
                          setTrackerCancelError("");
                        }}
                        className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold border transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                            : ord.status === "Cancelled"
                            ? "bg-red-50 text-[#B91C1C] border-red-200 hover:border-red-200"
                            : "bg-[#FAF6EC] text-[#574E42] border-[#E7E0D5] hover:border-[#1E1B18]"
                        }`}
                      >
                        #{ord.orderNumber} · {ord.status}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Inline Cancel Confirmation Bar inside Tracker */}
              {isConfirmingThisOrder && (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50/90 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#B91C1C]">
                      Cancel Order #{trackedOrder.orderNumber}? Select a reason:
                    </p>
                    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Order cancellation reason">
                      {CUSTOMER_CANCEL_REASONS.map((reason) => {
                        const active = trackerCancelReason === reason;
                        return (
                          <button
                            key={reason}
                            type="button"
                            onClick={() => setTrackerCancelReason(reason)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition-colors cursor-pointer ${
                              active
                                ? "bg-red-600 text-white border-red-200"
                                : "bg-white text-[#574E42] border-red-200 hover:border-red-200"
                            }`}
                          >
                            {reason}
                          </button>
                        );
                      })}
                    </div>
                    {trackerCancelError && (
                      <p className="text-[11px] font-semibold text-[#B91C1C]">{trackerCancelError}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleConfirmTrackerCancel}
                      className="rounded-xl bg-red-600 hover:bg-red-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      Confirm Cancellation
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmingCancelOrderId(null);
                        setTrackerCancelError("");
                      }}
                      className="rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2 text-xs font-bold text-[#1E1B18] hover:border-[#1E1B18] cursor-pointer"
                    >
                      Keep Order
                    </button>
                  </div>
                </div>
              )}

              {trackedOrder && (
                isTrackedCancelled ? (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-[#B91C1C]">
                      <XCircle className="h-4 w-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
                      <span>
                        <strong>Order Cancelled</strong> by {trackedOrder.cancelledBy || "Customer"} · Reason:{" "}
                        <strong>{trackedOrder.cancelReason || "Changed my mind"}</strong>
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[#B91C1C]">
                      {trackedOrder.cancelledAt ? formatRelativeTime(trackedOrder.cancelledAt) : "Just now"} · Synced to Kitchen &amp; Admin
                    </span>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2">
                    <div className="grid grid-cols-4 gap-2">
                      {TRACKER_STEPS.map((step, idx) => {
                        const done = idx <= trackedStepIdx;
                        const active = idx === trackedStepIdx;
                        return (
                          <div
                            key={step}
                            className={`rounded-xl border px-3 py-2 text-xs transition-colors ${
                              active
                                ? "bg-[#1E1B18] border-[#1E1B18] text-[#FDE047] font-bold"
                                : done
                                ? "bg-[#DCFCE7] border-[#25D366]/40 text-[#15803D] font-semibold"
                                : "bg-[#FAF6EC] border-[#E7E0D5] text-[#8C8275]"
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <CheckCircle2
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  active
                                    ? "text-[#D97706]"
                                    : done
                                    ? "text-[#15803D]"
                                    : "text-[#C4BCB0]"
                                }`}
                                aria-hidden="true"
                              />
                              <span className="truncate">{step}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {!trackerCancelCheck.allowed && (
                      <p className="text-[11px] text-[#786F63]">
                        {trackerCancelCheck.reason}
                      </p>
                    )}
                  </div>
                )
              )}
            </div>
          </section>
        );
      })()}

      <main id="top">
        {/* Hero & Promo Banner */}
        <section className="mx-auto max-w-[1280px] px-4 sm:px-6 pt-8 pb-12 lg:pt-12 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-1">
              <div>
                <div className="mb-6 flex flex-wrap items-center gap-3">
                  <div
                    role="group"
                    aria-label="Order fulfillment mode"
                    className="inline-flex items-center rounded-xl bg-[#EFE9DF] p-1 border border-[#E7E0D5]"
                  >
                    <button
                      type="button"
                      onClick={() => onChangeFulfillment("Delivery")}
                      aria-pressed={fulfillmentType === "Delivery"}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        fulfillmentType === "Delivery"
                          ? "bg-[#1E1B18] text-[#FDE047] shadow-xs"
                          : "text-[#574E42] hover:text-[#1E1B18]"
                      }`}
                    >
                      <Bike className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Delivery</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeFulfillment("Pickup")}
                      aria-pressed={fulfillmentType === "Pickup"}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        fulfillmentType === "Pickup"
                          ? "bg-[#1E1B18] text-[#FDE047] shadow-xs"
                          : "text-[#574E42] hover:text-[#1E1B18]"
                      }`}
                    >
                      <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Pickup</span>
                    </button>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#6B6359]">
                    <MapPin className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                    {fulfillmentType === "Delivery"
                      ? `${activeZones.length} Lahore zones · Free above PKR 1,000`
                      : "Express Self-Pickup · Ready in 12 mins at MM Alam Rd"}
                  </span>
                </div>

                <h1
                  className="font-display font-extrabold tracking-tight text-[#1E1B18] leading-[1.05] mb-4"
                  style={{ fontSize: "clamp(2.3rem, 4.3vw, 3.65rem)", textWrap: "balance" }}
                >
                  Crispy Zinger Box Deal, Hot Off The Grill
                </h1>
                <p className="text-base sm:text-lg text-[#574E42] leading-relaxed max-w-xl mb-6">
                  Golden buttermilk-marinated Zinger fillets, toasted brioche, spiced Masala Fries, and chilled drinks—synced live with our kitchen inventory and confirmed in 1 tap on WhatsApp.
                </p>

                {/* Live Promo Code Highlight */}
                {activePromos[0] && (
                  <div className="mb-5 inline-flex items-center gap-2 rounded-xl bg-white border border-[#E7E0D5] px-3.5 py-2 text-xs text-[#574E42] shadow-xs">
                    <Sparkles className="h-3.5 w-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
                    <span>
                      Use code{" "}
                      <strong className="font-mono text-[#1E1B18] bg-[#FEF9C3] px-1.5 py-0.5 rounded">
                        {activePromos[0].code}
                      </strong>{" "}
                      in Bucket Checkout ({activePromos[0].description})
                    </span>
                  </div>
                )}

                {featuredBoxDeal && (
                  <div className="mb-7 rounded-2xl bg-[#FEF9C3]/80 border border-[#F59E0B]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold text-[#B45309]">Featured Deal Today</p>
                      <p className="font-display text-base font-bold text-[#1E1B18] mt-0.5">
                        {featuredBoxDeal.name} ·{" "}
                        <span className="font-mono tabular-nums">
                          {formatPKR(featuredBoxDeal.pricePkr)}
                        </span>
                      </p>
                      <p className="text-xs text-[#574E42] mt-0.5">
                        Zinger Burger + 2 Crispy Strips + Masala Fries + Dip + Cold Drink
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!featuredBoxAvail.available}
                      onClick={() => onAddToCart(featuredBoxDeal)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        featuredBoxAvail.available
                          ? "bg-[#1E1B18] text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
                          : "bg-[#E7E0D5] text-[#8C8275] cursor-not-allowed"
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{featuredBoxAvail.available ? "Add Box Deal" : "Out of Stock"}</span>
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3.5">
                  <a
                    href="#menu"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-6 py-3.5 text-sm font-bold text-[#1E1B18] transition-all duration-200 hover:bg-[#FDE047] hover:-translate-y-0.5 whitespace-nowrap shrink-0 shadow-xs"
                  >
                    <span>Order Now</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                  <a
                    href="#deals"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#D8CFC2] bg-white px-5 py-3.5 text-sm font-semibold text-[#1E1B18] transition-colors hover:border-[#1E1B18] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Hot Deals &amp; Combos ({dealsShowcase.length})</span>
                  </a>
                </div>
              </div>

              <div className="mt-9 pt-5 border-t border-[#E7E0D5] grid grid-cols-3 gap-4">
                <div>
                  <p className="font-mono tabular-nums text-lg font-bold text-[#1E1B18]">22 min</p>
                  <p className="text-xs text-[#6B6359] mt-0.5">Avg. hot delivery</p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-lg font-bold text-[#1E1B18]">Live Stock</p>
                  <p className="text-xs text-[#6B6359] mt-0.5">Synced to kitchen</p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-lg font-bold text-[#1E1B18]">Loyalty Pts</p>
                  <p className="text-xs text-[#6B6359] mt-0.5">Earn on every order</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroBurgerArtwork />
            </div>
          </div>
        </section>

        {/* Dedicated Hot Deals & Combos Section */}
        {dealsShowcase.length > 0 && (
          <section
            id="deals"
            className="scroll-mt-32 mx-auto max-w-[1280px] px-4 sm:px-6 py-10 border-t border-[#E7E0D5]"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#B45309] mb-1">
                  Limited-Time Value Buckets
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
                  Hot Deals &amp; Crispy Box Combos
                </h2>
              </div>
              <button
                type="button"
                onClick={() => handleCategoryJump("All")}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E1B18] hover:text-[#B45309] transition-colors cursor-pointer self-start sm:self-auto"
              >
                <span>Browse All {visibleMenu.length} Items</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {dealsShowcase.map((deal) => {
                const availability = getMenuItemAvailability(deal, inventory);
                const qtyInCart = cartQuantityById.get(deal.id) ?? 0;
                return (
                  <article
                    key={`deal-spot-${deal.id}`}
                    className="group flex flex-col overflow-hidden rounded-2xl bg-white border border-[#E7E0D5] shadow-[0_8px_24px_rgba(30,27,24,0.05)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(30,27,24,0.09)]"
                  >
                    <div className="relative">
                      <FoodArtwork
                        variant={deal.artwork}
                        className={!availability.available ? "grayscale-[55%]" : ""}
                      />
                      {deal.featuredTag && (
                        <span className="absolute top-2.5 left-2.5 rounded-lg bg-[#1E1B18]/90 px-2.5 py-1 text-[11px] font-bold text-[#FDE047] shadow-xs">
                          {deal.featuredTag}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="font-display text-base font-bold text-[#1E1B18] leading-snug">
                        {deal.name}
                      </h3>
                      <p className="mt-1.5 text-xs text-[#574E42] line-clamp-2 leading-relaxed">
                        {deal.description}
                      </p>
                      <div className="mt-auto pt-3.5 flex items-center justify-between gap-2 border-t border-[#F3EEE6] mt-3">
                        <span className="font-mono tabular-nums text-sm font-bold text-[#1E1B18]">
                          {formatPKR(deal.pricePkr)}
                        </span>
                        <button
                          type="button"
                          disabled={!availability.available}
                          onClick={() => onAddToCart(deal)}
                          className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                            availability.available
                              ? "bg-[#F59E0B] text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
                              : "bg-[#EFE9DF] text-[#8C8275] cursor-not-allowed"
                          }`}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{qtyInCart > 0 ? `Add (${qtyInCart})` : "Add Deal"}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Menu Grid Section */}
        <section
          id="menu"
          className="scroll-mt-32 mx-auto max-w-[1280px] px-4 sm:px-6 py-12 border-t border-[#E7E0D5]"
        >
          <div className="flex flex-col gap-5 mb-9">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1E1B18]">
                  Explore BiteFlow Menu
                </h2>
                <p className="text-sm sm:text-base text-[#574E42] mt-1.5">
                  Live availability synced directly with Kitchen Inventory. Showing {filteredItems.length} of{" "}
                  {visibleMenu.length} freshly prepared items.
                </p>
              </div>

              {/* Live Menu Search */}
              <div className="flex items-center gap-2">
                <div className="relative w-full md:w-72">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#786F63]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search burgers, fries, combos..."
                    aria-label="Search BiteFlow menu"
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white pl-10 pr-4 py-2.5 text-sm text-[#1E1B18] placeholder:text-[#9A9389] focus:border-[#F59E0B] focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60"
                  />
                </div>
                {(selectedCategory !== "All" || searchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory("All");
                      setSearchQuery("");
                    }}
                    className="rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2.5 text-xs font-bold text-[#1E1B18] hover:border-[#1E1B18] whitespace-nowrap cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Filter menu by category"
              className="flex flex-wrap items-center gap-2"
            >
              {CATEGORIES.map((category) => {
                const isActive = selectedCategory === category;
                const catCount =
                  category === "All"
                    ? visibleMenu.length
                    : visibleMenu.filter((m) => m.category === category).length;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedCategory(category)}
                    className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer border ${
                      isActive
                        ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18] shadow-xs"
                        : "bg-white text-[#574E42] border-[#E7E0D5] hover:border-[#1E1B18] hover:text-[#1E1B18]"
                    }`}
                  >
                    {category} ({catCount})
                  </button>
                );
              })}
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E7E0D5] p-10 text-center">
              <p className="font-display text-lg font-bold text-[#1E1B18]">No menu items match &ldquo;{searchQuery}&rdquo;</p>
              <p className="text-sm text-[#6B6359] mt-1">Try searching for Zinger, Smash, Fries, or Box Deal.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredItems.map((item) => {
                const qtyInCart = cartQuantityById.get(item.id) ?? 0;
                const availability = getMenuItemAvailability(item, inventory);
                return (
                  <article
                    key={item.id}
                    data-testid={`menu-card-${item.id}`}
                    className={`group flex flex-col overflow-hidden rounded-2xl bg-white border border-[#E7E0D5] transition-all duration-200 ease-out ${
                      availability.available
                        ? "hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(30,27,24,0.08)]"
                        : "opacity-80"
                    }`}
                  >
                    <div className="relative">
                      <FoodArtwork
                        variant={item.artwork}
                        className={!availability.available ? "grayscale-[55%]" : ""}
                      />
                      {!availability.available && (
                        <div
                          data-testid={`out-of-stock-badge-${item.id}`}
                          className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-1 text-xs font-bold text-white shadow-sm"
                        >
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Out of Stock</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#786F63] mb-1.5">
                        <span>{item.category}</span>
                        {availability.available && item.featuredTag && (
                          <span className="font-bold text-[#B45309]">{item.featuredTag}</span>
                        )}
                      </div>

                      <h3 className="font-display text-lg font-bold text-[#1E1B18] leading-snug">
                        {item.name}
                      </h3>

                      <p className="mt-2 text-sm text-[#574E42] leading-relaxed line-clamp-2">
                        {item.description}
                      </p>

                      <p className="mt-3 text-xs text-[#786F63] leading-relaxed">
                        {(item.ingredients || []).join(" · ")}
                      </p>

                      {!availability.available && (
                        <p className="mt-2.5 text-xs font-semibold text-[#B91C1C]">
                          Kitchen out of: {availability.missingIngredients.join(", ")}
                        </p>
                      )}

                      <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[#F3EEE6] mt-4">
                        <span className="font-mono tabular-nums text-base font-bold text-[#1E1B18]">
                          {formatPKR(item.pricePkr)}
                        </span>

                        {!availability.available ? (
                          <button
                            type="button"
                            disabled
                            aria-label={`${item.name} is out of stock`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#EFE9DF] px-4 py-2 text-xs font-bold text-[#8C8275] cursor-not-allowed whitespace-nowrap shrink-0"
                          >
                            <span>Unavailable</span>
                          </button>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            {activeModifiers.length > 0 && item.category !== "Beverages" && (
                              <button
                                type="button"
                                onClick={() => openCustomizeModal(item)}
                                title="Customize add-ons"
                                className="inline-flex items-center gap-1 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-2 text-xs font-semibold text-[#574E42] hover:border-[#1E1B18] hover:text-[#1E1B18] cursor-pointer"
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                                <span className="hidden sm:inline">Add-ons</span>
                              </button>
                            )}
                            {qtyInCart === 0 ? (
                              <button
                                type="button"
                                onClick={() => onAddToCart(item)}
                                aria-label={`Add ${item.name} to bucket`}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#1E1B18] transition-colors duration-150 hover:bg-[#FDE047] whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>Add</span>
                              </button>
                            ) : (
                              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/45 bg-[#FEF9C3]/75 p-1">
                                <button
                                  type="button"
                                  onClick={() => onUpdateCartQuantity(item.id, -1)}
                                  aria-label={`Decrease quantity of ${item.name}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#1E1B18] border border-[#E7E0D5] hover:border-[#1E1B18] cursor-pointer"
                                >
                                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <span className="min-w-[18px] text-center font-mono tabular-nums text-xs font-bold text-[#1E1B18]">
                                  {qtyInCart}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateCartQuantity(item.id, 1)}
                                  aria-label={`Increase quantity of ${item.name}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#1E1B18] text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
                                >
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Kitchen Quality Strip */}
        <section className="mx-auto max-w-[1280px] px-4 sm:px-6 py-12 border-t border-[#E7E0D5]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF9C3] text-[#B45309] border border-[#F59E0B]/30">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#1E1B18]">
                  Hand-Breaded Crispy Zingers
                </h3>
                <p className="mt-1 text-sm text-[#574E42] leading-relaxed">
                  Every fillet is dusted fresh in seasoned maida and fried golden upon your order confirmation.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#15803D] border border-[#25D366]/35">
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#1E1B18]">
                  Instant WhatsApp &amp; Live Tracking
                </h3>
                <p className="mt-1 text-sm text-[#574E42] leading-relaxed">
                  Track your order live from our Kitchen Display System and confirm in 1 tap on WhatsApp.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFE9DF] text-[#1E1B18] border border-[#E7E0D5]">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#1E1B18]">
                  Zone Delivery or Express Pickup
                </h3>
                <p className="mt-1 text-sm text-[#574E42] leading-relaxed">
                  Choose your Lahore delivery zone or book a 12-minute express pickup slot at Gulberg III.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* High-Conversion Editorial CTA Section */}
        <section
          id="order-cta"
          aria-labelledby="homepage-cta-heading"
          className="mx-auto max-w-[1280px] px-4 sm:px-6 pb-16 pt-4"
        >
          <div className="relative overflow-hidden rounded-[28px] bg-[#1E1B18] border border-[#342E27] shadow-[0_24px_60px_rgba(30,27,24,0.18)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-[#F59E0B]/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-[#F59E0B]/10 blur-3xl"
            />

            <div className="relative grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-10 p-7 sm:p-10 lg:p-12">
              <div className="lg:col-span-7 flex flex-col">
                <p className="text-xs font-semibold text-[#D97706] tracking-wide mb-3">
                  Gulberg III Kitchen · Open Daily 11:00 AM – 2:00 AM
                </p>
                <h2
                  id="homepage-cta-heading"
                  className="font-display font-extrabold tracking-tight text-[#FAF6EC] leading-[1.08]"
                  style={{ fontSize: "clamp(1.85rem, 3.3vw, 2.75rem)", textWrap: "balance" }}
                >
                  Hungry Now? Your Hot Crispy Bucket Is 22 Minutes Away.
                </h2>
                <p className="mt-4 text-sm sm:text-base text-[#D6CEC2] leading-relaxed max-w-xl">
                  Every fillet is dusted fresh and fried golden on confirmation. Order straight to your doorstep with free delivery above PKR 1,000, or grab a 12-minute express pickup.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCtaPrimaryOrder}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-6 py-3.5 text-sm font-bold text-[#1E1B18] transition-all duration-200 hover:bg-[#FDE047] hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047]"
                  >
                    <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {cartCount > 0
                        ? `Checkout Bucket (${formatPKR(cartSubtotal)})`
                        : featuredBoxDeal
                        ? `Order Zinger Box · ${formatPKR(featuredBoxDeal.pricePkr)}`
                        : "Order Now"}
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>

                  <a
                    href={quickWhatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-5 py-3.5 text-sm font-bold text-white transition-all duration-200 hover:bg-[#20BD5A] hover:-translate-y-0.5 whitespace-nowrap shrink-0 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Order on WhatsApp</span>
                  </a>

                  <a
                    href="tel:+923152959428"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#1E1B18] px-5 py-3.5 text-sm font-bold text-[#FDE047] transition-all duration-200 hover:bg-[#332E29] hover:-translate-y-0.5 whitespace-nowrap shrink-0 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                  >
                    <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Call Kitchen</span>
                  </a>
                </div>

                <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#B5ABA0]">
                  <span>Free delivery above PKR 1,000</span>
                  <span aria-hidden="true">·</span>
                  <span>Cash on delivery &amp; pickup</span>
                  <span aria-hidden="true">·</span>
                  <span>Earn loyalty points on every order</span>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#2A2520] shadow-[0_18px_40px_rgba(0,0,0,0.32)]">
                  <img
                    src="/assets/food/family-bucket.webp"
                    alt="BiteFlow Family Crunch Bucket Deal with twin crispy burgers, golden fries, dips, and chilled drinks"
                    width={680}
                    height={508}
                    loading="eager"
                    decoding="sync"
                    className="aspect-[4/3] w-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#1E1B18]/95 via-[#1E1B18]/55 to-transparent" />
                  <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold text-[#D97706]">
                        Most Ordered Group Feast · Save PKR 340
                      </p>
                      <p className="font-display text-base font-bold text-white leading-tight mt-0.5">
                        {familyBucketDeal?.name ?? "Family Crunch Bucket Deal"}
                      </p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-[#E5DAC2] mt-0.5">
                        {familyBucketDeal ? formatPKR(familyBucketDeal.pricePkr) : "PKR 2,150"}
                      </p>
                    </div>
                    {familyBucketDeal && (
                      <button
                        type="button"
                        disabled={!familyBucketAvail.available}
                        onClick={() => onAddToCart(familyBucketDeal)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                          familyBucketAvail.available
                            ? "bg-[#1E1B18] text-[#1E1B18] hover:bg-[#F59E0B] cursor-pointer"
                            : "bg-white/15 text-white/50 cursor-not-allowed"
                        }`}
                      >
                        <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{familyBucketAvail.available ? "Add Bucket" : "Out of Stock"}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Customize Add-ons Modal */}
      {customizingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Customize ${customizingItem.name}`}
        >
          <div
            className="fixed inset-0 bg-[#1E1B18]/50 backdrop-blur-[2px]"
            onClick={() => setCustomizingItem(null)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-[#E7E0D5] shadow-2xl overflow-hidden animate-tab-enter">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFE9DF] bg-[#FAF6EC]">
              <div>
                <h3 className="font-display text-base font-bold text-[#1E1B18]">
                  Customize {customizingItem.name}
                </h3>
                <p className="text-xs text-[#6B6359] mt-0.5">
                  Base price {formatPKR(customizingItem.pricePkr)} · Choose extra toppings &amp; sides
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomizingItem(null)}
                aria-label="Close customize modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#574E42] hover:bg-[#EFE9DF] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 max-h-72 overflow-y-auto">
              {activeModifiers.map((mod) => {
                const checked = selectedModifierIds.includes(mod.id);
                return (
                  <label
                    key={mod.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                      checked
                        ? "bg-[#FEF9C3]/70 border-[#F59E0B]"
                        : "bg-white border-[#E7E0D5] hover:border-[#C5BBAE]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleModifierId(mod.id)}
                        className="h-4 w-4 accent-[#1E1B18]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#1E1B18]">{mod.name}</p>
                        <p className="text-[11px] text-[#6B6359]">{mod.group}</p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#B45309]">
                      +{formatPKR(mod.pricePkr)}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-[#EFE9DF] bg-[#FAF6EC]">
              <div>
                <p className="text-[11px] text-[#6B6359]">Item Total</p>
                <p className="font-mono text-base font-bold text-[#1E1B18]">
                  {formatPKR(customizingItem.pricePkr + customizedExtraPrice)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleConfirmCustomizedAdd}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add to Bucket</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bucket Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 inset-x-4 sm:left-auto sm:right-6 z-30 flex justify-center sm:justify-end pointer-events-none">
          <button
            type="button"
            onClick={onOpenCart}
            className="pointer-events-auto inline-flex items-center gap-4 rounded-2xl bg-[#1E1B18] px-5 py-3 text-sm font-semibold text-[#F7F4EF] shadow-xl border border-white/15 transition-colors hover:bg-[#332E29] cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#D97706] shrink-0" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {cartCount} {cartCount === 1 ? "item" : "items"}
              </span>
            </span>
            <span className="text-white/30">|</span>
            <span className="font-mono tabular-nums text-[#D97706] font-bold">
              {formatPKR(cartSubtotal)}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-white">
              View Bucket <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>
        </div>
      )}

      <footer className="border-t border-[#E7E0D5] bg-[#EFE9DF]/60">
        <div className="mx-auto flex max-w-[1280px] flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 py-7 text-xs text-[#6B6359]">
          <p className="font-display font-extrabold text-sm text-[#1E1B18]">BiteFlow Burgers</p>
          <p>MM Alam Road, Gulberg III, Lahore · WhatsApp Kitchen Line: +92 315 2959428</p>
          <p>© {new Date().getFullYear()} BiteFlow Burgers</p>
        </div>
      </footer>
    </div>
  );
}

export { CustomerWebsite };
