import { useState } from "react";
import {
  Plus,
  Trash2,
  Eye,
  EyeOff,
  MapPin,
  Clock,
  Tag,
  Gift,
  PackageCheck,
  MessageCircle,
  ExternalLink
} from "lucide-react";
import { formatPKR } from "../../utils/storeLogic";
import { SearchableSelect } from "../ui/SearchableSelect";

function EcommerceAdminModule({
  screen, // 'web-tracker-admin' | 'web-menu-setup' | 'delivery-zones' | 'loyalty-promos'
  menu,
  inventory,
  orders,
  erp,
  onChangeOrderStatus,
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
  onOpenStorefront
}) {
  // Modifier form state
  const [modName, setModName] = useState("");
  const [modGroup, setModGroup] = useState("Extra Toppings");
  const [modPrice, setModPrice] = useState("80");
  const [modInvId, setModInvId] = useState("");
  const [modInvQty, setModInvQty] = useState("1");

  // Zone form state
  const [zoneName, setZoneName] = useState("");
  const [zoneFee, setZoneFee] = useState("150");
  const [zoneFreeAbove, setZoneFreeAbove] = useState("1200");
  const [zoneEta, setZoneEta] = useState("30");

  // Pickup slot state
  const [slotLabel, setSlotLabel] = useState("");
  const [slotCap, setSlotCap] = useState("15");

  // Promo form state
  const [promoCode, setPromoCode] = useState("");
  const [promoType, setPromoType] = useState("Percent");
  const [promoValue, setPromoValue] = useState("15");
  const [promoMinOrder, setPromoMinOrder] = useState("800");
  const [promoDesc, setPromoDesc] = useState("");

  // ==================== SCREEN 9: WEB CHECKOUT & LIVE ORDER TRACKER ====================
  if (screen === "web-tracker-admin") {
    const webOrders = orders.filter((o) => o.source === "Website" || o.source === "WhatsApp");
    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#1E1B18]">
              Web Checkout &amp; Customer Live Order Tracker
            </h2>
            <p className="text-xs text-[#6B6359]">
              Every status update here updates the customer&apos;s Live Order Tracker on the storefront in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenStorefront}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-4 py-2 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Customer Storefront
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {webOrders.map((order) => {
            const isCancelled = order.status === "Cancelled";
            return (
            <div
              key={order.id}
              className={`rounded-2xl bg-white border p-4 space-y-3 ${
                isCancelled ? "border-red-200 bg-red-50/30" : "border-[#E7E0D5]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-bold text-[#1E1B18]">#{order.orderNumber}</span>
                    {order.tokenNumber && (
                      <span className="rounded bg-[#FEF9C3] px-2 py-0.5 font-mono text-[11px] font-bold text-[#B45309]">
                        {order.tokenNumber}
                      </span>
                    )}
                    <span className="rounded bg-[#EFE9DF] px-2 py-0.5 text-[11px] font-semibold">
                      {order.fulfillmentType}
                    </span>
                    {isCancelled && (
                      <span className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                        Cancelled
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-[#1E1B18] mt-1">{order.customerName}</p>
                  <p className="text-[11px] text-[#6B6359]">
                    {order.deliveryZoneName ? `${order.deliveryZoneName} · ` : ""}
                    {order.pickupSlotLabel ? `${order.pickupSlotLabel} · ` : ""}
                    {order.deliveryAddress}
                  </p>
                </div>
                <span
                  className={`font-mono text-sm font-bold ${
                    isCancelled ? "line-through text-[#B91C1C]" : "text-[#B45309]"
                  }`}
                >
                  {formatPKR(order.totalPkr)}
                </span>
              </div>

              <div className="text-xs text-[#574E42] bg-[#FAF6EC] rounded-xl p-2.5 border border-[#EFE9DF]">
                {order.items.map((it, i) => (
                  <div key={i} className="flex justify-between">
                    <span>
                      {it.quantity}× {it.name}
                    </span>
                    <span className="font-mono">{formatPKR(it.pricePkr * it.quantity)}</span>
                  </div>
                ))}
              </div>

              {isCancelled ? (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-[#B91C1C]">
                  <strong>Cancelled by {order.cancelledBy || "Customer"}</strong>
                  {order.cancelReason ? ` · Reason: ${order.cancelReason}` : ""}
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-1.5">
                  {["Pending", "Preparing", "Ready", "Delivered", "Cancelled"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onChangeOrderStatus(order.id, st)}
                      className={`rounded-lg py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
                        order.status === st
                          ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                          : st === "Cancelled"
                          ? "bg-red-50 text-[#B91C1C] border-red-200 hover:bg-red-50"
                          : "bg-white text-[#574E42] border-[#E7E0D5] hover:border-[#1E1B18]"
                      }`}
                    >
                      {st === "Cancelled" ? "Cancel" : st}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-1 text-[11px] text-[#6B6359]">
                <span>Payment: {order.paymentMethod || "Cash on Delivery"}</span>
                {order.whatsappNumber && (
                  <a
                    href={`https://wa.me/${order.whatsappNumber.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
                      `Hi ${order.customerName}! Your BiteFlow order #${order.orderNumber} is currently: ${order.status}.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#15803D] hover:underline"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Send Status on WhatsApp
                  </a>
                )}
              </div>
            </div>
            );
          })}
          {webOrders.length === 0 && (
            <div className="col-span-full rounded-2xl bg-white border border-[#E7E0D5] p-10 text-center text-sm text-[#6B6359]">
              <PackageCheck className="h-8 w-8 mx-auto mb-2 text-[#B45309]" />
              No storefront orders yet. Place a test order from the Customer Website to track it here.
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== SCREEN 10: WEB MENU & MODIFIERS SETUP ====================
  if (screen === "web-menu-setup") {
    const hiddenSet = new Set(erp?.webMenuHiddenIds || []);
    const modifiers = erp?.modifiers || [];

    const handleCreateMod = (e) => {
      e.preventDefault();
      if (!modName.trim()) return;
      onAddModifier({
        name: modName.trim(),
        group: modGroup,
        pricePkr: Math.max(0, Number(modPrice) || 0),
        inventoryItemId: modInvId || null,
        deductQty: Number(modInvQty) || 0
      });
      setModName("");
      setModPrice("80");
      setModInvId("");
    };

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Storefront Menu Visibility */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC]">
            <h2 className="font-display text-sm font-bold text-[#1E1B18]">
              Storefront Menu Visibility ({menu.length - hiddenSet.size}/{menu.length} Live Online)
            </h2>
            <p className="text-xs text-[#6B6359]">
              Pause or publish dishes on the Customer Website without deleting their POS recipes.
            </p>
          </div>
          <div className="divide-y divide-[#F3EEE6] max-h-[540px] overflow-y-auto">
            {menu.map((item) => {
              const hidden = hiddenSet.has(item.id);
              return (
                <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className={`text-sm font-bold truncate ${hidden ? "text-[#8C8275] line-through" : "text-[#1E1B18]"}`}>
                      {item.name}
                    </p>
                    <p className="text-xs text-[#6B6359]">
                      {item.category} · <span className="font-mono font-semibold">{formatPKR(item.pricePkr)}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleWebMenuVisibility(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                      hidden
                        ? "bg-[#EFE9DF] border-[#D8CFC2] text-[#6B6359]"
                        : "bg-[#DCFCE7] border-emerald-200 text-[#15803D]"
                    }`}
                  >
                    {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {hidden ? "Hidden" : "Live on Web"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Modifiers & Add-ons CRUD */}
        <div className="lg:col-span-5 space-y-4">
          <form onSubmit={handleCreateMod} className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#1E1B18]">Add Modifier / Add-On</h3>
            <input
              type="text"
              required
              value={modName}
              onChange={(e) => setModName(e.target.value)}
              placeholder="e.g. Double Cheddar Melt"
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <SearchableSelect
                value={modGroup}
                onChange={(e) => setModGroup(e.target.value)}
                className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 text-xs"
              >
                <option value="Extra Toppings">Extra Toppings</option>
                <option value="Side Upgrades">Side Upgrades</option>
                <option value="Sauces & Dips">Sauces &amp; Dips</option>
              </SearchableSelect>
              <input
                type="number"
                min={0}
                value={modPrice}
                onChange={(e) => setModPrice(e.target.value)}
                placeholder="Price (PKR)"
                className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <SearchableSelect
                value={modInvId}
                onChange={(e) => setModInvId(e.target.value)}
                className="col-span-2 rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 text-xs"
              >
                <option value="">No stock link (optional)</option>
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    Deduct: {i.name} ({i.unit})
                  </option>
                ))}
              </SearchableSelect>
              <input
                type="number"
                step="0.05"
                min={0}
                value={modInvQty}
                onChange={(e) => setModInvQty(e.target.value)}
                placeholder="Qty"
                className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F59E0B] py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Modifier
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-[#E7E0D5] divide-y divide-[#F3EEE6]">
            {modifiers.map((m) => (
              <div key={m.id} className="p-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#1E1B18]">
                    {m.name} <span className="font-mono text-[#B45309]">+{formatPKR(m.pricePkr)}</span>
                  </p>
                  <p className="text-[11px] text-[#6B6359]">{m.group}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleModifier(m.id)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                      m.active !== false ? "bg-[#DCFCE7] text-[#15803D]" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {m.active !== false ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteModifier(m.id)}
                    className="h-7 w-7 rounded-lg text-[#786F63] hover:bg-red-50 hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ==================== SCREEN 11: DELIVERY ZONES & PICKUP SLOTS ====================
  if (screen === "delivery-zones") {
    const zones = erp?.deliveryZones || [];
    const slots = erp?.pickupSlots || [];

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!zoneName.trim()) return;
              onAddDeliveryZone({
                name: zoneName.trim(),
                feePkr: Math.max(0, Number(zoneFee) || 0),
                freeAbovePkr: Math.max(0, Number(zoneFreeAbove) || 0),
                etaMins: Math.max(10, Number(zoneEta) || 25)
              });
              setZoneName("");
            }}
            className="rounded-2xl bg-white border border-[#E7E0D5] p-4 grid grid-cols-2 sm:grid-cols-5 gap-2 items-end"
          >
            <div className="col-span-2">
              <label className="block text-[11px] font-bold text-[#574E42] mb-1">Zone Name</label>
              <input
                type="text"
                required
                value={zoneName}
                onChange={(e) => setZoneName(e.target.value)}
                placeholder="e.g. Johar Town"
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#574E42] mb-1">Fee (PKR)</label>
              <input
                type="number"
                value={zoneFee}
                onChange={(e) => setZoneFee(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#574E42] mb-1">Free ≥ PKR</label>
              <input
                type="number"
                value={zoneFreeAbove}
                onChange={(e) => setZoneFreeAbove(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-[#F59E0B] py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
            >
              Add Zone
            </button>
          </form>

          <div className="rounded-2xl bg-white border border-[#E7E0D5] divide-y divide-[#F3EEE6]">
            {zones.map((z) => (
              <div key={z.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-[#1E1B18]">{z.name}</p>
                    <p className="text-xs text-[#6B6359]">
                      Fee: <strong className="font-mono">{formatPKR(z.feePkr)}</strong> · Free ≥{" "}
                      <strong className="font-mono">{formatPKR(z.freeAbovePkr)}</strong> · ETA {z.etaMins} min
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleDeliveryZone(z.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                      z.active !== false ? "bg-[#DCFCE7] text-[#15803D]" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {z.active !== false ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDeliveryZone(z.id)}
                    className="h-7 w-7 rounded-lg text-[#786F63] hover:bg-red-50 hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pickup Slots */}
        <div className="lg:col-span-5 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!slotLabel.trim()) return;
              onAddPickupSlot({
                label: slotLabel.trim(),
                capacity: Math.max(1, Number(slotCap) || 12)
              });
              setSlotLabel("");
            }}
            className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-2.5"
          >
            <h3 className="font-display text-sm font-bold text-[#1E1B18]">Add Self-Pickup Slot</h3>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={slotLabel}
                onChange={(e) => setSlotLabel(e.target.value)}
                placeholder="e.g. Late Night (11:00 PM – 1:00 AM)"
                className="flex-1 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs"
              />
              <input
                type="number"
                value={slotCap}
                onChange={(e) => setSlotCap(e.target.value)}
                className="w-16 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2 py-2 text-xs font-mono"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#1E1B18] px-3.5 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
              >
                Add
              </button>
            </div>
          </form>

          <div className="rounded-2xl bg-white border border-[#E7E0D5] divide-y divide-[#F3EEE6]">
            {slots.map((s) => (
              <div key={s.id} className="p-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-[#B45309]" />
                  <div>
                    <p className="text-xs font-bold text-[#1E1B18]">{s.label}</p>
                    <p className="text-[11px] text-[#6B6359]">
                      Booked: {s.bookedCount} / {s.capacity}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onTogglePickupSlot(s.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                    s.active !== false ? "bg-[#DCFCE7] text-[#15803D]" : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {s.active !== false ? "Open" : "Closed"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ==================== SCREEN 12: LOYALTY & PROMO CODES MANAGER ====================
  const promos = erp?.promoCodes || [];
  const loyalty = erp?.loyaltySettings || {
    enabled: true,
    pkrPerPoint: 50,
    pointRedemptionValuePkr: 1,
    minRedeemPoints: 50
  };
  const customers = erp?.customers || [];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Promo Codes CRUD */}
        <div className="lg:col-span-7 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!promoCode.trim()) return;
              onAddPromoCode({
                code: promoCode.trim().toUpperCase(),
                discountType: promoType,
                value: Math.max(1, Number(promoValue) || 10),
                minOrderPkr: Math.max(0, Number(promoMinOrder) || 0),
                description: promoDesc.trim() || `${promoValue}${promoType === "Percent" ? "%" : " PKR"} off`
              });
              setPromoCode("");
              setPromoDesc("");
            }}
            className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-3"
          >
            <h3 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-1.5">
              <Tag className="h-4 w-4 text-[#B45309]" />
              Create Promo Code (Synced Live to Storefront &amp; POS)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input
                type="text"
                required
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="CODE (e.g. BURGER20)"
                className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono font-bold uppercase"
              />
              <SearchableSelect
                value={promoType}
                onChange={(e) => setPromoType(e.target.value)}
                className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 text-xs"
              >
                <option value="Percent">Percent (%)</option>
                <option value="Fixed">Fixed (PKR)</option>
              </SearchableSelect>
              <input
                type="number"
                min={1}
                value={promoValue}
                onChange={(e) => setPromoValue(e.target.value)}
                placeholder="Value"
                className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono"
              />
              <input
                type="number"
                min={0}
                value={promoMinOrder}
                onChange={(e) => setPromoMinOrder(e.target.value)}
                placeholder="Min Order PKR"
                className="rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={promoDesc}
                onChange={(e) => setPromoDesc(e.target.value)}
                placeholder="Short campaign description..."
                className="flex-1 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
              >
                Publish Promo
              </button>
            </div>
          </form>

          <div className="rounded-2xl bg-white border border-[#E7E0D5] divide-y divide-[#F3EEE6]">
            {promos.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-extrabold text-[#1E1B18] bg-[#FEF9C3] px-2 py-0.5 rounded">
                      {p.code}
                    </span>
                    <span className="text-xs font-bold text-[#B45309]">
                      {p.discountType === "Percent" ? `${p.value}% OFF` : `${formatPKR(p.value)} OFF`}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B6359] mt-1">
                    {p.description} · Min {formatPKR(p.minOrderPkr)} · Used {p.usedCount}/{p.maxUses}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onTogglePromoCode(p.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                      p.active !== false ? "bg-[#DCFCE7] text-[#15803D]" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {p.active !== false ? "Active" : "Disabled"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePromoCode(p.id)}
                    className="h-7 w-7 rounded-lg text-[#786F63] hover:bg-red-50 hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Loyalty Settings & Member Directory */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-1.5">
                <Gift className="h-4 w-4 text-[#B45309]" />
                Loyalty Points Rules
              </h3>
              <button
                type="button"
                onClick={() => onUpdateLoyaltySettings({ ...loyalty, enabled: !loyalty.enabled })}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                  loyalty.enabled ? "bg-[#DCFCE7] text-[#15803D]" : "bg-gray-100 text-gray-600"
                }`}
              >
                {loyalty.enabled ? "Enabled" : "Paused"}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block text-[11px] text-[#6B6359] mb-1">PKR per 1 Pt</label>
                <input
                  type="number"
                  min={10}
                  value={loyalty.pkrPerPoint}
                  onChange={(e) =>
                    onUpdateLoyaltySettings({ ...loyalty, pkrPerPoint: Math.max(10, Number(e.target.value) || 50) })
                  }
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-1.5 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#6B6359] mb-1">1 Pt Value (PKR)</label>
                <input
                  type="number"
                  min={1}
                  value={loyalty.pointRedemptionValuePkr}
                  onChange={(e) =>
                    onUpdateLoyaltySettings({
                      ...loyalty,
                      pointRedemptionValuePkr: Math.max(1, Number(e.target.value) || 1)
                    })
                  }
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-1.5 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#6B6359] mb-1">Min Redeem Pts</label>
                <input
                  type="number"
                  min={10}
                  value={loyalty.minRedeemPoints}
                  onChange={(e) =>
                    onUpdateLoyaltySettings({
                      ...loyalty,
                      minRedeemPoints: Math.max(10, Number(e.target.value) || 50)
                    })
                  }
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-1.5 font-mono font-bold"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EFE9DF] bg-[#FAF6EC]">
              <h3 className="font-display text-xs font-bold text-[#1E1B18]">
                Customer Loyalty Directory ({customers.length})
              </h3>
            </div>
            <div className="divide-y divide-[#F3EEE6] max-h-72 overflow-y-auto">
              {customers.map((c) => (
                <div key={c.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#1E1B18]">
                      {c.name}{" "}
                      <span className="rounded bg-[#FEF9C3] px-1.5 py-0.5 text-[10px] text-[#B45309]">
                        {c.tier}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#6B6359]">
                      {c.phone} · {c.ordersCount} orders · Last {c.lastOrderDate}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-[#15803D]">{c.loyaltyPoints} pts</p>
                    <p className="font-mono text-[11px] text-[#6B6359]">{formatPKR(c.totalSpentPkr)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export { EcommerceAdminModule };
