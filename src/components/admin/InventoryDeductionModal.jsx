import { useEffect } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  MessageCircle,
  PackageMinus,
  Phone,
  Users,
  X
} from "lucide-react";
import {
  buildSupplierRestockWhatsAppUrl,
  buildTelHref,
  formatStockQuantity
} from "../../utils/storeLogic";

function InventoryDeductionModal({ report, onClose, onNavigateToSupplier }) {
  useEffect(() => {
    if (!report) return undefined;
    const handleKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [report, onClose]);

  if (!report) return null;

  const hasLowAlert = report.lowBackupCount > 0;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inventory-deduction-title"
      data-testid="inventory-deduction-modal"
    >
      <div
        className="fixed inset-0 bg-[#1E1B18]/60 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-[#E7E0D5] shadow-2xl overflow-hidden animate-modal-in">
        {/* Prominent Top Header */}
        <div className="bg-[#1E1B18] text-[#FDE047] px-5 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                hasLowAlert
                  ? "bg-[#F59E0B] text-[#1E1B18]"
                  : "bg-[#1E1B18] text-[#FDE047]"
              }`}
            >
              {hasLowAlert ? (
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              ) : (
                <PackageMinus className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="inventory-deduction-title"
                  className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white"
                >
                  Inventory Stock Deducted — Order #{report.orderNumber}
                </h2>
                {hasLowAlert ? (
                  <span
                    data-testid="deduction-low-backup-badge"
                    className="inline-flex items-center gap-1 rounded-md bg-red-500/95 px-2 py-0.5 text-[11px] font-extrabold text-white"
                  >
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    {report.lowBackupCount} Low Backup Alert{report.lowBackupCount === 1 ? "" : "s"}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#DCFCE7]0/20 border border-emerald-200/40 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Backup Levels Healthy
                  </span>
                )}
              </div>
              <p className="text-xs text-[#D6CEC0] mt-1 truncate">
                {report.customerName} ({report.channel}) · {report.itemsSummary || "Delivered Order"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inventory deduction alert"
            data-testid="close-deduction-modal-x"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="px-5 py-3 bg-[#FAF6EC] border-b border-[#E7E0D5] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#1E1B18]">
              <Boxes className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
              {report.totalDeductedMaterials} Raw Material{report.totalDeductedMaterials === 1 ? "" : "s"} Deducted
            </span>
            <span className="text-[#7A6F5D]">|</span>
            <span className="text-[#574E42]">
              Showing live remaining backup stock &amp; direct supplier contact per material
            </span>
          </div>
        </div>

        {/* Deducted Materials & Per-Material Supplier Cards */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#F7F4EF]/60">
          {report.materials.length === 0 ? (
            <div className="rounded-xl bg-white border border-[#E7E0D5] p-6 text-center text-xs text-[#6B6359]">
              No recipe raw materials were linked to the menu items in this order.
            </div>
          ) : (
            report.materials.map((mat) => {
              const sup = mat.supplier;
              const hasPhone = Boolean(sup?.phoneNumber);
              const callHref = hasPhone ? buildTelHref(sup.phoneNumber) : "";
              const waHref = sup?.whatsappNumber
                ? buildSupplierRestockWhatsAppUrl(mat.inventoryItem, sup, mat.reorderQuantity)
                : "";

              return (
                <article
                  key={mat.inventoryItemId}
                  data-testid={`deduction-item-${mat.sku}`}
                  className={`rounded-2xl border p-4 bg-white transition-shadow ${
                    mat.isOutOfStock
                      ? "border-red-200 ring-1 ring-[#FECACA] bg-red-50/30"
                      : mat.isLowBackup
                        ? "border-[#F59E0B]/40 ring-1 ring-amber-200/80 bg-[#FEF9C3]/25"
                        : "border-[#E7E0D5]"
                  }`}
                >
                  {/* Material Deduction + Live Backup Row */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#FAF6EC] border border-[#E2D8C7] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#6B6359]">
                          {mat.sku}
                        </span>
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#1E1B18]">
                          {mat.name}
                        </h3>
                        {mat.isOutOfStock ? (
                          <span className="rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                            Out of Stock — Order Now
                          </span>
                        ) : mat.isLowBackup ? (
                          <span className="rounded-md bg-[#FEF9C3]0/20 border border-[#F59E0B]/40/50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#B45309]">
                            Low Backup — Contact Supplier
                          </span>
                        ) : (
                          <span className="rounded-md bg-[#DCFCE7] border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#15803D]">
                            In Stock
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#6B6359] mt-1">
                        Reorder Threshold:{" "}
                        <span className="font-mono font-semibold text-[#1E1B18]">
                          {formatStockQuantity(mat.reorderLevel, mat.unit)}
                        </span>{" "}
                        · Est. Backup Capacity:{" "}
                        <span
                          className={`font-mono font-bold ${
                            mat.estimatedServingsLeft <= 10 ? "text-[#B91C1C]" : "text-[#1E1B18]"
                          }`}
                        >
                          ~{mat.estimatedServingsLeft} burger{mat.estimatedServingsLeft === 1 ? "" : "s"} / serving
                          {mat.estimatedServingsLeft === 1 ? "" : "s"} left
                        </span>
                      </p>
                    </div>

                    {/* Quantitative Deduction & Actual Remaining Metrics */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-1.5 text-right">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#B91C1C]">
                          Deducted
                        </p>
                        <p className="font-mono tabular-nums text-xs sm:text-sm font-extrabold text-[#B91C1C]">
                          -{formatStockQuantity(mat.deductedAmount, mat.unit)}
                        </p>
                      </div>
                      <div
                        className={`rounded-xl border px-3 py-1.5 text-right ${
                          mat.isLowBackup
                            ? "bg-[#FEF9C3] border-[#F59E0B]/40"
                            : "bg-[#FAF6EC] border-[#E2D8C7]"
                        }`}
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#6B6359]">
                          Backup Left
                        </p>
                        <p
                          data-testid={`deduction-remaining-${mat.sku}`}
                          className={`font-mono tabular-nums text-xs sm:text-sm font-extrabold ${
                            mat.isLowBackup ? "text-[#B45309]" : "text-[#1E1B18]"
                          }`}
                        >
                          {formatStockQuantity(mat.remainingStock, mat.unit)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Per-Material Dedicated Supplier Action Strip */}
                  {sup && (
                    <div className="mt-3 pt-3 border-t border-[#EFE9DF] flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-8 w-8 rounded-lg bg-[#FAF6EC] border border-[#E2D8C7] flex items-center justify-center shrink-0">
                          <Users className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1E1B18] truncate">
                            Supplier: {sup.name}
                          </p>
                          <p className="text-[11px] text-[#6B6359] truncate">
                            {sup.contactPerson}
                            {sup.phoneNumber ? ` · ${sup.phoneNumber}` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {hasPhone && (
                          <a
                            href={callHref}
                            data-testid={`deduction-call-btn-${mat.sku}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E1B18] hover:bg-[#332E29] px-2.5 py-1.5 text-[11px] font-bold text-[#FDE047] transition-colors whitespace-nowrap"
                          >
                            <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{sup.phoneNumber}</span>
                          </a>
                        )}
                        {waHref && (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid={`deduction-wa-btn-${mat.sku}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                        {sup.id && onNavigateToSupplier && (
                          <button
                            type="button"
                            data-testid={`goto-supplier-btn-${sup.id}`}
                            onClick={() => onNavigateToSupplier(sup.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E1B18] hover:bg-[#332E29] px-3 py-1.5 text-[11px] font-bold text-[#FDE047] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <span className="max-w-[200px] truncate">Open {sup.name}</span>
                            <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-[#E7E0D5] bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <p className="text-[11px] text-[#6B6359]">
            Click any supplier button above to jump straight to that vendor in <strong>Suppliers &amp; Mapping</strong>.
          </p>
          <button
            type="button"
            data-testid="close-deduction-modal-btn"
            onClick={onClose}
            className="rounded-xl bg-[#1E1B18] hover:bg-[#332E29] px-4 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
          >
            Got It, Close
          </button>
        </div>
      </div>
    </div>
  );
}

export { InventoryDeductionModal };
