import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChefHat,
  LayoutGrid,
  List,
  PackageMinus,
  Plus,
  Search,
  Trash2,
  XCircle
} from "lucide-react";
import {
  formatPKR,
  formatRelativeTime,
  getAllowedOrderStatuses,
  isOrderStatusLocked
} from "../../utils/storeLogic";
import { FoodArtwork } from "../FoodArtwork";
import { SearchableSelect } from "../ui/SearchableSelect";
const NEXT_STATUS_MAP = {
  Pending: "Preparing",
  Preparing: "Ready",
  Ready: "Delivered",
  "Out for Delivery": "Delivered",
  Delivered: null,
  Cancelled: null
};
function classifyOrderChannel(order) {
  if (order.source === "Website") return "Online";
  const src = (order.source || "").toLowerCase();
  const ful = (order.fulfillmentType || "").toLowerCase();
  if (src.includes("dine") || ful === "dine-in") return "Dine-In";
  return "Takeaway";
}
function LiveOrdersTab({
  orders,
  initialViewMode = "table",
  onChangeOrderStatus,
  onDeleteOrder,
  onOpenPosModal
}) {
  const [channelFilter, setChannelFilter] = useState("All");
  const [viewMode, setViewMode] = useState(initialViewMode);
  const [showCompletedInKds, setShowCompletedInKds] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  useEffect(() => {
    setViewMode(initialViewMode);
  }, [initialViewMode]);

  const dineInCount = orders.filter((o) => o.status !== "Cancelled" && classifyOrderChannel(o) === "Dine-In").length;
  const takeawayCount = orders.filter((o) => o.status !== "Cancelled" && classifyOrderChannel(o) === "Takeaway").length;
  const onlineCount = orders.filter((o) => o.status !== "Cancelled" && classifyOrderChannel(o) === "Online").length;
  const cancelledCount = orders.filter((o) => o.status === "Cancelled").length;
  const completedInKdsCount = orders.filter((o) => isOrderStatusLocked(o.status)).length;

  const filteredOrders = orders.filter((order) => {
    if (viewMode === "kds" && !showCompletedInKds && channelFilter !== "Cancelled" && isOrderStatusLocked(order.status)) {
      return false;
    }
    if (channelFilter === "Online" && classifyOrderChannel(order) !== "Online") return false;
    if (channelFilter === "Dine-In" && classifyOrderChannel(order) !== "Dine-In") return false;
    if (channelFilter === "Takeaway" && classifyOrderChannel(order) !== "Takeaway") return false;
    if (channelFilter === "Cancelled" && order.status !== "Cancelled") return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return order.orderNumber.toLowerCase().includes(q) || order.customerName.toLowerCase().includes(q) || order.whatsappNumber.toLowerCase().includes(q) || order.items.some((i) => i.name.toLowerCase().includes(q));
  });

  return <div className="space-y-6 animate-tab-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Unified Omnichannel Order Queue
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Live Dine-In, Takeaway &amp; Online queue with instant status progression (Pending → Preparing → Ready → Delivered) and automated stock sync.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl bg-white border border-[#E7E0D5] p-1">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${viewMode === "table" ? "bg-[#1E1B18] text-[#FDE047]" : "text-[#574E42] hover:text-[#1E1B18]"}`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Order Ledger</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kds")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${viewMode === "kds" ? "bg-[#1E1B18] text-[#FDE047]" : "text-[#574E42] hover:text-[#1E1B18]"}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kitchen Display (KDS)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenPosModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#1E1B18] transition-colors hover:bg-[#FDE047] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Quick POS Order</span>
          </button>
        </div>
      </div>

      {/* Strict Live Channel Counters (SRS Pages 5 & 6: Dine-In | Takeaway | Online) */}
      <div
        data-testid="live-channel-counters"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <button
          type="button"
          onClick={() => setChannelFilter(channelFilter === "Dine-In" ? "All" : "Dine-In")}
          className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
            channelFilter === "Dine-In"
              ? "bg-[#FEF9C3] border-[#F59E0B] shadow-xs"
              : "bg-white border-[#E7E0D5] hover:border-[#1E1B18]"
          }`}
        >
          <p className="text-xs font-bold uppercase tracking-wider text-[#786F63]">Dine-In Count</p>
          <p className="font-mono text-2xl font-extrabold text-[#1E1B18] mt-1">{dineInCount}</p>
          <p className="text-[11px] text-[#574E42] mt-0.5">Active counter dine-in orders</p>
        </button>
        <button
          type="button"
          onClick={() => setChannelFilter(channelFilter === "Takeaway" ? "All" : "Takeaway")}
          className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
            channelFilter === "Takeaway"
              ? "bg-[#FEF9C3] border-[#F59E0B] shadow-xs"
              : "bg-white border-[#E7E0D5] hover:border-[#1E1B18]"
          }`}
        >
          <p className="text-xs font-bold uppercase tracking-wider text-[#786F63]">Takeaway Count</p>
          <p className="font-mono text-2xl font-extrabold text-[#B45309] mt-1">{takeawayCount}</p>
          <p className="text-[11px] text-[#574E42] mt-0.5">POS takeaway &amp; walk-in pickups</p>
        </button>
        <button
          type="button"
          onClick={() => setChannelFilter(channelFilter === "Online" ? "All" : "Online")}
          className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
            channelFilter === "Online"
              ? "bg-[#FEF9C3] border-[#F59E0B] shadow-xs"
              : "bg-white border-[#E7E0D5] hover:border-[#1E1B18]"
          }`}
        >
          <p className="text-xs font-bold uppercase tracking-wider text-[#786F63]">Online Count</p>
          <p className="font-mono text-2xl font-extrabold text-[#15803D] mt-1">{onlineCount}</p>
          <p className="text-[11px] text-[#574E42] mt-0.5">Website storefront &amp; delivery orders</p>
        </button>
      </div>

      {/* Filter Pills + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter orders by channel"
          className="inline-flex items-center gap-1.5 flex-wrap"
        >
          {[
            { id: "All", label: "All Orders", count: orders.length },
            { id: "Dine-In", label: "Dine-In", count: dineInCount },
            { id: "Takeaway", label: "Takeaway", count: takeawayCount },
            { id: "Online", label: "Online", count: onlineCount },
            { id: "Cancelled", label: "Cancelled", count: cancelledCount }
          ].map((tab) => {
            const active = channelFilter === tab.id;
            return <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setChannelFilter(tab.id)}
              className={`rounded-full px-4 py-2 text-xs font-bold transition-colors border whitespace-nowrap cursor-pointer ${active ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]" : "bg-white text-[#574E42] border-[#E7E0D5] hover:border-[#1E1B18]"}`}
            >
                {tab.label}{" "}
                <span className="ml-1 font-mono tabular-nums opacity-75">({tab.count})</span>
              </button>;
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === "kds" && (
            <button
              type="button"
              data-testid="kds-toggle-completed-btn"
              onClick={() => setShowCompletedInKds((prev) => !prev)}
              className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                showCompletedInKds
                  ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                  : "bg-white text-[#574E42] border-[#DDD5C7] hover:border-[#1E1B18]"
              }`}
            >
              {showCompletedInKds
                ? `Hide Delivered (${completedInKdsCount})`
                : `Show Delivered (${completedInKdsCount})`}
            </button>
          )}
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8275]"
              aria-hidden="true"
            />
            <label htmlFor="orders-search" className="sr-only">
              Search live orders
            </label>
            <input
              id="orders-search"
              type="text"
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search #ORD, customer, dish..."
              className="w-full rounded-xl border border-[#DDD5C7] bg-white pl-9 pr-3.5 py-2 text-sm text-[#1E1B18] placeholder:text-[#A89F91] focus:border-[#F59E0B] focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60"
            />
          </div>
        </div>
      </div>

      {
    /* KDS Ticket Board View */
  }
      {viewMode === "kds" ? (
        filteredOrders.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E7E0D5] py-16 px-6 text-center">
            <p className="font-display text-base font-bold text-[#1E1B18]">
              Kitchen queue is all caught up
            </p>
            <p className="mt-1 text-sm text-[#6B6359]">
              Delivered orders are automatically cleared from the live Kitchen Display. Use &ldquo;Show Delivered&rdquo; above if you need to inspect completed tickets.
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" data-testid="kds-ticket-grid">
          {filteredOrders.map((order) => {
    const nextStatus = NEXT_STATUS_MAP[order.status];
    return <article
      key={order.id}
      className={`rounded-2xl bg-white border-2 p-4 flex flex-col justify-between gap-4 shadow-xs ${order.status === "Cancelled" ? "border-red-200 bg-red-50/30 opacity-85" : order.status === "Pending" ? "border-[#F59E0B]" : order.status === "Preparing" ? "border-[#2563EB]/60" : order.status === "Delivered" ? "border-[#25D366]/50 opacity-85" : "border-[#E7E0D5]"}`}
    >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFE9DF]">
                    <div>
                      <p className="font-mono text-sm font-extrabold text-[#1E1B18]">
                        #{order.orderNumber}
                      </p>
                      <p className="text-[11px] font-semibold text-[#786F63]">
                        {order.source} · {order.fulfillmentType} · {formatRelativeTime(order.createdAt)}
                      </p>
                    </div>
                    <span
      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${order.status === "Cancelled" ? "bg-red-50 text-[#B91C1C]" : order.status === "Delivered" ? "bg-[#DCFCE7] text-[#15803D]" : order.status === "Preparing" ? "bg-[#FAF8F4] text-[#574E42]" : "bg-[#FEF9C3] text-[#B45309]"}`}
    >
                      {order.status}
                    </span>
                  </div>

                  <p className="mt-3 text-xs font-bold text-[#574E42] flex items-center gap-1.5">
                    <ChefHat className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                    <span>{order.customerName}</span>
                  </p>

                  {order.status === "Cancelled" && (
                    <div className="mt-2 rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-[11px] text-[#B91C1C]">
                      <strong>Cancelled by {order.cancelledBy || "Customer"}</strong>
                      {order.cancelReason ? ` · ${order.cancelReason}` : ""}
                    </div>
                  )}

                  <ul className="mt-2.5 space-y-2">
                    {order.items.map((item) => <li
      key={item.menuItemId}
      className="flex items-center gap-2.5 rounded-xl bg-[#FAF8F4] px-3 py-2 text-sm font-bold text-[#1E1B18]"
    >
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#1E1B18] font-mono text-xs text-[#FDE047]">
                          {item.quantity}
                        </span>
                        <span className="truncate">{item.name}</span>
                      </li>)}
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#EFE9DF] flex items-center justify-between gap-2">
                  <span className={`font-mono text-sm font-extrabold ${order.status === "Cancelled" ? "line-through text-[#B91C1C]" : "text-[#1E1B18]"}`}>
                    {formatPKR(order.totalPkr)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {order.status === "Cancelled" ? <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B91C1C]">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancelled</span>
                      </span> : nextStatus ? <button
      type="button"
      onClick={() => onChangeOrderStatus(order.id, nextStatus)}
      className="rounded-xl bg-[#1E1B18] hover:bg-[#332E29] px-3.5 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
    >
                        Bump → {nextStatus}
                      </button> : <span className="inline-flex items-center gap-1 text-xs font-bold text-[#15803D]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Completed</span>
                      </span>}
                    <button
      type="button"
      onClick={() => onDeleteOrder(order.id)}
      aria-label={`Delete order ${order.orderNumber}`}
      className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50/80 p-2 text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>;
  })}
        </div>
        )
      ) : (
    /* Unified Orders Table */
    <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          {filteredOrders.length === 0 ? <div className="py-16 px-6 text-center">
              <p className="font-display text-base font-bold text-[#1E1B18]">No matching orders</p>
              <p className="mt-1 text-sm text-[#6B6359]">
                Switch filters or create a Quick POS Order to see live fulfillment here.
              </p>
            </div> : <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E0D5] bg-[#FAF8F4] text-xs font-bold text-[#574E42]">
                    <th className="py-3.5 pl-5 pr-4 whitespace-nowrap">Order &amp; Channel</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Customer</th>
                    <th className="py-3.5 px-4">Items &amp; Recipe Sync</th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">Total (PKR)</th>
                    <th className="py-3.5 pl-4 pr-5 text-right whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6] text-sm">
                  {filteredOrders.map((order) => <tr
      key={order.id}
      data-testid={`order-row-${order.orderNumber}`}
      className="hover:bg-[#FAF8F4]/80 transition-colors"
    >
                      <td className="py-4 pl-5 pr-4 align-top whitespace-nowrap">
                        <p className="font-mono tabular-nums font-bold text-[#1E1B18]">
                          #{order.orderNumber}
                        </p>
                        <p className="text-xs font-semibold text-[#B45309] mt-0.5">{order.source}</p>
                        <p className="text-[11px] text-[#8C8275] mt-0.5">
                          {formatRelativeTime(order.createdAt)} · {order.fulfillmentType}
                        </p>
                      </td>

                      <td className="py-4 px-4 align-top">
                        <p className="font-bold text-[#1E1B18]">{order.customerName}</p>
                        <p className="font-mono tabular-nums text-xs text-[#574E42] mt-0.5">
                          {order.whatsappNumber}
                        </p>
                        <p className="text-xs text-[#786F63] mt-1 max-w-[220px] leading-snug">
                          {order.deliveryAddress}
                        </p>
                      </td>

                      <td className="py-4 px-4 align-top">
                        <div className="flex items-start gap-3">
                          <div className="hidden sm:block h-11 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E7E0D5]">
                            <FoodArtwork variant={order.items[0]?.artwork ?? "crispy-zinger"} />
                          </div>
                          <div>
                            <ul className="space-y-1">
                              {order.items.map((item) => <li key={item.menuItemId} className="text-sm text-[#1E1B18]">
                                  <span className="font-mono tabular-nums font-bold text-[#B45309] mr-1.5">
                                    {item.quantity}×
                                  </span>
                                  <span>{item.name}</span>
                                </li>)}
                            </ul>
                            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px]">
                              {order.status === "Cancelled" ? <>
                                  <XCircle className="h-3.5 w-3.5 text-[#B91C1C] shrink-0" aria-hidden="true" />
                                  <span className="text-[#B91C1C] font-semibold">
                                    Cancelled by {order.cancelledBy || "Customer"}
                                    {order.cancelReason ? ` · "${order.cancelReason}"` : ""}
                                  </span>
                                </> : order.inventoryDeducted ? <>
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                                  <span className="text-[#15803D] font-semibold">
                                    Recipe ingredients auto-deducted
                                  </span>
                                </> : <>
                                  <PackageMinus className="h-3.5 w-3.5 text-[#8C8275]" aria-hidden="true" />
                                  <span className="text-[#786F63]">
                                    Auto-deducts ingredients on &ldquo;Delivered&rdquo;
                                  </span>
                                </>}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 align-top text-right whitespace-nowrap">
                        <span className={`font-mono tabular-nums font-bold ${order.status === "Cancelled" ? "line-through text-[#B91C1C]" : "text-[#1E1B18]"}`}>
                          {formatPKR(order.totalPkr)}
                        </span>
                      </td>

                      <td className="py-4 pl-4 pr-5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {isOrderStatusLocked(order.status) ? (
                            <span
                              data-testid={`queue-locked-status-${order.orderNumber}`}
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${
                                order.status === "Delivered"
                                  ? "border-[#25D366]/50 bg-[#DCFCE7] text-[#15803D]"
                                  : "border-red-200 bg-red-50 text-[#B91C1C]"
                              }`}
                              title={
                                order.status === "Delivered"
                                  ? "Delivered — final status locked"
                                  : "Cancelled — final status locked"
                              }
                            >
                              {order.status === "Delivered" ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{order.status}</span>
                            </span>
                          ) : (
                            <>
                              <label htmlFor={`status-${order.id}`} className="sr-only">
                                Order status for {order.orderNumber} ({order.customerName})
                              </label>
                              <SearchableSelect
                                id={`status-${order.id}`}
                                aria-label={`Status for ${order.orderNumber} ${order.customerName}`}
                                searchPlaceholder="Search status..."
                                value={order.status}
                                onChange={(e) => onChangeOrderStatus(order.id, e.target.value)}
                                className={`rounded-xl border px-3 py-2 text-xs font-bold min-w-[138px] ${
                                  order.status === "Out for Delivery"
                                    ? "border-[#D8CFC2] bg-[#EFE9DF] text-[#1E1B18]"
                                    : order.status === "Preparing"
                                    ? "border-[#F59E0B]/50 bg-[#FEF9C3] text-[#B45309]"
                                    : "border-[#D8CFC2] bg-white text-[#1E1B18]"
                                }`}
                              >
                                {getAllowedOrderStatuses(order.status, { includeOutForDelivery: true }).map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </SearchableSelect>
                            </>
                          )}
                          <button
      type="button"
      onClick={() => onDeleteOrder(order.id)}
      aria-label={`Delete order ${order.orderNumber}`}
      title={`Delete #${order.orderNumber}`}
      className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50/80 p-2 text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
    >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>)}
                </tbody>
              </table>
            </div>}
        </div>
  )}
    </div>;
}
export {
  LiveOrdersTab
};
