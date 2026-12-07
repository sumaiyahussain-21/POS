import { useState } from "react";
import {
  CheckCircle2,
  Mail,
  MessageCircle,
  Minus,
  PackageCheck,
  Plus,
  Printer,
  Settings2,
  Sparkles,
  Trash2,
  X
} from "lucide-react";
import { formatPKR, formatStockQuantity } from "../../utils/storeLogic";
import { adjustNumericValue, getSmartPriceStep } from "../../utils/erpLogic";
import { evaluateAutoPoTriggers } from "../../utils/erpExtensions";

function PurchasingModule({
  screen, // 'purchase-orders' | 'grn-receiving' | 'auto-po-rules'
  inventory,
  suppliers,
  purchases,
  erp,
  integrationStatus,
  onCreateDirectPo,
  onUpdatePo,
  onApproveDraftPo,
  onDeletePo,
  onReceivePoGrn,
  onUpdateAutoPoConfig,
  onRunAutoPoScan
}) {
  // ---- Screen 21: Direct Purchase Order State ----
  const [poInvId, setPoInvId] = useState(inventory[0]?.id || "");
  const [poSupplierId, setPoSupplierId] = useState(suppliers[0]?.id || "");
  const [poQty, setPoQty] = useState("25");
  const [poRate, setPoRate] = useState(String(inventory[0]?.unitCostEstimatePkr || 500));
  const [poDeliveryDate, setPoDeliveryDate] = useState(
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [poFilter, setPoFilter] = useState("All");
  const [pdfPreviewPo, setPdfPreviewPo] = useState(null);
  const [confirmDeletePoId, setConfirmDeletePoId] = useState(null);

  // ---- Screen 22: GRN State ----
  const [grnPoId, setGrnPoId] = useState(
    () => erp?.purchaseOrders?.find((p) => p.status !== "Fully Received")?.id || ""
  );
  const [grnAcceptedQty, setGrnAcceptedQty] = useState("15");
  const [grnRejectedQty, setGrnRejectedQty] = useState("0");
  const [grnLocation, setGrnLocation] = useState("Cold Storage");
  const [grnExpiry, setGrnExpiry] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );

  const supById = new Map(suppliers.map((s) => [s.id, s]));

  // ==================== SCREEN 21: ALL PURCHASE ORDERS LEDGER (DIRECT POs ONLY — NO RFQ) ====================
  if (screen === "purchase-orders") {
    const pos = (erp?.purchaseOrders || []).filter((p) => poFilter === "All" || p.status === poFilter);

    const buildPoWhatsappHref = (po) => {
      const sup = supById.get(po.supplierId);
      const cleanPhone = (sup?.phoneNumber || "923004112233").replace(/[^\d]/g, "");
      const msg = `Assalam-o-Alaikum ${po.supplierName}! Official BiteFlow Burgers Direct Purchase Order ${po.poNumber}:\n- Material: ${po.materialName}\n- Qty: ${po.orderedQuantity} ${po.unit}\n- Contract Rate: ${formatPKR(po.unitPricePkr)}/${po.unit}\n- Total: ${formatPKR(po.totalPkr)}\n- Expected Delivery: ${po.expectedDeliveryDate}\nPlease confirm dispatch.`;
      return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
    };

    const buildPoMailtoHref = (po) => {
      const subject = `BiteFlow Burgers Purchase Order ${po.poNumber} — ${po.materialName}`;
      const body = `Official Direct Purchase Order ${po.poNumber}\nSupplier: ${po.supplierName}\nItem: ${po.materialName}\nQuantity: ${po.orderedQuantity} ${po.unit}\nRate: ${formatPKR(po.unitPricePkr)}\nTotal: ${formatPKR(po.totalPkr)}\nExpected Delivery: ${po.expectedDeliveryDate}`;
      return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };

    return (
      <div className="space-y-5 animate-tab-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            All Purchase Orders Ledger (Direct POs)
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Streamlined Direct Purchase Orders with contracted vendor pricing, printable PO PDF preview, and 1-click WhatsApp &amp; Email dispatch.
          </p>
        </div>

        {/* Create Direct PO Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const item = inventory.find((i) => i.id === poInvId);
            const sup = supById.get(poSupplierId) || suppliers[0];
            if (!item || !sup) return;
            onCreateDirectPo({
              inventoryItemId: item.id,
              supplierId: sup.id,
              orderedQuantity: Math.max(1, Number(poQty) || 10),
              unitPricePkr: Math.max(1, Number(poRate) || item.unitCostEstimatePkr),
              expectedDeliveryDate: poDeliveryDate
            });
          }}
          className="rounded-2xl bg-white border border-[#E7E0D5] p-4 grid grid-cols-2 lg:grid-cols-6 gap-2.5 items-end text-xs"
        >
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Raw Material</label>
            <select
              value={poInvId}
              onChange={(e) => {
                const nextId = e.target.value;
                setPoInvId(nextId);
                const found = inventory.find((i) => i.id === nextId);
                if (found) {
                  setPoSupplierId(found.supplierId);
                  setPoRate(String(erp?.planningMeta?.[found.id]?.avgUnitCostPkr ?? found.unitCostEstimatePkr));
                  setPoQty(String(found.reorderQuantity || 20));
                }
              }}
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-2.5 py-2"
            >
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Supplier</label>
            <select
              value={poSupplierId}
              onChange={(e) => setPoSupplierId(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Order Qty</label>
            <input
              type="number"
              min={1}
              value={poQty}
              onChange={(e) => setPoQty(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono font-bold"
            />
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Rate (PKR)</label>
            <input
              type="number"
              min={1}
              value={poRate}
              onChange={(e) => setPoRate(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono font-bold"
            />
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Expected Date</label>
            <input
              type="date"
              value={poDeliveryDate}
              onChange={(e) => setPoDeliveryDate(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F59E0B] py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Issue Direct PO
          </button>
        </form>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-1.5">
          {["All", "Draft", "Sent", "Partially Received", "Fully Received"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setPoFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                poFilter === st
                  ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                  : "bg-white text-[#574E42] border-[#E7E0D5]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Purchase Orders Table */}
        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF6EC] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-3">PO #</th>
                  <th className="px-4 py-3">Material &amp; Supplier</th>
                  <th className="px-4 py-3 text-center">Qty (− / +)</th>
                  <th className="px-4 py-3 text-center">Rate (− / +)</th>
                  <th className="px-4 py-3 text-right">Received / Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Dispatch &amp; Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {pos.map((po) => (
                  <tr key={po.id} className="hover:bg-[#FAF6EC]/50">
                    <td className="px-4 py-3 font-mono font-bold text-[#1E1B18]">
                      {po.poNumber}
                      {po.source && (
                        <span className="block text-[10px] font-sans text-[#786F63]">{po.source}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#1E1B18]">{po.materialName}</p>
                      <p className="text-[11px] text-[#6B6359]">
                        {po.supplierName} · Due {po.expectedDeliveryDate}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D5] bg-[#FAF8F4] p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePo(po.id, {
                              orderedQuantity: adjustNumericValue(po.orderedQuantity, -1, 1)
                            })
                          }
                          className="h-6 w-6 rounded bg-white border border-[#E7E0D5] flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[46px] font-mono font-bold">
                          {po.orderedQuantity} {po.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePo(po.id, {
                              orderedQuantity: adjustNumericValue(po.orderedQuantity, 1, 1)
                            })
                          }
                          className="h-6 w-6 rounded bg-white border border-[#E7E0D5] flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D5] bg-[#FAF8F4] p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePo(po.id, {
                              unitPricePkr: adjustNumericValue(
                                po.unitPricePkr,
                                -getSmartPriceStep(po.unitPricePkr),
                                1
                              )
                            })
                          }
                          className="h-6 w-6 rounded bg-white border border-[#E7E0D5] flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[66px] font-mono font-bold">
                          {formatPKR(po.unitPricePkr)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePo(po.id, {
                              unitPricePkr: adjustNumericValue(
                                po.unitPricePkr,
                                getSmartPriceStep(po.unitPricePkr),
                                1
                              )
                            })
                          }
                          className="h-6 w-6 rounded bg-white border border-[#E7E0D5] flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      <span className="font-bold text-[#1E1B18]">{formatPKR(po.totalPkr)}</span>
                      <span className="block text-[10px] text-[#6B6359]">
                        Rec: {po.receivedQuantity}/{po.orderedQuantity} {po.unit}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                          po.status === "Fully Received"
                            ? "bg-emerald-100 text-emerald-800"
                            : po.status === "Draft"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {po.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {po.status === "Draft" && (
                          <button
                            type="button"
                            onClick={() => onApproveDraftPo(po.id)}
                            className="rounded-lg bg-[#1E1B18] px-2.5 py-1 text-[11px] font-bold text-[#FDE047] cursor-pointer"
                          >
                            Approve &amp; Send
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPdfPreviewPo(po)}
                          title="PO PDF Preview"
                          className="rounded-lg border border-[#D8CFC2] bg-white p-1.5 hover:border-[#1E1B18] cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        <a
                          href={buildPoWhatsappHref(po)}
                          target="_blank"
                          rel="noreferrer"
                          title="Send PO via WhatsApp"
                          className="rounded-lg bg-[#25D366] p-1.5 text-white hover:bg-[#1EBE5D]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </a>
                        <a
                          href={buildPoMailtoHref(po)}
                          title="Send PO via Email"
                          className="rounded-lg bg-[#2563EB] p-1.5 text-white hover:bg-[#1D4ED8]"
                        >
                          <Mail className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePoId(po.id)}
                          title="Delete PO"
                          className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Printable PO PDF Preview Modal */}
        {pdfPreviewPo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setPdfPreviewPo(null)} />
            <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white p-6 border border-[#E7E0D5] shadow-2xl space-y-4">
              <div className="flex justify-between items-start border-b border-[#EFE9DF] pb-3">
                <div>
                  <p className="text-[11px] font-bold uppercase text-[#B45309]">BiteFlow Burgers · Official Direct PO</p>
                  <h3 className="font-display text-lg font-extrabold text-[#1E1B18]">
                    Purchase Order {pdfPreviewPo.poNumber}
                  </h3>
                </div>
                <button type="button" onClick={() => setPdfPreviewPo(null)} className="cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[#6B6359] block">Supplier</span>
                  <strong className="text-[#1E1B18]">{pdfPreviewPo.supplierName}</strong>
                </div>
                <div>
                  <span className="text-[#6B6359] block">Expected Delivery</span>
                  <strong className="font-mono">{pdfPreviewPo.expectedDeliveryDate}</strong>
                </div>
                <div>
                  <span className="text-[#6B6359] block">Material</span>
                  <strong className="text-[#1E1B18]">{pdfPreviewPo.materialName}</strong>
                </div>
                <div>
                  <span className="text-[#6B6359] block">Payment Terms</span>
                  <strong>{pdfPreviewPo.paymentTerms || "Net 7 Days"}</strong>
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF6EC] border border-[#E7E0D5] p-3 flex justify-between items-center text-sm font-bold">
                <span>
                  {pdfPreviewPo.orderedQuantity} {pdfPreviewPo.unit} × {formatPKR(pdfPreviewPo.unitPricePkr)}
                </span>
                <span className="font-mono text-base text-[#B45309]">{formatPKR(pdfPreviewPo.totalPkr)}</span>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <a
                  href={buildPoWhatsappHref(pdfPreviewPo)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp PDF Summary
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-4 py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </button>
              </div>
            </div>
          </div>
        )}

        {confirmDeletePoId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setConfirmDeletePoId(null)} />
            <div className="relative z-10 max-w-sm w-full rounded-2xl bg-white p-5 border border-[#E7E0D5] shadow-xl space-y-4">
              <h3 className="font-display text-base font-bold text-[#1E1B18]">Delete Purchase Order?</h3>
              <p className="text-xs text-[#574E42]">This permanently removes the PO record from purchasing.</p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeletePoId(null)}
                  className="rounded-xl border border-[#D8CFC2] px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeletePo(confirmDeletePoId);
                    setConfirmDeletePoId(null);
                  }}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Delete PO
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== SCREEN 22: GOODS RECEIPT NOTE (GRN) ====================
  if (screen === "grn-receiving") {
    const receivablePos = (erp?.purchaseOrders || []).filter((p) => p.status !== "Fully Received");
    const activePo = receivablePos.find((p) => p.id === grnPoId) || receivablePos[0] || null;

    return (
      <div className="space-y-5 animate-tab-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Goods Receipt Note (GRN) &amp; Partial Receiving
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Receive full or partial vendor deliveries against Direct POs. Automatically updates Multi-Location Stock, creates a FEFO Batch, recalculates MWAC, and posts Double-Entry GL.
          </p>
        </div>

        {activePo ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const acc = Number(grnAcceptedQty) || 0;
              if (acc <= 0) return;
              onReceivePoGrn(activePo.id, acc + (Number(grnRejectedQty) || 0), acc, activePo.unitPricePkr, {
                storageLocation: grnLocation,
                expiryDate: grnExpiry
              });
            }}
            className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-[#1E1B18] flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-[#15803D]" />
              Post Goods Receipt Against Purchase Order
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end text-xs">
              <div className="lg:col-span-2">
                <label className="block font-bold text-[#574E42] mb-1">Open Purchase Order</label>
                <select
                  value={activePo.id}
                  onChange={(e) => {
                    setGrnPoId(e.target.value);
                    const next = receivablePos.find((p) => p.id === e.target.value);
                    if (next) {
                      setGrnAcceptedQty(String(Math.max(1, next.orderedQuantity - next.receivedQuantity)));
                    }
                  }}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 font-semibold"
                >
                  {receivablePos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.poNumber} · {p.materialName} (Rem: {Math.max(0, p.orderedQuantity - p.receivedQuantity)}{" "}
                      {p.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">QC Accepted ({activePo.unit})</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={grnAcceptedQty}
                  onChange={(e) => setGrnAcceptedQty(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] px-3 py-2 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">QC Rejected</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={grnRejectedQty}
                  onChange={(e) => setGrnRejectedQty(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Putaway Location</label>
                <select
                  value={grnLocation}
                  onChange={(e) => setGrnLocation(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2"
                >
                  <option value="Cold Storage">Cold Storage</option>
                  <option value="Dry Store">Dry Store</option>
                  <option value="Kitchen Line">Kitchen Line</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Batch Expiry</label>
                <input
                  type="date"
                  value={grnExpiry}
                  onChange={(e) => setGrnExpiry(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] px-2.5 py-2 font-mono"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFE9DF]">
              <p className="text-xs text-[#6B6359]">
                Supplier: <strong className="text-[#1E1B18]">{activePo.supplierName}</strong> · Unit Rate:{" "}
                <strong className="font-mono">{formatPKR(activePo.unitPricePkr)}</strong> · Receipt Value:{" "}
                <strong className="font-mono text-[#15803D]">
                  {formatPKR(Math.round((Number(grnAcceptedQty) || 0) * activePo.unitPricePkr))}
                </strong>
              </p>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1EBE5D] cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Post GRN &amp; Update Stock
              </button>
            </div>
          </form>
        ) : (
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-6 text-center text-sm text-[#6B6359]">
            All Purchase Orders are fully received! Issue a new Direct PO to log another GRN.
          </div>
        )}

        {/* GRN History Ledger */}
        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC]">
            <h3 className="font-display text-sm font-bold text-[#1E1B18]">
              Posted Goods Receipt Notes ({purchases.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-3">GRN #</th>
                  <th className="px-4 py-3">Material</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3 text-right">Qty Received</th>
                  <th className="px-4 py-3 text-right">Total Cost</th>
                  <th className="px-4 py-3">Payment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#1E1B18]">{p.grnNumber}</td>
                    <td className="px-4 py-3 font-semibold">{p.inventoryItemName}</td>
                    <td className="px-4 py-3">{p.supplierName}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#15803D]">
                      +{formatStockQuantity(p.quantityReceived, p.unit)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold">{formatPKR(p.totalCostPkr)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                          p.paymentStatus === "Paid"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {p.paymentStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ==================== SCREEN 24: AUTO-PO ADMIN AUTOMATION RULES ====================
  const config = erp?.autoPoConfig || {
    enabled: true,
    mode: "draft-approval",
    notifyWhatsapp: true,
    notifyEmail: false,
    lastRunAt: null,
    executionLog: []
  };

  const { createdPos: autoTriggerPos = [] } = evaluateAutoPoTriggers({
    inventory,
    planningMeta: erp?.planningMeta || {},
    purchaseOrders: erp?.purchaseOrders || [],
    suppliers,
    supplierMappings: erp?.supplierMappings || [],
    autoPoConfig: { ...config, enabled: true }
  });
  const pendingTriggers = autoTriggerPos.map((po) => {
    const inv = inventory.find((i) => i.id === po.inventoryItemId);
    const meta = erp?.planningMeta?.[po.inventoryItemId];
    const rop = meta
      ? Math.round((meta.avgDailyConsumption ?? 5) * (meta.planningLeadTimeDays ?? 2) + (meta.safetyStock ?? 0))
      : inv?.reorderLevel ?? 0;
    return {
      inventoryItemId: po.inventoryItemId,
      materialName: po.materialName,
      supplierName: po.supplierName,
      currentStock: inv?.currentStock ?? 0,
      rop,
      unit: po.unit,
      suggestedQty: po.orderedQuantity,
      estimatedTotalPkr: po.totalPkr
    };
  });

  const normalizedMode =
    config.mode === "full-auto" || config.mode === "full_auto_dispatch"
      ? "full-auto"
      : "draft-approval";

  return (
    <div className="space-y-5 animate-tab-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Auto-PO Admin Automation Rules
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Automatically generate Direct Purchase Orders whenever live stock drops to or below exact ROP.
          </p>
        </div>
        <button
          type="button"
          onClick={onRunAutoPoScan}
          data-testid="run-autopo-scan-btn"
          className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer shadow-xs"
        >
          <Sparkles className="h-4 w-4" />
          Run Auto-PO ROP Scan Now ({pendingTriggers.length} due)
        </button>
      </div>

      {/* Mode A vs Mode B Selector */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            id: "full-auto",
            title: "Mode A: Full Auto-Dispatch",
            desc: "Immediately issues Direct POs in 'Sent' status as soon as any raw material crosses its exact Reorder Point (ROP) during POS/KDS deductions."
          },
          {
            id: "draft-approval",
            title: "Mode B: Draft PO with Admin Approval",
            desc: "Automatically creates 'Draft' Purchase Orders and pushes an approval alert to the Notification Center so the Owner/Admin can review before dispatch."
          }
        ].map((opt) => {
          const active = normalizedMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateAutoPoConfig({ ...config, mode: opt.id })}
              className={`rounded-2xl border-2 p-5 text-left transition-all cursor-pointer ${
                active
                  ? "bg-[#FEF9C3]/70 border-[#F59E0B] shadow-sm"
                  : "bg-white border-[#E7E0D5] hover:border-[#C5BBAE]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#1E1B18]">{opt.title}</h2>
                <span
                  className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                    active ? "bg-[#1E1B18] text-[#FDE047]" : "bg-[#EFE9DF] text-[#6B6359]"
                  }`}
                >
                  {active ? "Active Mode" : "Select"}
                </span>
              </div>
              <p className="text-xs text-[#574E42] mt-2 leading-relaxed">{opt.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Automation Settings & Dispatch Status */}
      <div className="rounded-2xl bg-white border border-[#E7E0D5] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <label className="inline-flex items-center gap-2 font-bold text-[#1E1B18] cursor-pointer">
            <input
              type="checkbox"
              checked={config.enabled !== false}
              onChange={(e) => onUpdateAutoPoConfig({ ...config, enabled: e.target.checked })}
              className="h-4 w-4 accent-[#D99116]"
            />
            Auto-Trigger on KDS / POS Stock Deduction
          </label>
          <label className="inline-flex items-center gap-2 font-semibold text-[#574E42] cursor-pointer">
            <input
              type="checkbox"
              checked={config.notifyWhatsapp !== false}
              onChange={(e) => onUpdateAutoPoConfig({ ...config, notifyWhatsapp: e.target.checked })}
              className="h-4 w-4 accent-[#25D366]"
            />
            WhatsApp PDF Dispatch ({integrationStatus?.whatsappCloud?.connected ? "API Connected" : "Click-to-Chat Mode"})
          </label>
          <label className="inline-flex items-center gap-2 font-semibold text-[#574E42] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(config.notifyEmail)}
              onChange={(e) => onUpdateAutoPoConfig({ ...config, notifyEmail: e.target.checked })}
              className="h-4 w-4 accent-[#2563EB]"
            />
            Email Dispatch ({integrationStatus?.smtpEmail?.connected ? "SMTP Connected" : "Mailto Draft Mode"})
          </label>
        </div>
        <span className="text-[11px] font-mono text-[#786F63]">
          <Settings2 className="h-3.5 w-3.5 inline mr-1" />
          Last scan: {config.lastRunAt ? new Date(config.lastRunAt).toLocaleString() : "Ready"}
        </span>
      </div>

      {/* Current ROP Trigger Candidates */}
      <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC]">
          <h3 className="font-display text-sm font-bold text-[#1E1B18]">
            SKUs Currently Below ROP Without Open PO ({pendingTriggers.length})
          </h3>
        </div>
        {pendingTriggers.length === 0 ? (
          <p className="p-6 text-xs text-center text-[#6B6359]">
            All materials are either above ROP or already have an open Direct PO in progress.
          </p>
        ) : (
          <div className="divide-y divide-[#F3EEE6] text-xs">
            {pendingTriggers.map((t) => (
              <div key={t.inventoryItemId} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#1E1B18]">{t.materialName}</p>
                  <p className="text-[11px] text-[#6B6359]">
                    Stock {t.currentStock} {t.unit} ≤ ROP {t.rop} {t.unit} · Preferred Supplier: {t.supplierName}
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p className="font-bold text-[#B45309]">
                    Order {t.suggestedQty} {t.unit}
                  </p>
                  <p className="text-[11px] text-[#6B6359]">{formatPKR(t.estimatedTotalPkr)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Execution Log */}
      {(config.executionLog || []).length > 0 && (
        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="px-5 py-3 border-b border-[#EFE9DF] bg-[#FAF6EC]">
            <h3 className="font-display text-xs font-bold text-[#1E1B18]">Auto-PO Execution Audit Log</h3>
          </div>
          <div className="divide-y divide-[#F3EEE6] text-xs">
            {config.executionLog.slice(0, 8).map((entry) => (
              <div key={entry.id} className="px-5 py-2.5 flex items-center justify-between">
                <span>
                  <strong className="font-mono text-[#1E1B18] mr-2">{entry.poNumber}</strong>
                  {entry.summary}
                </span>
                <span className="font-mono text-[11px] text-[#786F63]">
                  {new Date(entry.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export { PurchasingModule };
