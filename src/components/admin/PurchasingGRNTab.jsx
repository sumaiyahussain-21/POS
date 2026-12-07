import { CheckCircle2, Clock, Plus } from "lucide-react";
import { formatPKR, formatRelativeTime, formatStockQuantity } from "../../utils/storeLogic";
function PurchasingGRNTab({
  purchases,
  onOpenReceiveModal,
  onTogglePaymentStatus
}) {
  const totalBill = purchases.reduce((sum, p) => sum + p.totalCostPkr, 0);
  const paidTotal = purchases.filter((p) => p.paymentStatus === "Paid").reduce((sum, p) => sum + p.totalCostPkr, 0);
  const creditTotal = totalBill - paidTotal;
  return <div className="space-y-6 animate-tab-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Purchasing &amp; Stock Receiving (GRN)
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Goods Received Notes ledger with auto-generated GRN numbers, supplier bill amounts, and Paid / Credit tracking.
          </p>
        </div>

        <button
    type="button"
    onClick={onOpenReceiveModal}
    className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#1E1B18] transition-colors hover:bg-[#FDE047] whitespace-nowrap shrink-0 cursor-pointer"
  >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Receive Stock (New GRN)</span>
        </button>
      </div>

      {
    /* Summary Strip */
  }
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
          <p className="text-xs font-semibold text-[#6B6359]">Total GRN Purchasing</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1E1B18]">
            {formatPKR(totalBill)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
          <p className="text-xs font-semibold text-[#6B6359]">Settled (Paid)</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#15803D]">
            {formatPKR(paidTotal)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
          <p className="text-xs font-semibold text-[#6B6359]">Supplier Credit Balance</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#B45309]">
            {formatPKR(creditTotal)}
          </p>
        </div>
      </div>

      {
    /* GRN Ledger Table */
  }
      <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF8F4] flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-[#1E1B18]">Goods Received Note Ledger</h2>
          <span className="font-mono tabular-nums text-xs text-[#6B6359]">
            {purchases.length} GRN records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E7E0D5] bg-[#FAF8F4]/60 text-xs font-bold text-[#574E42]">
                <th className="py-3.5 pl-5 pr-4 whitespace-nowrap">GRN #</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Raw Material</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Supplier</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Qty Added</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Bill Amount</th>
                <th className="py-3.5 pl-4 pr-5 text-right whitespace-nowrap">Payment Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EEE6] text-sm">
              {purchases.length === 0 ? <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-[#786F63]">
                    No GRNs recorded yet. Click &ldquo;Receive Stock (New GRN)&rdquo; to log incoming stock.
                  </td>
                </tr> : purchases.map((record) => <tr key={record.id} className="hover:bg-[#FAF8F4]/70">
                    <td className="py-3.5 pl-5 pr-4 whitespace-nowrap">
                      <p className="font-mono tabular-nums font-bold text-[#1E1B18]">
                        {record.grnNumber}
                      </p>
                      <p className="text-[11px] text-[#8C8275] mt-0.5">
                        {formatRelativeTime(record.recordedAt)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#1E1B18] whitespace-nowrap">
                      {record.inventoryItemName}
                    </td>
                    <td className="py-3.5 px-4 text-[#574E42] whitespace-nowrap">
                      {record.supplierName}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[#15803D] whitespace-nowrap">
                      +{formatStockQuantity(record.quantityReceived, record.unit)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[#1E1B18] whitespace-nowrap">
                      {formatPKR(record.totalCostPkr)}
                    </td>
                    <td className="py-3.5 pl-4 pr-5 text-right whitespace-nowrap">
                      <button
    type="button"
    onClick={() => onTogglePaymentStatus(record.id)}
    title="Click to toggle Paid / Credit status"
    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${record.paymentStatus === "Paid" ? "bg-[#ECFDF5] border border-[#25D366]/40 text-[#15803D] hover:bg-[#D1FAE5]" : "bg-[#FEF9C3] border border-[#F59E0B]/45 text-[#92400E] hover:bg-[#FDE047]"}`}
  >
                        {record.paymentStatus === "Paid" ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                        <span>{record.paymentStatus}</span>
                      </button>
                    </td>
                  </tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>;
}
export {
  PurchasingGRNTab
};
