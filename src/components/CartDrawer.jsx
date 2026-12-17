import { useEffect, useMemo, useState } from "react";
import {
  X,
  Plus,
  Minus,
  Trash2,
  MessageCircle,
  CheckCircle2,
  ExternalLink,
  ArrowRight,
  ShoppingBag,
  Tag,
  Gift,
  CreditCard,
  Banknote,
  MapPin,
  Clock,
  XCircle,
  AlertTriangle
} from "lucide-react";
import {
  CUSTOMER_CANCEL_REASONS,
  buildCustomerOrderWhatsAppMessage,
  buildCustomerOrderWhatsAppUrl,
  calculateCartSubtotal,
  canCustomerCancelOrder,
  formatPKR,
  validateCheckoutForm
} from "../utils/storeLogic";
import {
  calculateZoneDeliveryFee,
  validateAndApplyPromoCode
} from "../utils/erpExtensions";
import { RESTAURANT_WHATSAPP_NUMBER } from "../data/seedData";
import { SearchableSelect } from "./ui/SearchableSelect";

const INITIAL_FORM = {
  customerName: "",
  deliveryAddress: "",
  whatsappNumber: ""
};

function CartDrawer({
  isOpen,
  cart,
  orders = [],
  erp,
  integrationStatus,
  fulfillmentType,
  onChangeFulfillment,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onPlaceOrder,
  onCancelOrder,
  onViewAdminOrders
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [placedOrder, setPlacedOrder] = useState(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState(CUSTOMER_CANCEL_REASONS[0]);
  const [cancelError, setCancelError] = useState("");
  const [selectedZoneId, setSelectedZoneId] = useState(
    () => erp?.deliveryZones?.find((z) => z.active !== false)?.id || ""
  );
  const [selectedSlotId, setSelectedSlotId] = useState(
    () => erp?.pickupSlots?.find((s) => s.active !== false)?.id || ""
  );
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoFeedback, setPromoFeedback] = useState(null);
  const [redeemPoints, setRedeemPoints] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("Cash on Delivery");

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const activeZones = useMemo(
    () => (erp?.deliveryZones || []).filter((z) => z.active !== false),
    [erp?.deliveryZones]
  );
  const activeSlots = useMemo(
    () => (erp?.pickupSlots || []).filter((s) => s.active !== false),
    [erp?.pickupSlots]
  );

  const selectedZone = activeZones.find((z) => z.id === selectedZoneId) || activeZones[0] || null;
  const selectedSlot = activeSlots.find((s) => s.id === selectedSlotId) || activeSlots[0] || null;

  const matchedCustomer = useMemo(() => {
    const cleanPhone = form.whatsappNumber.replace(/\s+/g, "").toLowerCase();
    if (cleanPhone.length < 7) return null;
    return (erp?.customers || []).find((c) =>
      c.phone.replace(/\s+/g, "").toLowerCase().includes(cleanPhone.slice(-7))
    );
  }, [erp?.customers, form.whatsappNumber]);

  if (!isOpen) return null;

  const subtotal = calculateCartSubtotal(cart);
  const promoDiscount = appliedPromo ? appliedPromo.discountPkr : 0;
  const loyaltySettings = erp?.loyaltySettings || {
    enabled: true,
    pkrPerPoint: 50,
    pointRedemptionValuePkr: 1,
    minRedeemPoints: 50
  };
  const canRedeemPoints =
    loyaltySettings.enabled &&
    matchedCustomer &&
    matchedCustomer.loyaltyPoints >= loyaltySettings.minRedeemPoints;
  const loyaltyDiscount =
    redeemPoints && canRedeemPoints
      ? Math.min(
          Math.floor(subtotal * 0.25),
          Math.round(matchedCustomer.loyaltyPoints * loyaltySettings.pointRedemptionValuePkr)
        )
      : 0;
  const pointsRedeemed =
    loyaltyDiscount > 0
      ? Math.ceil(loyaltyDiscount / Math.max(1, loyaltySettings.pointRedemptionValuePkr))
      : 0;

  const totalDiscount = Math.min(subtotal, promoDiscount + loyaltyDiscount);
  const deliveryFee = calculateZoneDeliveryFee(subtotal - totalDiscount, fulfillmentType, selectedZone);
  const taxRatePct = erp?.systemSettings?.taxRatePct ?? 16;
  const taxInclusive = erp?.systemSettings?.taxInclusive ?? true;
  const taxableBase = Math.max(0, subtotal - totalDiscount);
  const taxAmount = taxInclusive
    ? Math.round((taxableBase * taxRatePct) / (100 + taxRatePct))
    : Math.round((taxableBase * taxRatePct) / 100);
  const grandTotal = taxInclusive
    ? taxableBase + deliveryFee
    : taxableBase + taxAmount + deliveryFee;

  const gatewayConnected = Boolean(integrationStatus?.paymentGateway?.connected);

  const handleApplyPromo = () => {
    const res = validateAndApplyPromoCode(promoInput, subtotal, erp?.promoCodes || []);
    if (!res.valid) {
      setAppliedPromo(null);
      setPromoFeedback({ ok: false, message: res.reason });
      return;
    }
    setAppliedPromo(res);
    setPromoFeedback({
      ok: true,
      message: `${res.promo.code} applied (-${formatPKR(res.discountPkr)})`
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (cart.length === 0) return;
    const validationErrors = validateCheckoutForm(form, fulfillmentType);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    const order = onPlaceOrder({
      ...form,
      deliveryZoneName: fulfillmentType === "Delivery" ? selectedZone?.name : undefined,
      pickupSlotLabel: fulfillmentType === "Pickup" ? selectedSlot?.label : undefined,
      deliveryFeePkr: deliveryFee,
      discountPkr: totalDiscount,
      promoCode: appliedPromo?.promo?.code,
      pointsRedeemed,
      taxPkr: taxAmount,
      totalPkr: grandTotal,
      paymentMethod: fulfillmentType === "Pickup" && paymentMethod === "Cash on Delivery"
        ? "Cash at Counter"
        : paymentMethod
    });
    setPlacedOrder(order);
    setConfirmingCancel(false);
    setCancelReason(CUSTOMER_CANCEL_REASONS[0]);
    setCancelError("");
    setForm(INITIAL_FORM);
    setPromoInput("");
    setAppliedPromo(null);
    setPromoFeedback(null);
    setRedeemPoints(false);
  };

  const handleClose = () => {
    setPlacedOrder(null);
    setConfirmingCancel(false);
    setCancelError("");
    setErrors({});
    onClose();
  };

  const livePlacedOrder = placedOrder
    ? orders.find((o) => o.id === placedOrder.id) || placedOrder
    : null;
  const cancelCheck = livePlacedOrder
    ? canCustomerCancelOrder(livePlacedOrder)
    : { allowed: false, reason: "" };
  const isPlacedCancelled = livePlacedOrder?.status === "Cancelled";

  const handleConfirmCancelPlaced = () => {
    if (!livePlacedOrder || !onCancelOrder) return;
    const res = onCancelOrder(livePlacedOrder.id, cancelReason, "Customer");
    if (res && !res.ok) {
      setCancelError(res.error || "Unable to cancel order.");
      return;
    }
    setConfirmingCancel(false);
    setCancelError("");
  };

  const whatsappUrl = livePlacedOrder
    ? buildCustomerOrderWhatsAppUrl(livePlacedOrder, RESTAURANT_WHATSAPP_NUMBER)
    : "";
  const whatsappPreview = livePlacedOrder ? buildCustomerOrderWhatsAppMessage(livePlacedOrder) : "";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Bucket Cart and Web Checkout"
    >
      <div
        className="fixed inset-0 bg-[#1E1B18]/45 backdrop-blur-[2px] transition-opacity duration-200"
        onClick={handleClose}
      />

      <div className="animate-drawer-in relative z-10 flex h-full w-full max-w-md flex-col bg-[#F7F4EF] shadow-2xl border-l border-[#E7E0D5]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#E7E0D5]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1E1B18]">
              {livePlacedOrder
                ? isPlacedCancelled
                  ? "Order Cancelled"
                  : "Order Confirmed!"
                : "Your BiteFlow Bucket"}
            </h2>
            <p className="text-xs text-[#6B6359] mt-0.5">
              {livePlacedOrder
                ? isPlacedCancelled
                  ? `#${livePlacedOrder.orderNumber} · Cancelled & Synced to Admin`
                  : `#${livePlacedOrder.orderNumber}${livePlacedOrder.tokenNumber ? ` · Token ${livePlacedOrder.tokenNumber}` : ""} · Synced to KDS`
                : `${fulfillmentType} · Live Kitchen & WhatsApp Checkout`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close bucket drawer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#574E42] hover:bg-[#EFE9DF] hover:text-[#1E1B18] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {livePlacedOrder ? (
            <div className="space-y-5 animate-tab-enter">
              {isPlacedCancelled ? (
                <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-start gap-3">
                  <XCircle className="h-5 w-5 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-[#B91C1C]">
                      Order #{livePlacedOrder.orderNumber} Cancelled
                    </p>
                    <p className="text-xs text-[#B91C1C] mt-1 leading-relaxed">
                      Reason: <strong>{livePlacedOrder.cancelReason || "Cancelled by customer"}</strong>.
                      Removed from the Kitchen Display &amp; synced live with Restaurant Admin.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#DCFCE7] border border-[#25D366]/40 p-4 flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-[#15803D]">
                      Order #{livePlacedOrder.orderNumber} Placed — {livePlacedOrder.status}
                    </p>
                    <p className="text-xs text-[#15803D] mt-1 leading-relaxed">
                      Synced live into the Kitchen Display System &amp; Order Tracker. Earned{" "}
                      <strong>+{Math.floor(livePlacedOrder.totalPkr / (loyaltySettings.pkrPerPoint || 50))}</strong>{" "}
                      loyalty points!
                    </p>
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-2.5 text-xs">
                <div className="flex justify-between text-[#6B6359]">
                  <span>Customer</span>
                  <span className="font-semibold text-[#1E1B18]">{livePlacedOrder.customerName}</span>
                </div>
                <div className="flex justify-between text-[#6B6359]">
                  <span>Phone</span>
                  <span className="font-mono tabular-nums text-[#1E1B18]">{livePlacedOrder.whatsappNumber}</span>
                </div>
                <div className="flex justify-between gap-4 text-[#6B6359]">
                  <span className="shrink-0">{livePlacedOrder.fulfillmentType}</span>
                  <span className="text-right text-[#1E1B18]">
                    {livePlacedOrder.deliveryZoneName
                      ? `${livePlacedOrder.deliveryZoneName} — ${livePlacedOrder.deliveryAddress}`
                      : livePlacedOrder.pickupSlotLabel
                      ? `${livePlacedOrder.pickupSlotLabel} (${livePlacedOrder.deliveryAddress})`
                      : livePlacedOrder.deliveryAddress}
                  </span>
                </div>
                <div className="flex justify-between text-[#6B6359]">
                  <span>Payment</span>
                  <span className="font-semibold text-[#1E1B18]">{livePlacedOrder.paymentMethod || "Cash on Delivery"}</span>
                </div>
                <div className="pt-2.5 border-t border-[#F3EEE6] space-y-1.5 text-sm">
                  {livePlacedOrder.items.map((item, idx) => (
                    <div key={`${item.menuItemId}-${idx}`} className="flex items-center justify-between">
                      <span className="text-[#1E1B18]">
                        <span className="font-mono tabular-nums text-[#B45309] font-bold mr-1.5">
                          {item.quantity}×
                        </span>
                        {item.name}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#1E1B18]">
                        {formatPKR(item.pricePkr * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-2.5 border-t border-[#E7E0D5] flex items-center justify-between text-sm font-bold text-[#1E1B18]">
                  <span>{isPlacedCancelled ? "Cancelled Total" : "Total Payable"}</span>
                  <span
                    className={`font-mono tabular-nums text-base ${
                      isPlacedCancelled ? "line-through text-[#B91C1C]" : "text-[#1E1B18]"
                    }`}
                  >
                    {formatPKR(livePlacedOrder.totalPkr)}
                  </span>
                </div>
              </div>

              {!isPlacedCancelled && (
                <div className="rounded-2xl bg-[#EFE9DF]/70 border border-[#E7E0D5] p-4">
                  <p className="text-xs font-bold text-[#574E42] mb-2">Pre-Filled WhatsApp Preview</p>
                  <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#3B3630] bg-white rounded-xl p-3 border border-[#E7E0D5] max-h-40 overflow-y-auto">
                    {whatsappPreview}
                  </pre>
                </div>
              )}

              {/* Inline Cancel Order Confirmation */}
              {!isPlacedCancelled && confirmingCancel && (
                <div className="rounded-2xl bg-red-50/90 border border-red-200 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-bold text-[#B91C1C]">
                        Cancel Order #{livePlacedOrder.orderNumber}?
                      </p>
                      <p className="text-[11px] text-[#B91C1C] mt-0.5">
                        Select a reason below. The kitchen and admin will be notified immediately.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Cancellation reason">
                    {CUSTOMER_CANCEL_REASONS.map((reason) => {
                      const active = cancelReason === reason;
                      return (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => setCancelReason(reason)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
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
                  {cancelError && <p className="text-[11px] font-semibold text-[#B91C1C]">{cancelError}</p>}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleConfirmCancelPlaced}
                      className="flex-1 rounded-xl bg-red-600 hover:bg-red-600 px-3.5 py-2.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Confirm Cancellation
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmingCancel(false);
                        setCancelError("");
                      }}
                      className="rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2.5 text-xs font-bold text-[#1E1B18] hover:border-[#1E1B18] cursor-pointer"
                    >
                      Keep Order
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                {!isPlacedCancelled && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="open-whatsapp-confirmation-link"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#1EBE5D]"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Open WhatsApp Confirmation</span>
                    <span className="text-xs font-mono opacity-90">(+92 315 2959428)</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                )}

                {!isPlacedCancelled && onCancelOrder && (
                  cancelCheck.allowed ? (
                    !confirmingCancel && (
                      <button
                        type="button"
                        onClick={() => setConfirmingCancel(true)}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-bold text-[#B91C1C] transition-colors hover:bg-red-50 hover:border-red-200 cursor-pointer"
                      >
                        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Cancel Order</span>
                      </button>
                    )
                  ) : (
                    <p className="rounded-xl bg-[#EFE9DF] px-3.5 py-2.5 text-[11px] text-[#574E42] text-center">
                      {cancelCheck.reason}
                    </p>
                  )
                )}

                {isPlacedCancelled && (
                  <button
                    type="button"
                    onClick={handleClose}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E1B18] px-5 py-3.5 text-sm font-bold text-[#FDE047] transition-colors hover:bg-[#332E29] cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Place a New Order</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onViewAdminOrders();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8CFC2] bg-white px-5 py-3 text-sm font-semibold text-[#1E1B18] transition-colors hover:border-[#1E1B18] cursor-pointer"
                >
                  <span>View Order in Admin Queue</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-16">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFE9DF] text-[#6B6359] mb-4">
                <ShoppingBag className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#1E1B18]">Your bucket is empty</h3>
              <p className="mt-1.5 text-sm text-[#6B6359] max-w-xs">
                Add Crispy Zingers, Box Deals, or Masala Fries to start your order.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-6 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
              >
                Browse Menu
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Fulfillment Toggle */}
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#EFE9DF] p-1 border border-[#E7E0D5]">
                {["Delivery", "Pickup"].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeFulfillment(m)}
                    className={`rounded-lg py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      fulfillmentType === m ? "bg-[#1E1B18] text-[#FDE047] shadow-xs" : "text-[#574E42]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {/* Zone or Pickup Slot Picker */}
              {fulfillmentType === "Delivery" && activeZones.length > 0 && (
                <div className="rounded-2xl bg-white border border-[#E7E0D5] p-3.5">
                  <label
                    htmlFor="checkout-zone"
                    className="flex items-center gap-1.5 text-xs font-bold text-[#3B3630] mb-1.5"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                    Delivery Zone
                  </label>
                  <SearchableSelect
                    id="checkout-zone"
                    value={selectedZone?.id || ""}
                    onChange={(e) => setSelectedZoneId(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-semibold text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none"
                  >
                    {activeZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} · {z.etaMins} min · Fee {formatPKR(z.feePkr)} (Free ≥ {formatPKR(z.freeAbovePkr)})
                      </option>
                    ))}
                  </SearchableSelect>
                </div>
              )}

              {fulfillmentType === "Pickup" && activeSlots.length > 0 && (
                <div className="rounded-2xl bg-white border border-[#E7E0D5] p-3.5">
                  <label
                    htmlFor="checkout-slot"
                    className="flex items-center gap-1.5 text-xs font-bold text-[#3B3630] mb-1.5"
                  >
                    <Clock className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                    Pickup Slot
                  </label>
                  <SearchableSelect
                    id="checkout-slot"
                    value={selectedSlot?.id || ""}
                    onChange={(e) => setSelectedSlotId(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-semibold text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none"
                  >
                    {activeSlots.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label} ({s.bookedCount}/{s.capacity} booked)
                      </option>
                    ))}
                  </SearchableSelect>
                </div>
              )}

              {/* Cart Items */}
              <ul className="divide-y divide-[#EFE9DF] rounded-2xl bg-white border border-[#E7E0D5]">
                {cart.map((item) => (
                  <li key={item.cartKey || item.menuItemId} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#1E1B18] truncate">{item.name}</p>
                      {item.modifiers && item.modifiers.length > 0 && (
                        <p className="text-[11px] text-[#B45309] truncate">
                          + {item.modifiers.map((m) => m.name).join(", ")}
                        </p>
                      )}
                      <p className="font-mono tabular-nums text-xs text-[#6B6359] mt-0.5">
                        {formatPKR(item.pricePkr)} each
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="inline-flex items-center gap-1 rounded-lg bg-[#F7F4EF] border border-[#E7E0D5] p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.cartKey || item.menuItemId, -1)}
                          aria-label={`Decrease ${item.name} quantity`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#1E1B18] hover:bg-white cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-[18px] text-center font-mono tabular-nums text-xs font-bold text-[#1E1B18]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.cartKey || item.menuItemId, 1)}
                          aria-label={`Increase ${item.name} quantity`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#1E1B18] hover:bg-white cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.cartKey || item.menuItemId)}
                        aria-label={`Remove ${item.name} from bucket`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#786F63] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Promo Code */}
              <div className="rounded-2xl bg-white border border-[#E7E0D5] p-3.5">
                <label htmlFor="checkout-promo" className="flex items-center gap-1.5 text-xs font-bold text-[#3B3630] mb-1.5">
                  <Tag className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                  Promo Code
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="checkout-promo"
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="e.g. ZINGER15 or WELCOME200"
                    className="flex-1 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono font-bold uppercase text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="rounded-xl bg-[#1E1B18] px-3.5 py-2 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoFeedback && (
                  <p className={`mt-1.5 text-[11px] font-semibold ${promoFeedback.ok ? "text-[#15803D]" : "text-[#B91C1C]"}`}>
                    {promoFeedback.message}
                  </p>
                )}
              </div>

              {/* Totals Breakdown */}
              <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-2 text-xs">
                <div className="flex justify-between text-[#574E42]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums font-semibold text-[#1E1B18]">
                    {formatPKR(subtotal)}
                  </span>
                </div>
                {totalDiscount > 0 && (
                  <div className="flex justify-between text-[#15803D]">
                    <span>Discount {appliedPromo ? `(${appliedPromo.promo.code})` : ""}</span>
                    <span className="font-mono tabular-nums font-bold">-{formatPKR(totalDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#574E42]">
                  <span>{fulfillmentType === "Pickup" ? "Pickup Fee" : `Delivery (${selectedZone?.name || "Zone"})`}</span>
                  <span className="font-mono tabular-nums font-semibold text-[#15803D]">
                    {deliveryFee === 0 ? "Free" : formatPKR(deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-[#6B6359]">
                  <span>Sales Tax ({taxRatePct}% {taxInclusive ? "incl." : "excl."})</span>
                  <span className="font-mono tabular-nums">{formatPKR(taxAmount)}</span>
                </div>
                <div className="pt-2.5 border-t border-[#E7E0D5] flex justify-between text-sm font-bold text-[#1E1B18]">
                  <span>Total Payable</span>
                  <span className="font-mono tabular-nums text-base text-[#B45309]">
                    {formatPKR(grandTotal)}
                  </span>
                </div>
              </div>

              {/* Customer Details & Payment Method */}
              <form id="checkout-form" onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <h3 className="font-display text-sm font-bold text-[#1E1B18]">
                  Checkout &amp; Payment Details
                </h3>

                <div>
                  <label htmlFor="checkout-name" className="block text-xs font-semibold text-[#3B3630] mb-1">
                    Full Name
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    value={form.customerName}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, customerName: e.target.value }));
                      if (errors.customerName) setErrors((prev) => ({ ...prev, customerName: void 0 }));
                    }}
                    placeholder="e.g. Bilal Ahmed"
                    className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#1E1B18] focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60 ${
                      errors.customerName ? "border-red-200" : "border-[#D8CFC2] focus:border-[#F59E0B]"
                    }`}
                  />
                  {errors.customerName && <p className="mt-1 text-xs text-[#B91C1C]">{errors.customerName}</p>}
                </div>

                <div>
                  <label htmlFor="checkout-whatsapp" className="block text-xs font-semibold text-[#3B3630] mb-1">
                    Phone / WhatsApp Number (Loyalty Lookup)
                  </label>
                  <input
                    id="checkout-whatsapp"
                    type="tel"
                    value={form.whatsappNumber}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, whatsappNumber: e.target.value }));
                      if (errors.whatsappNumber) setErrors((prev) => ({ ...prev, whatsappNumber: void 0 }));
                    }}
                    placeholder="+92 300 4567890"
                    className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm font-mono text-[#1E1B18] focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60 ${
                      errors.whatsappNumber ? "border-red-200" : "border-[#D8CFC2] focus:border-[#F59E0B]"
                    }`}
                  />
                  {errors.whatsappNumber && <p className="mt-1 text-xs text-[#B91C1C]">{errors.whatsappNumber}</p>}
                  {matchedCustomer && (
                    <div className="mt-2 rounded-xl bg-[#FEF9C3]/75 border border-[#F59E0B]/40 p-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#B45309] font-semibold">
                        <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {matchedCustomer.name} ({matchedCustomer.tier}): {matchedCustomer.loyaltyPoints} pts
                      </span>
                      {canRedeemPoints && (
                        <label className="inline-flex items-center gap-1.5 font-bold text-[#1E1B18] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={redeemPoints}
                            onChange={(e) => setRedeemPoints(e.target.checked)}
                            className="accent-[#1E1B18]"
                          />
                          Redeem
                        </label>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="checkout-address" className="block text-xs font-semibold text-[#3B3630] mb-1">
                    {fulfillmentType === "Pickup" ? "Pickup Note (Optional)" : "Delivery Address"}
                  </label>
                  <textarea
                    id="checkout-address"
                    rows={2}
                    value={form.deliveryAddress}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, deliveryAddress: e.target.value }));
                      if (errors.deliveryAddress) setErrors((prev) => ({ ...prev, deliveryAddress: void 0 }));
                    }}
                    placeholder={
                      fulfillmentType === "Pickup"
                        ? "e.g. Arriving in 15 mins, silver Civic"
                        : "House / Flat #, Street, Block & Area"
                    }
                    className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#1E1B18] focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60 ${
                      errors.deliveryAddress ? "border-red-200" : "border-[#D8CFC2] focus:border-[#F59E0B]"
                    }`}
                  />
                  {errors.deliveryAddress && <p className="mt-1 text-xs text-[#B91C1C]">{errors.deliveryAddress}</p>}
                </div>

                {/* Payment Method Selector (Honest Gateway Status) */}
                <div>
                  <p className="block text-xs font-semibold text-[#3B3630] mb-1.5">Payment Method</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("Cash on Delivery")}
                      className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs font-bold cursor-pointer ${
                        paymentMethod === "Cash on Delivery"
                          ? "bg-[#FEF9C3] border-[#F59E0B] text-[#1E1B18]"
                          : "bg-white border-[#E7E0D5] text-[#574E42]"
                      }`}
                    >
                      <Banknote className="h-4 w-4 text-[#15803D] shrink-0" aria-hidden="true" />
                      <span>{fulfillmentType === "Pickup" ? "Cash at Counter" : "Cash on Delivery"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!gatewayConnected}
                      onClick={() => gatewayConnected && setPaymentMethod("Online Card")}
                      className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs font-bold ${
                        !gatewayConnected
                          ? "bg-[#EFE9DF]/70 border-[#E7E0D5] text-[#8C8275] cursor-not-allowed"
                          : paymentMethod === "Online Card"
                          ? "bg-[#FEF9C3] border-[#F59E0B] text-[#1E1B18] cursor-pointer"
                          : "bg-white border-[#E7E0D5] text-[#574E42] cursor-pointer"
                      }`}
                    >
                      <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <span className="block">Online Card</span>
                        <span className="text-[10px] font-normal">
                          {gatewayConnected ? integrationStatus.paymentGateway.provider : "Not configured"}
                        </span>
                      </div>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Sticky Primary Checkout Footer */}
        {!placedOrder && cart.length > 0 && (
          <div className="border-t border-[#E7E0D5] bg-white px-6 py-4">
            <button
              type="submit"
              form="checkout-form"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#1EBE5D] cursor-pointer"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Place Order · {formatPKR(grandTotal)}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export { CartDrawer };
