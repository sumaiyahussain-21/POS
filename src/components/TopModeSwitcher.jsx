import { Store, KeyRound, LayoutDashboard } from "lucide-react";
function TopModeSwitcher({
  activeView,
  onSwitchView,
  alertCount
}) {
  return <div className="sticky top-0 z-40 w-full bg-[#1E1B18] text-[#F7F4EF] border-b border-white/10">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-6 h-11">
        <span className="hidden lg:inline text-xs text-[#D6CEC2] whitespace-nowrap truncate">
          BiteFlow Burgers · Unified Storefront &amp; Kitchen Management Suite
        </span>

        <div
    role="tablist"
    aria-label="Application Experience Switcher"
    className="mx-auto lg:mx-0 inline-flex items-center rounded-full bg-white/10 p-0.5 border border-white/10 max-w-full"
  >
          <button
    type="button"
    role="tab"
    aria-selected={activeView === "customer"}
    onClick={() => onSwitchView("customer")}
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047] ${activeView === "customer" ? "bg-[#FDE047] text-[#1E1B18] shadow-xs" : "text-[#E7E0D5] hover:text-white"}`}
  >
            <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Storefront</span>
            <span className="hidden sm:inline">Customer Website</span>
          </button>

          <button
    type="button"
    role="tab"
    aria-selected={activeView === "login"}
    onClick={() => onSwitchView("login")}
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047] ${activeView === "login" ? "bg-[#FDE047] text-[#1E1B18] shadow-xs" : "text-[#E7E0D5] hover:text-white"}`}
  >
            <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Login</span>
            <span className="hidden sm:inline">Admin Login</span>
          </button>

          <button
    type="button"
    role="tab"
    aria-selected={activeView === "admin"}
    onClick={() => onSwitchView("admin")}
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047] ${activeView === "admin" ? "bg-[#F59E0B] text-[#1E1B18] shadow-xs" : "text-[#E7E0D5] hover:text-white"}`}
  >
            <LayoutDashboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Admin RMS</span>
            <span className="hidden sm:inline">Admin Management System</span>
            {alertCount > 0 && <span
    className={`ml-0.5 inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-mono tabular-nums leading-none ${activeView === "admin" ? "bg-[#1E1B18]/15 text-[#1E1B18]" : "bg-[#F59E0B]/25 text-[#FDE047]"}`}
    aria-label={`${alertCount} active alerts`}
  >
                {alertCount}
              </span>}
          </button>
        </div>

        <span className="hidden xl:inline text-xs font-mono tabular-nums text-[#A89F91] whitespace-nowrap shrink-0">
          {activeView === "customer" ? "Route: /" : activeView === "login" ? "Route: /login" : "Route: /admin"}
        </span>
      </div>
    </div>;
}
export {
  TopModeSwitcher
};
