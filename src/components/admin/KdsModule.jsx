import { useEffect, useMemo, useState } from "react";
import { Flame, Clock, CheckCircle2, ChefHat, Play, Sparkles } from "lucide-react";
import { getKdsDelayTier, getKdsStationForItem } from "../../utils/erpExtensions";

const STATIONS = ["All Stations", "Fryer & Grill", "Burger Assembly", "Cold & Drinks"];

function formatElapsed(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function KdsModule({ orders, menu, onChangeOrderStatus }) {
  const [selectedStation, setSelectedStation] = useState("All Stations");
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const menuById = useMemo(() => new Map(menu.map((m) => [m.id, m])), [menu]);

  const activeTickets = useMemo(() => {
    return orders
      .filter((o) => o.status !== "Delivered" && o.status !== "Cancelled")
      .map((order) => {
        const enrichedItems = order.items.map((item) => {
          const menuMatch = menuById.get(item.menuItemId);
          const station = getKdsStationForItem({
            name: item.name,
            category: menuMatch?.category || ""
          });
          return { ...item, station };
        });
        const elapsedMs = Math.max(0, nowMs - new Date(order.createdAt).getTime());
        const delay = getKdsDelayTier(elapsedMs / 60000);
        return { ...order, enrichedItems, elapsedMs, delay };
      })
      .filter((ticket) => {
        if (selectedStation === "All Stations") return true;
        return ticket.enrichedItems.some((it) => it.station === selectedStation);
      })
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [orders, menuById, nowMs, selectedStation]);

  const stationCounts = useMemo(() => {
    const counts = {
      "All Stations": orders.filter((o) => o.status !== "Delivered" && o.status !== "Cancelled").length,
      "Fryer & Grill": 0,
      "Burger Assembly": 0,
      "Cold & Drinks": 0
    };
    orders
      .filter((o) => o.status !== "Delivered" && o.status !== "Cancelled")
      .forEach((o) => {
        const seen = new Set();
        o.items.forEach((it) => {
          const st = getKdsStationForItem({
            name: it.name,
            category: menuById.get(it.menuItemId)?.category || ""
          });
          seen.add(st);
        });
        seen.forEach((st) => {
          if (counts[st] !== undefined) counts[st] += 1;
        });
      });
    return counts;
  }, [orders, menuById]);

  const completedTodayCount = orders.filter((o) => o.status === "Delivered").length;

  return (
    <div className="space-y-5">
      {/* KDS Header & Station Filter Bar */}
      <div className="rounded-2xl bg-[#1E1B18] text-[#FAF6EC] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#F59E0B] text-[#1E1B18] flex items-center justify-center shrink-0">
            <ChefHat className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold">Live Kitchen Display System (KDS)</h2>
            <p className="text-xs text-[#D6CEC2]">
              {activeTickets.length} active ticket(s) · {completedTodayCount} bumped &amp; auto-deducted today
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {STATIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setSelectedStation(st)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                selectedStation === st
                  ? "bg-[#1E1B18] text-[#FDE047]"
                  : "bg-white/10 text-[#E5DAC2] hover:bg-white/20"
              }`}
            >
              {st} ({stationCounts[st] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Delay Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#574E42]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DCFCE7]0" /> On Time (&lt;8 min)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FEF9C3]0" /> Warning (8–14 min)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" /> Delayed (14+ min)
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309]">
          <Sparkles className="h-3.5 w-3.5" />
          Bumping a ticket automatically deducts recipe &amp; modifier stock (FEFO) and checks Auto-PO triggers
        </span>
      </div>

      {/* Active Digital Tickets Grid */}
      {activeTickets.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-12 text-center">
          <CheckCircle2 className="h-10 w-10 text-[#15803D] mx-auto mb-3" />
          <h3 className="font-display text-lg font-bold text-[#1E1B18]">Kitchen Screen Clear!</h3>
          <p className="text-sm text-[#6B6359] mt-1">
            All tickets for {selectedStation} have been bumped. New POS &amp; Website orders appear here instantly.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {activeTickets.map((ticket) => {
            const borderColor =
              ticket.delay.tone === "red"
                ? "border-red-200 ring-1 ring-[#FECACA]"
                : ticket.delay.tone === "amber"
                ? "border-[#F59E0B]/40 ring-1 ring-amber-200"
                : "border-emerald-200/60";
            const headerBg =
              ticket.delay.tone === "red"
                ? "bg-red-600 text-white"
                : ticket.delay.tone === "amber"
                ? "bg-[#FEF9C3]0 text-[#1E1B18]"
                : "bg-[#25D366] text-white";

            return (
              <article
                key={ticket.id}
                data-testid={`kds-ticket-${ticket.id}`}
                className={`rounded-2xl bg-white border-2 ${borderColor} overflow-hidden flex flex-col shadow-sm`}
              >
                <div className={`${headerBg} px-4 py-3 flex items-center justify-between gap-2`}>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-extrabold">
                        {ticket.tokenNumber || `#${ticket.orderNumber}`}
                      </span>
                      <span className="rounded bg-black/20 px-2 py-0.5 text-[11px] font-bold">
                        {ticket.source}
                      </span>
                    </div>
                    <p className="text-[11px] opacity-90 mt-0.5">
                      #{ticket.orderNumber} · {ticket.customerName} ({ticket.fulfillmentType})
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="inline-flex items-center gap-1 font-mono text-sm font-extrabold">
                      <Clock className="h-3.5 w-3.5" />
                      {formatElapsed(ticket.elapsedMs)}
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-wide opacity-90">
                      {ticket.delay.label}
                    </p>
                  </div>
                </div>

                <div className="p-4 flex-1 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#6B6359] uppercase">
                    <span>Ticket Items</span>
                    <span>Status: {ticket.status}</span>
                  </div>
                  <ul className="space-y-2">
                    {ticket.enrichedItems.map((it, idx) => (
                      <li
                        key={idx}
                        className={`rounded-xl border p-2.5 ${
                          selectedStation === "All Stations" || it.station === selectedStation
                            ? "bg-[#FAF6EC] border-[#E7E0D5]"
                            : "bg-gray-50 border-gray-200 opacity-55"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#1E1B18]">
                            <span className="font-mono text-[#B45309] mr-1.5">{it.quantity}×</span>
                            {it.name}
                          </span>
                          <span className="rounded bg-white border border-[#E7E0D5] px-1.5 py-0.5 text-[10px] font-semibold text-[#574E42] shrink-0">
                            {it.station}
                          </span>
                        </div>
                        {it.modifiers && it.modifiers.length > 0 && (
                          <p className="text-[11px] font-semibold text-[#B45309] mt-1">
                            Modifiers: {it.modifiers.map((m) => m.name).join(", ")}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 bg-[#FAF6EC] border-t border-[#EFE9DF] flex items-center gap-2">
                  {ticket.status === "Pending" && (
                    <button
                      type="button"
                      onClick={() => onChangeOrderStatus(ticket.id, "Preparing")}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F59E0B] py-2.5 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Start Fire
                    </button>
                  )}
                  {ticket.status === "Preparing" && (
                    <button
                      type="button"
                      onClick={() => onChangeOrderStatus(ticket.id, "Ready")}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E1B18] py-2.5 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
                    >
                      <Flame className="h-3.5 w-3.5" />
                      Mark Ready
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid={`kds-bump-${ticket.id}`}
                    onClick={() => onChangeOrderStatus(ticket.id, "Delivered")}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-2.5 text-xs font-bold text-white hover:bg-[#1EBE5D] cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {ticket.status === "Ready" ? "Deliver & Bump" : "Bump to Delivered"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { KdsModule };
