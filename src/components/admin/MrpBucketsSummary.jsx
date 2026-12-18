import { AlertTriangle, CheckCircle2, ClipboardList, PackageCheck, ShoppingCart } from "lucide-react";

function BucketCard({ testId, title, count, subtitle, items, accentClass, badgeClass, icon: Icon, emptyText }) {
  return (
    <div
      data-testid={testId}
      className={`rounded-2xl border p-4 flex flex-col gap-2.5 ${accentClass}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#574E42] flex items-center gap-1.5">
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{title}</span>
          </p>
          <p className="text-[11px] text-[#6B6359] mt-0.5">{subtitle}</p>
        </div>
        <span className={`rounded-lg px-2.5 py-0.5 text-xs font-mono font-extrabold tabular-nums shrink-0 ${badgeClass}`}>
          {count}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="text-[11px] text-[#786F63] italic py-1">{emptyText}</p>
      ) : (
        <ul className="space-y-1 max-h-40 overflow-y-auto pr-1 text-xs">
          {items.map((item, idx) => (
            <li
              key={`${item.inventoryItemId || item.materialName}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-lg bg-white/80 border border-[#E7E0D5]/80 px-2.5 py-1.5"
            >
              <span className="font-semibold text-[#1E1B18] truncate">{item.materialName}</span>
              <span className="font-mono text-[11px] font-bold text-[#4B4338] whitespace-nowrap tabular-nums">
                {item.quantity} {item.unit}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MrpBucketsSummary({
  buckets,
  onOpenPurchaseOrderModal,
  testIdPrefix = "fgmrp",
  buttonLabel = "Purchase Order"
}) {
  const requiredItems = buckets?.itemsRequired || [];
  const availableItems = buckets?.itemsAvailable || [];
  const usedItems = buckets?.itemsUsed || [];
  const shortItems = buckets?.itemsShort || [];
  const notUsedItems = buckets?.itemsNotUsed || [];
  const shortAndNotUsed = [
    ...shortItems.map((i) => ({ ...i, tag: "Short" })),
    ...notUsedItems.map((i) => ({ ...i, tag: "Not Used" }))
  ];

  return (
    <section
      data-testid={`${testIdPrefix}-result-summary`}
      className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9DF] pb-3">
        <div>
          <h3 className="font-display text-base font-bold text-[#1E1B18]">
            MRP Material Status Breakdown
          </h3>
          <p className="text-xs text-[#6B6359]">
            Clear summary of Items Required, Items Available, Items Used, and Items Not Used / Short Items.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <BucketCard
          testId={`${testIdPrefix}-bucket-required`}
          title="Items Required"
          count={requiredItems.length}
          subtitle="Gross demand from BOM"
          items={requiredItems}
          accentClass="bg-[#FAF8F4] border-[#E7E0D5]"
          badgeClass="bg-[#1E1B18] text-[#FDE047]"
          icon={ClipboardList}
          emptyText="No items required yet."
        />

        <BucketCard
          testId={`${testIdPrefix}-bucket-available`}
          title="Items Available"
          count={availableItems.length}
          subtitle="Usable stock on hand"
          items={availableItems}
          accentClass="bg-[#DCFCE7]/35 border-[#25D366]/35"
          badgeClass="bg-[#DCFCE7] text-[#15803D]"
          icon={PackageCheck}
          emptyText="No usable stock available."
        />

        <BucketCard
          testId={`${testIdPrefix}-bucket-used`}
          title="Items Used"
          count={usedItems.length}
          subtitle="Covered by current stock"
          items={usedItems}
          accentClass="bg-[#FEF9C3]/40 border-[#F59E0B]/35"
          badgeClass="bg-[#FEF9C3] text-[#B45309]"
          icon={CheckCircle2}
          emptyText="No stock allocated yet."
        />

        <div
          data-testid={`${testIdPrefix}-bucket-short-notused`}
          className="rounded-2xl border border-red-200 bg-red-50/45 p-4 flex flex-col gap-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#B91C1C] flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Items Not Used / Short</span>
              </p>
              <p className="text-[11px] text-[#7F1D1D] mt-0.5">
                {shortItems.length} short · {notUsedItems.length} unused
              </p>
            </div>
            <span className="rounded-lg bg-red-600 px-2.5 py-0.5 text-xs font-mono font-extrabold text-white tabular-nums shrink-0">
              {shortAndNotUsed.length}
            </span>
          </div>

          {shortAndNotUsed.length === 0 ? (
            <p className="text-[11px] text-[#786F63] italic py-1">All required items are fully covered.</p>
          ) : (
            <ul className="space-y-1 max-h-40 overflow-y-auto pr-1 text-xs">
              {shortAndNotUsed.map((item, idx) => (
                <li
                  key={`${item.tag}-${item.inventoryItemId || item.materialName}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white/90 border border-[#E7E0D5]/80 px-2.5 py-1.5"
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
                        item.tag === "Short"
                          ? "bg-red-100 text-[#B91C1C]"
                          : "bg-[#F3EEE6] text-[#574E42]"
                      }`}
                    >
                      {item.tag}
                    </span>
                    <span className="font-semibold text-[#1E1B18] truncate">{item.materialName}</span>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-bold whitespace-nowrap tabular-nums ${
                      item.tag === "Short" ? "text-[#B91C1C]" : "text-[#574E42]"
                    }`}
                  >
                    {item.tag === "Short" ? `-${item.quantity}` : item.quantity} {item.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Purchase Order Action Button right below the MRP result */}
      {onOpenPurchaseOrderModal && (
        <div className="pt-2 border-t border-[#EFE9DF] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#574E42]">
            {shortItems.length > 0
              ? `${shortItems.length} short item(s) ready to pre-fill into a Purchase Order.`
              : "Open the Purchase Order pop-up to create a manual order."}
          </p>
          <button
            type="button"
            data-testid={`${testIdPrefix}-open-po-modal-btn`}
            onClick={onOpenPurchaseOrderModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#1E1B18] cursor-pointer shadow-xs transition-colors"
          >
            <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{buttonLabel}</span>
          </button>
        </div>
      )}
    </section>
  );
}

export { MrpBucketsSummary };
