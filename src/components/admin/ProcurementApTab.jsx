import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Edit3,
  FileCheck2,
  FileText,
  Minus,
  PackageCheck,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
  X
} from "lucide-react";
import {
  adjustNumericValue,
  calculateReorderPoint,
  calculateStockPosition,
  computeApAgingBuckets,
  getSmartPriceStep
} from "../../utils/erpLogic";
import { formatPKR, formatStockQuantity } from "../../utils/storeLogic";
import { SearchableSelect } from "../ui/SearchableSelect";
function ProcurementApTab({
  inventory,
  suppliers,
  erp,
  onOpenAddStockModal,
  onUpdateInventoryCost,
  onDeleteInventoryItem,
  onCreatePr,
  onUpdatePr,
  onDeletePr,
  onApprovePr,
  onConvertPrToPo,
  onUpdatePo,
  onDeletePo,
  onReceivePoGrn,
  onCreateInvoice,
  onDeleteInvoice,
  onResolveInvoiceException,
  onRecordSupplierPayment
}) {
  const [subTab, setSubTab] = useState("rop-pr");
  const firstItem = inventory[0];
  const initialUnitPrice = firstItem && (erp.planningMeta[firstItem.id]?.avgUnitCostPkr ?? firstItem.unitCostEstimatePkr) || 500;
  const [prItemId, setPrItemId] = useState(firstItem?.id ?? "");
  const [prQty, setPrQty] = useState("25");
  const [prUnitPrice, setPrUnitPrice] = useState(String(initialUnitPrice));
  const [prPriority, setPrPriority] = useState("Urgent");
  const [editingPrId, setEditingPrId] = useState(null);
  const [editPrQty, setEditPrQty] = useState("");
  const [editPrRate, setEditPrRate] = useState("");
  const [receivingPo, setReceivingPo] = useState(null);
  const [receiveQty, setReceiveQty] = useState("");
  const [acceptedQty, setAcceptedQty] = useState("");
  const [receiveUnitCost, setReceiveUnitCost] = useState("");
  const [invPoId, setInvPoId] = useState(erp.purchaseOrders[0]?.id ?? "");
  const [invNumber, setInvNumber] = useState(`SINV-${Math.floor(8850 + Math.random() * 140)}`);
  const [invQty, setInvQty] = useState("20");
  const [invUnitPrice, setInvUnitPrice] = useState("880");
  const [invTax, setInvTax] = useState("0");
  const [invDueDate, setInvDueDate] = useState("2026-12-05");
  const payableInvoices = erp.invoices.filter((i) => i.totalPayablePkr - i.paidAmountPkr > 0);
  const [payInvoiceId, setPayInvoiceId] = useState(payableInvoices[0]?.id ?? "");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("Bank Transfer");
  const [payAccount, setPayAccount] = useState("Meezan Bank Main");
  const [payRef, setPayRef] = useState("IBFT-261190");
  const aging = computeApAgingBuckets(erp.invoices, "2026-11-26T12:00:00.000Z");
  const exceptionsCount = erp.invoices.filter((i) => i.matchStatus === "Exception").length;
  const openPrCount = erp.requisitions.filter(
    (r) => r.status === "Pending Approval" || r.status === "Approved"
  ).length;
  const openPoCount = erp.purchaseOrders.filter(
    (p) => p.status !== "Fully Received" && p.status !== "Closed"
  ).length;
  const handleManualPrSubmit = (e) => {
    e.preventDefault();
    const qty = Number(prQty);
    const unitPrice = Number(prUnitPrice);
    if (!prItemId || !Number.isFinite(qty) || qty <= 0) return;
    onCreatePr(
      prItemId,
      qty,
      prPriority,
      Number.isFinite(unitPrice) && unitPrice > 0 ? unitPrice : void 0
    );
    setPrQty("25");
  };
  const startEditingPr = (pr) => {
    setEditingPrId(pr.id);
    setEditPrQty(String(pr.quantity));
    setEditPrRate(String(pr.estimatedUnitCostPkr));
  };
  const saveEditingPr = (prId) => {
    const qty = Number(editPrQty);
    const rate = Number(editPrRate);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(rate) || rate <= 0) return;
    onUpdatePr(prId, { quantity: qty, estimatedUnitCostPkr: rate });
    setEditingPrId(null);
  };
  const openPoReceiveBox = (po) => {
    const remaining = Math.max(0, po.orderedQuantity - po.receivedQuantity);
    setReceivingPo(po);
    setReceiveQty(String(remaining));
    setAcceptedQty(String(remaining));
    setReceiveUnitCost(String(po.unitPricePkr));
  };
  const handleConfirmPoGrn = (e) => {
    e.preventDefault();
    if (!receivingPo) return;
    const rq = Number(receiveQty);
    const aq = Number(acceptedQty);
    const uc = Number(receiveUnitCost);
    if (rq <= 0 || aq < 0 || aq > rq || uc <= 0) return;
    onReceivePoGrn(receivingPo.id, rq, aq, uc);
    setReceivingPo(null);
  };
  const handleCreateInvoiceSubmit = (e) => {
    e.preventDefault();
    if (!invPoId || !invNumber.trim()) return;
    onCreateInvoice({
      poId: invPoId,
      invoiceNumber: invNumber.trim(),
      invoiceQuantity: Number(invQty) || 0,
      invoiceUnitPricePkr: Number(invUnitPrice) || 0,
      taxPkr: Number(invTax) || 0,
      dueDate: invDueDate
    });
    setInvNumber(`SINV-${Math.floor(8850 + Math.random() * 900)}`);
  };
  const handlePaymentSubmit = (e) => {
    e.preventDefault();
    const selected = erp.invoices.find((i) => i.id === payInvoiceId) ?? payableInvoices[0];
    if (!selected) return;
    const balance = Math.max(0, selected.totalPayablePkr - selected.paidAmountPkr);
    const amount = Number(payAmount) || balance;
    if (amount <= 0) return;
    onRecordSupplierPayment({
      invoiceId: selected.id,
      amountPkr: Math.min(amount, balance),
      method: payMethod,
      account: payAccount,
      reference: payRef.trim() || `VCH-${Date.now().toString().slice(-4)}`
    });
    setPayAmount("");
  };
  const getIncomingPoQty = (inventoryItemId) => erp.purchaseOrders.filter(
    (po) => po.inventoryItemId === inventoryItemId && ["Approved", "Sent", "Supplier Confirmed", "Partially Received"].includes(po.status)
  ).reduce((sum, po) => sum + Math.max(0, po.orderedQuantity - po.receivedQuantity), 0);
  return <div className="space-y-6 animate-tab-enter">
      {
    /* Header */
  }
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Procurement, 3-Way Match &amp; AP
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            End-to-end Purchase-to-Pay workflow: Reorder Point engine, Purchase Requisitions, PO partial/full GRN receiving, Three-Way Matching, and Accounts Payable aging.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl bg-white border border-[#E7E0D5] px-3 py-1.5 text-xs font-semibold text-[#574E42]">
            Open PRs: <strong className="font-mono text-[#1E1B18]">{openPrCount}</strong>
          </span>
          <span className="rounded-xl bg-white border border-[#E7E0D5] px-3 py-1.5 text-xs font-semibold text-[#574E42]">
            Open POs: <strong className="font-mono text-[#1E1B18]">{openPoCount}</strong>
          </span>
          <span
    className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${exceptionsCount > 0 ? "bg-red-50 border-red-200 text-[#B91C1C]" : "bg-[#DCFCE7] border-[#25D366]/40 text-[#15803D]"}`}
  >
            3-Way Exceptions: <span className="font-mono">{exceptionsCount}</span>
          </span>
        </div>
      </div>

      {
    /* Sub-tab navigation */
  }
      <div role="tablist" aria-label="Procurement and AP sections" className="flex flex-wrap gap-2">
        {[
    { id: "rop-pr", label: `Reorder Point & PRs (${erp.requisitions.length})`, icon: FileText },
    { id: "po", label: `Purchase Orders & GRN (${erp.purchaseOrders.length})`, icon: PackageCheck },
    { id: "invoices", label: `3-Way Match Invoices (${erp.invoices.length})`, icon: FileCheck2 },
    { id: "ap-aging", label: `AP Payments & Aging`, icon: CreditCard }
  ].map((tab) => {
    const Icon = tab.icon;
    const active = subTab === tab.id;
    return <button
      key={tab.id}
      type="button"
      role="tab"
      aria-selected={active}
      onClick={() => setSubTab(tab.id)}
      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${active ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]" : "bg-white text-[#4B4338] border-[#E7E0D5] hover:border-[#1E1B18]"}`}
    >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>;
  })}
      </div>

      {
    /* SUB-TAB 1: Reorder Point & Purchase Requisitions */
  }
      {subTab === "rop-pr" && <div className="space-y-6">
          {
    /* Stock Position & ROP Table */
  }
          <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#1E1B18]">
                  Reorder Point &amp; Live Stock Position Matrix
                </h2>
                <p className="text-xs text-[#6B6359]">
                  Adjust any material&apos;s unit price using <strong>− / +</strong> before raising a PR, add new raw materials, or remove unused items.
                </p>
              </div>
              <button
    type="button"
    onClick={onOpenAddStockModal}
    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] px-3.5 py-2 text-xs font-bold text-[#1E1B18] transition-colors cursor-pointer shrink-0"
  >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Material / Stock</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                    <th className="py-3 pl-5 pr-3">Material &amp; Location</th>
                    <th className="py-3 px-3 text-right">On-Hand</th>
                    <th className="py-3 px-3 text-right">Available</th>
                    <th className="py-3 px-3 text-right">Open PO</th>
                    <th className="py-3 px-3 text-right">ROP</th>
                    <th className="py-3 px-3 text-center">Unit Rate (− / +)</th>
                    <th className="py-3 pl-3 pr-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6]">
                  {inventory.map((item) => {
    const meta = erp.planningMeta[item.id];
    const avgDaily = meta?.avgDailyConsumption ?? 5;
    const leadDays = meta?.planningLeadTimeDays ?? item.leadDays ?? 2;
    const safetyBuffer = meta?.safetyBufferValue ?? 1.25;
    const reserved = meta?.reservedStock ?? 0;
    const blocked = meta?.blockedStock ?? 0;
    const incoming = getIncomingPoQty(item.id);
    const currentUnitRate = meta?.avgUnitCostPkr ?? item.unitCostEstimatePkr;
    const rateStep = getSmartPriceStep(currentUnitRate);
    const rop = calculateReorderPoint(avgDaily, leadDays, safetyBuffer);
    const pos = calculateStockPosition({
      onHand: item.currentStock,
      reserved,
      blocked,
      incoming,
      outstandingDemand: avgDaily
    });
    const belowRop = pos.available <= rop;
    return <tr key={item.id} className="hover:bg-[#FAF8F4]/70">
                        <td className="py-3.5 pl-5 pr-3">
                          <p className="font-bold text-[#1E1B18]">{item.name}</p>
                          <p className="text-[11px] text-[#786F63]">
                            {item.sku} · {meta?.storageLocation ?? "Main Store"} · Proj: {pos.projected} {item.unit}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                          {formatStockQuantity(item.currentStock, item.unit)}
                        </td>
                        <td
      className={`py-3.5 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${belowRop ? "text-[#B91C1C]" : "text-[#15803D]"}`}
    >
                          {pos.available} {item.unit}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#1E1B18] font-semibold whitespace-nowrap">
                          +{incoming} {item.unit}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="font-bold text-[#1E1B18]">{rop}</span>
                          <span className="block text-[10px] text-[#8C8275]">
                            ({avgDaily}×{leadDays}d)+{safety}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D5] bg-[#FAF8F4] p-0.5">
                            <button
      type="button"
      onClick={() => onUpdateInventoryCost(
        item.id,
        adjustNumericValue(currentUnitRate, -rateStep, 1)
      )}
      aria-label={`Decrease price for ${item.name} by ${rateStep} PKR`}
      title={`Reduce rate by PKR ${rateStep}`}
      className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white border border-[#E7E0D5] text-[#1E1B18] hover:bg-red-50 hover:border-red-200 hover:text-[#B91C1C] transition-colors cursor-pointer"
    >
                              <Minus className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <span
      data-testid={`rop-rate-${item.id}`}
      className="min-w-[82px] px-1.5 text-center font-mono tabular-nums text-xs font-bold text-[#1E1B18]"
    >
                              {formatPKR(currentUnitRate)}/{item.unit}
                            </span>
                            <button
      type="button"
      onClick={() => onUpdateInventoryCost(
        item.id,
        adjustNumericValue(currentUnitRate, rateStep, 1)
      )}
      aria-label={`Increase price for ${item.name} by ${rateStep} PKR`}
      title={`Increase rate by PKR ${rateStep}`}
      className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white border border-[#E7E0D5] text-[#1E1B18] hover:bg-[#DCFCE7] hover:border-[#25D366]/50 hover:text-[#15803D] transition-colors cursor-pointer"
    >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
      type="button"
      onClick={() => onCreatePr(
        item.id,
        meta?.moq ?? item.reorderQuantity,
        belowRop ? "Critical" : "Normal",
        currentUnitRate
      )}
      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer transition-colors ${belowRop ? "bg-[#F59E0B] text-[#1E1B18] hover:bg-[#FDE047]" : "bg-[#EFE9DF] text-[#4B4338] hover:bg-[#E2D6C3]"}`}
    >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Raise PR</span>
                            </button>
                            <button
      type="button"
      onClick={() => onDeleteInventoryItem(item.id)}
      aria-label={`Delete material ${item.name}`}
      title={`Delete ${item.name}`}
      className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50/70 p-1.5 text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C] transition-colors cursor-pointer"
    >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>;
  })}
                </tbody>
              </table>
            </div>
          </section>

          {
    /* Purchase Requisitions Queue + Create Manual PR */
  }
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <section className="xl:col-span-8 rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EFE9DF]">
                <h2 className="font-display text-base font-bold text-[#1E1B18]">
                  Purchase Requisitions (PR) Queue
                </h2>
                <p className="text-xs text-[#6B6359]">
                  Lower or raise any PR&apos;s rate or quantity with <strong>− / +</strong>, edit exact values, delete unwanted PRs, or approve and convert to PO.
                </p>
              </div>
              <div className="divide-y divide-[#F3EEE6]">
                {erp.requisitions.length === 0 ? <div className="px-5 py-10 text-center text-xs text-[#786F63]">
                    No active requisitions. Click <strong>Raise PR</strong> above or create a manual requisition on the right.
                  </div> : erp.requisitions.map((pr) => {
    const isEditing = editingPrId === pr.id;
    const priceStep = getSmartPriceStep(pr.estimatedUnitCostPkr);
    const canEdit = pr.status !== "Converted to PO";
    return <div
      key={pr.id}
      data-testid={`pr-row-${pr.prNumber}`}
      className="px-5 py-4 space-y-3 hover:bg-[#FAF8F4]/70"
    >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#1E1B18]">
                                {pr.prNumber}
                              </span>
                              <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${pr.priority === "Critical" ? "bg-red-50 text-[#B91C1C]" : pr.priority === "Urgent" ? "bg-[#FEF9C3] text-[#B45309]" : "bg-[#EFE9DF] text-[#574E42]"}`}
    >
                                {pr.priority}
                              </span>
                              <span className="rounded-full bg-[#F4EFE4] px-2 py-0.5 text-[10px] font-semibold text-[#574E42]">
                                Source: {pr.source}
                              </span>
                              <span
      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${pr.status === "Converted to PO" ? "bg-[#DCFCE7] text-[#15803D]" : pr.status === "Approved" ? "bg-[#FAF8F4] text-[#574E42]" : "bg-[#FEF9C3] text-[#B45309]"}`}
    >
                                {pr.status}
                              </span>
                            </div>
                            <p className="text-sm font-bold text-[#1E1B18] mt-1">
                              {pr.quantity} {pr.unit} · {pr.materialName}
                            </p>
                            <p className="text-xs text-[#6B6359]">
                              Vendor: {pr.preferredSupplierName} · Rate:{" "}
                              <strong className="font-mono text-[#1E1B18]">
                                {formatPKR(pr.estimatedUnitCostPkr)}/{pr.unit}
                              </strong>{" "}
                              · Est. Total:{" "}
                              <strong
      data-testid={`pr-total-${pr.prNumber}`}
      className="font-mono text-[#1E1B18]"
    >
                                {formatPKR(pr.estimatedTotalPkr)}
                              </strong>{" "}
                              · Need by {pr.requiredDate}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {canEdit && !isEditing && <button
      type="button"
      onClick={() => startEditingPr(pr)}
      aria-label={`Edit ${pr.prNumber} price and quantity`}
      className="inline-flex items-center gap-1 rounded-xl border border-[#DDD5C7] bg-white px-2.5 py-2 text-xs font-bold text-[#4B4338] hover:border-[#1E1B18] hover:text-[#1E1B18] cursor-pointer"
    >
                                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Edit</span>
                              </button>}
                            {pr.status === "Pending Approval" && <button
      type="button"
      onClick={() => onApprovePr(pr.id)}
      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-3 py-2 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
    >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Approve PR</span>
                              </button>}
                            {pr.status === "Approved" && <button
      type="button"
      onClick={() => {
        onConvertPrToPo(pr.id);
        setSubTab("po");
      }}
      className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-bold text-white hover:bg-[#1EBE5D] cursor-pointer"
    >
                                <span>Convert to PO</span>
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>}
                            <button
      type="button"
      onClick={() => onDeletePr(pr.id)}
      aria-label={`Delete requisition ${pr.prNumber}`}
      title={`Delete ${pr.prNumber}`}
      className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50/80 p-2 text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C] transition-colors cursor-pointer"
    >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {
      /* Quick - / + Price & Quantity Stepper Bar or Custom Edit Row */
    }
                        {canEdit && (isEditing ? <div className="flex flex-wrap items-end gap-2.5 rounded-xl bg-[#FEF9C3]/55 border border-[#F59E0B]/40 p-3">
                              <div>
                                <label className="block text-[11px] font-bold text-[#574E42] mb-1">
                                  Quantity ({pr.unit})
                                </label>
                                <input
      type="number"
      min="1"
      value={editPrQty}
      onChange={(e) => setEditPrQty(e.target.value)}
      aria-label={`Custom quantity for ${pr.prNumber}`}
      className="w-24 rounded-lg border border-[#DDD5C7] bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-[#1E1B18]"
    />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-[#574E42] mb-1">
                                  Unit Price (PKR)
                                </label>
                                <input
      type="number"
      min="1"
      value={editPrRate}
      onChange={(e) => setEditPrRate(e.target.value)}
      aria-label={`Custom unit price for ${pr.prNumber}`}
      className="w-28 rounded-lg border border-[#DDD5C7] bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-[#1E1B18]"
    />
                              </div>
                              <div className="flex items-center gap-1.5 ml-auto">
                                <button
      type="button"
      onClick={() => saveEditingPr(pr.id)}
      className="inline-flex items-center gap-1 rounded-lg bg-[#1E1B18] px-3 py-1.5 text-xs font-bold text-[#FDE047] cursor-pointer"
    >
                                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Save</span>
                                </button>
                                <button
      type="button"
      onClick={() => setEditingPrId(null)}
      aria-label="Cancel editing PR"
      className="inline-flex items-center justify-center rounded-lg border border-[#D8CFC2] bg-white p-1.5 text-[#574E42] hover:text-[#1E1B18] cursor-pointer"
    >
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div> : <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] px-3 py-2 text-xs">
                              <div className="inline-flex items-center gap-1.5">
                                <span className="font-semibold text-[#6B6359]">Qty:</span>
                                <button
      type="button"
      onClick={() => onUpdatePr(pr.id, {
        quantity: adjustNumericValue(pr.quantity, -1, 1)
      })}
      aria-label={`Decrease quantity for ${pr.prNumber}`}
      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#DDD5C7] bg-white text-[#1E1B18] hover:bg-red-50 hover:border-red-200 hover:text-[#B91C1C] cursor-pointer"
    >
                                  <Minus className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <span className="min-w-[44px] text-center font-mono font-bold text-[#1E1B18]">
                                  {pr.quantity} {pr.unit}
                                </span>
                                <button
      type="button"
      onClick={() => onUpdatePr(pr.id, {
        quantity: adjustNumericValue(pr.quantity, 1, 1)
      })}
      aria-label={`Increase quantity for ${pr.prNumber}`}
      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#DDD5C7] bg-white text-[#1E1B18] hover:bg-[#DCFCE7] hover:border-[#25D366]/50 hover:text-[#15803D] cursor-pointer"
    >
                                  <Plus className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>

                              <span className="text-[#DDD5C7]" aria-hidden="true">|</span>

                              <div className="inline-flex items-center gap-1.5">
                                <span className="font-semibold text-[#6B6359]">Price (− / +):</span>
                                <button
      type="button"
      onClick={() => onUpdatePr(pr.id, {
        estimatedUnitCostPkr: adjustNumericValue(
          pr.estimatedUnitCostPkr,
          -priceStep,
          1
        )
      })}
      aria-label={`Lower price for ${pr.prNumber} by ${priceStep} PKR`}
      className="inline-flex items-center gap-0.5 h-6 px-2 rounded-md border border-red-200 bg-red-50/70 text-[11px] font-bold text-[#B91C1C] hover:bg-red-50 cursor-pointer"
    >
                                  <Minus className="h-3 w-3" aria-hidden="true" />
                                  <span>{priceStep}</span>
                                </button>
                                <span className="min-w-[74px] text-center font-mono font-bold text-[#1E1B18]">
                                  {formatPKR(pr.estimatedUnitCostPkr)}
                                </span>
                                <button
      type="button"
      onClick={() => onUpdatePr(pr.id, {
        estimatedUnitCostPkr: adjustNumericValue(
          pr.estimatedUnitCostPkr,
          priceStep,
          1
        )
      })}
      aria-label={`Increase price for ${pr.prNumber} by ${priceStep} PKR`}
      className="inline-flex items-center gap-0.5 h-6 px-2 rounded-md border border-[#25D366]/40 bg-[#DCFCE7] text-[11px] font-bold text-[#15803D] hover:bg-[#DCFCE7] cursor-pointer"
    >
                                  <Plus className="h-3 w-3" aria-hidden="true" />
                                  <span>{priceStep}</span>
                                </button>
                              </div>
                            </div>)}
                      </div>;
  })}
              </div>
            </section>

            {
    /* Quick Manual PR Creation with +/- Qty and +/- Unit Price */
  }
            <form
    onSubmit={handleManualPrSubmit}
    className="xl:col-span-4 rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-4 h-fit"
  >
              <div>
                <h3 className="font-display text-base font-bold text-[#1E1B18]">
                  Create Manual Requisition
                </h3>
                <p className="text-xs text-[#6B6359] mt-0.5">
                  Set custom quantity and lower or raise the unit price before raising a PR.
                </p>
              </div>
              <div>
                <label htmlFor="pr-mat" className="block text-xs font-semibold text-[#574E42] mb-1">
                  Raw Material
                </label>
                <SearchableSelect
    id="pr-mat"
    value={prItemId}
    onChange={(e) => {
      const nextId = e.target.value;
      setPrItemId(nextId);
      const found = inventory.find((i) => i.id === nextId);
      if (found) {
        const cost = erp.planningMeta[found.id]?.avgUnitCostPkr ?? found.unitCostEstimatePkr;
        setPrUnitPrice(String(cost));
      }
    }}
    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#1E1B18]"
  >
                  {inventory.map((i) => <option key={i.id} value={i.id}>
                      {i.name} ({i.currentStock} {i.unit})
                    </option>)}
                </SearchableSelect>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pr-qty" className="block text-xs font-semibold text-[#574E42] mb-1">
                    Quantity
                  </label>
                  <div className="flex items-center gap-1">
                    <button
    type="button"
    onClick={() => setPrQty(String(adjustNumericValue(Number(prQty) || 1, -1, 1)))}
    aria-label="Decrease manual PR quantity"
    className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DDD5C7] bg-[#FAF8F4] text-[#1E1B18] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
  >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <input
    id="pr-qty"
    type="number"
    min="1"
    value={prQty}
    onChange={(e) => setPrQty(e.target.value)}
    className="w-full min-w-0 rounded-xl border border-[#DDD5C7] px-2.5 py-2 text-center text-sm font-mono"
  />
                    <button
    type="button"
    onClick={() => setPrQty(String(adjustNumericValue(Number(prQty) || 1, 1, 1)))}
    aria-label="Increase manual PR quantity"
    className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DDD5C7] bg-[#FAF8F4] text-[#1E1B18] hover:bg-[#DCFCE7] hover:text-[#15803D] cursor-pointer"
  >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="pr-prio" className="block text-xs font-semibold text-[#574E42] mb-1">
                    Priority
                  </label>
                  <SearchableSelect
    id="pr-prio"
    value={prPriority}
    onChange={(e) => setPrPriority(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm h-9"
  >
                    <option value="Normal">Normal</option>
                    <option value="Urgent">Urgent</option>
                    <option value="Critical">Critical</option>
                  </SearchableSelect>
                </div>
              </div>

              <div>
                <label htmlFor="pr-price" className="block text-xs font-semibold text-[#574E42] mb-1">
                  Unit Price (PKR) — Lower or Raise
                </label>
                <div className="flex items-center gap-1.5">
                  <button
    type="button"
    onClick={() => {
      const curr = Number(prUnitPrice) || 50;
      const step = getSmartPriceStep(curr);
      setPrUnitPrice(String(adjustNumericValue(curr, -step, 1)));
    }}
    aria-label="Decrease manual PR unit price"
    className="inline-flex h-9 px-2.5 shrink-0 items-center justify-center gap-0.5 rounded-lg border border-red-200 bg-red-50 text-xs font-bold text-[#B91C1C] hover:bg-red-50 cursor-pointer"
  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{getSmartPriceStep(Number(prUnitPrice) || 50)}</span>
                  </button>
                  <input
    id="pr-price"
    type="number"
    min="1"
    value={prUnitPrice}
    onChange={(e) => setPrUnitPrice(e.target.value)}
    className="w-full min-w-0 rounded-xl border border-[#DDD5C7] px-3 py-2 text-center text-sm font-mono font-bold text-[#1E1B18]"
  />
                  <button
    type="button"
    onClick={() => {
      const curr = Number(prUnitPrice) || 50;
      const step = getSmartPriceStep(curr);
      setPrUnitPrice(String(adjustNumericValue(curr, step, 1)));
    }}
    aria-label="Increase manual PR unit price"
    className="inline-flex h-9 px-2.5 shrink-0 items-center justify-center gap-0.5 rounded-lg border border-[#25D366]/40 bg-[#DCFCE7] text-xs font-bold text-[#15803D] hover:bg-[#DCFCE7] cursor-pointer"
  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{getSmartPriceStep(Number(prUnitPrice) || 50)}</span>
                  </button>
                </div>
                <p className="mt-1.5 text-xs font-mono text-[#574E42] flex items-center justify-between">
                  <span>Estimated PR Total:</span>
                  <strong className="text-[#1E1B18]">
                    {formatPKR(Math.round((Number(prQty) || 0) * (Number(prUnitPrice) || 0)))}
                  </strong>
                </p>
              </div>

              <button
    type="submit"
    className="w-full rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] py-2.5 text-sm font-bold text-[#1E1B18] transition-colors cursor-pointer"
  >
                Submit Purchase Requisition
              </button>
            </form>
          </div>
        </div>}

      {
    /* SUB-TAB 2: Purchase Orders & Partial/Full GRN Receiving */
  }
      {subTab === "po" && <div className="space-y-5">
          {receivingPo && <form
    onSubmit={handleConfirmPoGrn}
    className="rounded-2xl bg-[#FEF9C3]/65 border border-[#F59E0B]/50 p-5 space-y-4"
  >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#1E1B18]">
                    Receive Goods (GRN) against {receivingPo.poNumber} · {receivingPo.materialName}
                  </h3>
                  <p className="text-xs text-[#574E42]">
                    Ordered: {receivingPo.orderedQuantity} {receivingPo.unit} · Already Received:{" "}
                    {receivingPo.receivedQuantity} {receivingPo.unit} · Updates Inventory via MWAC &amp; creates FEFO Batch.
                  </p>
                </div>
                <button
    type="button"
    onClick={() => setReceivingPo(null)}
    className="text-xs font-bold text-[#574E42] hover:text-[#1E1B18] cursor-pointer"
  >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold text-[#574E42] mb-1">
                    Delivered Qty ({receivingPo.unit})
                  </label>
                  <input
    type="number"
    min="0.1"
    step="0.1"
    value={receiveQty}
    onChange={(e) => {
      setReceiveQty(e.target.value);
      setAcceptedQty(e.target.value);
    }}
    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm font-mono"
  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#574E42] mb-1">
                    QC Accepted Qty ({receivingPo.unit})
                  </label>
                  <input
    type="number"
    min="0"
    step="0.1"
    value={acceptedQty}
    onChange={(e) => setAcceptedQty(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm font-mono"
  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#574E42] mb-1">
                    Unit Cost (PKR) − / +
                  </label>
                  <div className="flex items-center gap-1">
                    <button
    type="button"
    onClick={() => {
      const curr = Number(receiveUnitCost) || 50;
      const step = getSmartPriceStep(curr);
      setReceiveUnitCost(String(adjustNumericValue(curr, -step, 1)));
    }}
    aria-label="Decrease GRN unit cost"
    className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-[#B91C1C] hover:bg-red-50 cursor-pointer"
  >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <input
    type="number"
    min="1"
    value={receiveUnitCost}
    onChange={(e) => setReceiveUnitCost(e.target.value)}
    className="w-full min-w-0 rounded-xl border border-[#DDD5C7] bg-white px-2.5 py-2 text-center text-sm font-mono"
  />
                    <button
    type="button"
    onClick={() => {
      const curr = Number(receiveUnitCost) || 50;
      const step = getSmartPriceStep(curr);
      setReceiveUnitCost(String(adjustNumericValue(curr, step, 1)));
    }}
    aria-label="Increase GRN unit cost"
    className="inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-[#25D366]/40 bg-[#DCFCE7] text-[#15803D] hover:bg-[#DCFCE7] cursor-pointer"
  >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <button
    type="submit"
    className="rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] py-2.5 px-4 text-xs sm:text-sm font-bold text-white cursor-pointer"
  >
                  Post GRN &amp; Update Stock
                </button>
              </div>
            </form>}

          <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF]">
              <h2 className="font-display text-base font-bold text-[#1E1B18]">
                Active Supplier Purchase Orders (PO)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                    <th className="py-3 pl-5 pr-3">PO # / Linked PR</th>
                    <th className="py-3 px-3">Supplier &amp; Terms</th>
                    <th className="py-3 px-3">Material</th>
                    <th className="py-3 px-3 text-right">Received / Ordered</th>
                    <th className="py-3 px-3 text-center">Unit Price (− / +)</th>
                    <th className="py-3 px-3 text-right">Total (PKR)</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6]">
                  {erp.purchaseOrders.map((po) => {
    const remaining = Math.max(0, po.orderedQuantity - po.receivedQuantity);
    const step = getSmartPriceStep(po.unitPricePkr);
    return <tr key={po.id} className="hover:bg-[#FAF8F4]/70">
                        <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                          <p className="font-mono font-bold text-[#1E1B18]">{po.poNumber}</p>
                          <p className="text-[11px] text-[#786F63]">
                            {po.linkedPrNumber ?? "Direct PO"} · ETA {po.expectedDeliveryDate}
                          </p>
                        </td>
                        <td className="py-3.5 px-3">
                          <p className="font-semibold text-[#1E1B18]">{po.supplierName}</p>
                          <p className="text-[11px] text-[#786F63]">{po.paymentTerms}</p>
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-[#1E1B18]">
                          {po.materialName}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="font-bold text-[#1E1B18]">{po.receivedQuantity}</span> /{" "}
                          {po.orderedQuantity} {po.unit}
                        </td>
                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D5] bg-[#FAF8F4] p-0.5">
                            <button
      type="button"
      onClick={() => onUpdatePo(po.id, {
        unitPricePkr: adjustNumericValue(po.unitPricePkr, -step, 1)
      })}
      aria-label={`Lower unit price for ${po.poNumber}`}
      className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white border border-[#E7E0D5] text-[#1E1B18] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
    >
                              <Minus className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <span className="min-w-[66px] text-center font-mono text-xs font-bold text-[#1E1B18]">
                              {formatPKR(po.unitPricePkr)}
                            </span>
                            <button
      type="button"
      onClick={() => onUpdatePo(po.id, {
        unitPricePkr: adjustNumericValue(po.unitPricePkr, step, 1)
      })}
      aria-label={`Increase unit price for ${po.poNumber}`}
      className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white border border-[#E7E0D5] text-[#1E1B18] hover:bg-[#DCFCE7] hover:text-[#15803D] cursor-pointer"
    >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                          {formatPKR(po.totalPkr)}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${po.status === "Fully Received" ? "bg-[#DCFCE7] text-[#15803D]" : po.status === "Partially Received" ? "bg-[#FEF9C3] text-[#B45309]" : "bg-[#FAF8F4] text-[#574E42]"}`}
    >
                            {po.status}
                          </span>
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {remaining > 0 ? <button
      type="button"
      onClick={() => openPoReceiveBox(po)}
      className="inline-flex items-center gap-1 rounded-xl bg-[#1E1B18] px-3 py-1.5 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer"
    >
                                <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Receive GRN</span>
                              </button> : <span className="text-xs font-semibold text-[#15803D]">Completed</span>}
                            <button
      type="button"
      onClick={() => onDeletePo(po.id)}
      aria-label={`Delete purchase order ${po.poNumber}`}
      className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50/80 p-1.5 text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
    >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>;
  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>}

      {
    /* SUB-TAB 3: Supplier Invoices & Three-Way Matching */
  }
      {subTab === "invoices" && <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <section className="xl:col-span-8 rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF]">
              <h2 className="font-display text-base font-bold text-[#1E1B18]">
                Three-Way Matching Engine (PO vs GRN Accepted vs Supplier Invoice)
              </h2>
              <p className="text-xs text-[#6B6359]">
                Automatically flags quantity or unit price variances before authorizing Accounts Payable settlement.
              </p>
            </div>
            <div className="divide-y divide-[#F3EEE6]">
              {erp.invoices.map((inv) => {
    const outstanding = Math.max(0, inv.totalPayablePkr - inv.paidAmountPkr);
    return <div key={inv.id} className="p-5 space-y-2.5 hover:bg-[#FAF8F4]/70">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#1E1B18]">
                          {inv.invoiceNumber}
                        </span>
                        <span className="text-xs font-semibold text-[#574E42]">
                          {inv.supplierName}
                        </span>
                        <span className="text-[11px] font-mono text-[#786F63]">
                          ({inv.linkedPoNumber} / {inv.linkedGrnNumber})
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${inv.matchStatus === "Matched" ? "bg-[#DCFCE7] text-[#15803D]" : "bg-red-50 text-[#B91C1C]"}`}
    >
                          {inv.matchStatus === "Exception" ? <ShieldAlert className="h-3 w-3" aria-hidden="true" /> : <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                          <span>{inv.matchStatus}</span>
                        </span>
                        <span className="rounded-full bg-[#EFE9DF] px-2.5 py-0.5 text-[11px] font-bold text-[#4B4338]">
                          {inv.status}
                        </span>
                        <button
      type="button"
      onClick={() => onDeleteInvoice(inv.id)}
      aria-label={`Delete invoice ${inv.invoiceNumber}`}
      className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50/80 p-1 text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
    >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] p-3 text-xs">
                      <div>
                        <span className="text-[#786F63] block">PO Qty × Rate</span>
                        <strong className="font-mono text-[#1E1B18]">
                          {inv.poQuantity} {inv.unit} × {formatPKR(inv.poUnitPricePkr)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#786F63] block">GRN Accepted</span>
                        <strong className="font-mono text-[#1E1B18]">
                          {inv.grnAcceptedQuantity} {inv.unit}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#786F63] block">Invoice Billed</span>
                        <strong className="font-mono text-[#1E1B18]">
                          {inv.invoiceQuantity} {inv.unit} × {formatPKR(inv.invoiceUnitPricePkr)}
                        </strong>
                      </div>
                      <div className="text-right">
                        <span className="text-[#786F63] block">Payable / Balance</span>
                        <strong className="font-mono text-[#1E1B18]">
                          {formatPKR(inv.totalPayablePkr)}
                        </strong>
                        <span className="block text-[11px] font-mono text-[#B45309]">
                          Bal: {formatPKR(outstanding)}
                        </span>
                      </div>
                    </div>

                    {inv.matchStatus === "Exception" && inv.exceptionReason && <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#B91C1C]">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                          <span>{inv.exceptionReason}</span>
                        </span>
                        <button
      type="button"
      onClick={() => onResolveInvoiceException(inv.id)}
      className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-800 whitespace-nowrap cursor-pointer"
    >
                          Adjust to GRN Qty &amp; Approve
                        </button>
                      </div>}
                  </div>;
  })}
            </div>
          </section>

          {
    /* Log New Supplier Invoice with Auto 3-Way Match */
  }
          <form
    onSubmit={handleCreateInvoiceSubmit}
    className="xl:col-span-4 rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3.5 h-fit"
  >
            <h3 className="font-display text-base font-bold text-[#1E1B18]">
              Record Supplier Invoice
            </h3>
            <p className="text-xs text-[#6B6359]">
              System runs automatic Three-Way Matching against the linked PO and GRN accepted quantity.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#574E42] mb-1">Linked PO</label>
              <SearchableSelect
    value={invPoId}
    onChange={(e) => {
      const po = erp.purchaseOrders.find((p) => p.id === e.target.value);
      setInvPoId(e.target.value);
      if (po) {
        setInvQty(String(po.receivedQuantity || po.orderedQuantity));
        setInvUnitPrice(String(po.unitPricePkr));
      }
    }}
    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm"
  >
                {erp.purchaseOrders.map((po) => <option key={po.id} value={po.id}>
                    {po.poNumber} · {po.materialName} ({po.receivedQuantity} {po.unit} recvd)
                  </option>)}
              </SearchableSelect>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#574E42] mb-1">
                Supplier Invoice #
              </label>
              <input
    type="text"
    value={invNumber}
    onChange={(e) => setInvNumber(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
  />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#574E42] mb-1">Billed Qty</label>
                <input
    type="number"
    min="1"
    value={invQty}
    onChange={(e) => setInvQty(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
  />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#574E42] mb-1">
                  Billed Unit Price
                </label>
                <input
    type="number"
    min="1"
    value={invUnitPrice}
    onChange={(e) => setInvUnitPrice(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
  />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#574E42] mb-1">Tax (PKR)</label>
                <input
    type="number"
    min="0"
    value={invTax}
    onChange={(e) => setInvTax(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
  />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#574E42] mb-1">Due Date</label>
                <input
    type="date"
    value={invDueDate}
    onChange={(e) => setInvDueDate(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
  />
              </div>
            </div>
            <button
    type="submit"
    className="w-full rounded-xl bg-[#F59E0B] hover:bg-[#FDE047] py-2.5 text-sm font-bold text-[#1E1B18] cursor-pointer"
  >
              Run 3-Way Match &amp; Post Invoice
            </button>
          </form>
        </div>}

      {
    /* SUB-TAB 4: AP Payments & Aging Buckets */
  }
      {subTab === "ap-aging" && <div className="space-y-6">
          {
    /* Aging Buckets */
  }
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[
    { label: "Total AP Payable", val: aging.totalOutstandingPkr, highlight: true },
    { label: "Current (Not Due)", val: aging.currentPkr },
    { label: "1\u201330 Days Overdue", val: aging.days1To30Pkr, warn: aging.days1To30Pkr > 0 },
    { label: "31\u201360 Days Overdue", val: aging.days31To60Pkr },
    { label: "61\u201390 Days Overdue", val: aging.days61To90Pkr },
    { label: "90+ Days Overdue", val: aging.over90DaysPkr }
  ].map((b) => <div
    key={b.label}
    className={`rounded-2xl border p-4 ${b.highlight ? "bg-[#1E1B18] border-[#1E1B18] text-[#FDE047]" : b.warn ? "bg-[#FEF9C3] border-[#E8CB7D] text-[#1E1B18]" : "bg-white border-[#E7E0D5] text-[#1E1B18]"}`}
  >
                <p
    className={`text-[11px] font-semibold ${b.highlight ? "text-[#E7E0D5]" : "text-[#6B6359]"}`}
  >
                  {b.label}
                </p>
                <p className="mt-1.5 font-mono tabular-nums text-lg font-extrabold">
                  {formatPKR(b.val)}
                </p>
              </div>)}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {
    /* Payment Ledger */
  }
            <section className="xl:col-span-7 rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EFE9DF]">
                <h2 className="font-display text-base font-bold text-[#1E1B18]">
                  Supplier Payment Ledger
                </h2>
              </div>
              <div className="divide-y divide-[#F3EEE6]">
                {erp.payments.map((pay) => <div
    key={pay.id}
    className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm"
  >
                    <div>
                      <p className="font-bold text-[#1E1B18]">
                        <span className="font-mono text-xs text-[#785A28] mr-2">
                          {pay.paymentNumber}
                        </span>
                        {pay.supplierName}
                      </p>
                      <p className="text-xs text-[#6B6359]">
                        Invoice {pay.invoiceNumber} · {pay.method} ({pay.account}) · Ref{" "}
                        {pay.reference} · {pay.paymentDate}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-[#15803D]">
                      {formatPKR(pay.amountPkr)}
                    </span>
                  </div>)}
              </div>
            </section>

            {
    /* Record Supplier Payment */
  }
            <form
    onSubmit={handlePaymentSubmit}
    className="xl:col-span-5 rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3.5 h-fit"
  >
              <h3 className="font-display text-base font-bold text-[#1E1B18]">
                Record Partial or Full Supplier Payment
              </h3>
              {payableInvoices.length === 0 ? <p className="text-xs text-[#15803D] font-semibold">
                  All matched supplier invoices are settled!
                </p> : <>
                  <div>
                    <label className="block text-xs font-semibold text-[#574E42] mb-1">
                      Select Unpaid Invoice
                    </label>
                    <SearchableSelect
    value={payInvoiceId || payableInvoices[0]?.id}
    onChange={(e) => setPayInvoiceId(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm"
  >
                      {payableInvoices.map((i) => <option key={i.id} value={i.id}>
                          {i.invoiceNumber} · {i.supplierName} (Bal:{" "}
                          {formatPKR(i.totalPayablePkr - i.paidAmountPkr)})
                        </option>)}
                    </SearchableSelect>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#574E42] mb-1">
                        Payment Amount (PKR)
                      </label>
                      <input
    type="number"
    min="1"
    placeholder="Full balance"
    value={payAmount}
    onChange={(e) => setPayAmount(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
  />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#574E42] mb-1">
                        Method
                      </label>
                      <SearchableSelect
    value={payMethod}
    onChange={(e) => setPayMethod(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm"
  >
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Cash">Cash</option>
                        <option value="Cheque">Cheque</option>
                        <option value="Digital Payment">Digital Payment</option>
                      </SearchableSelect>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#574E42] mb-1">
                        Account
                      </label>
                      <SearchableSelect
    value={payAccount}
    onChange={(e) => setPayAccount(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm"
  >
                        <option value="Meezan Bank Main">Meezan Bank Main</option>
                        <option value="Cash Drawer">Cash Drawer</option>
                      </SearchableSelect>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#574E42] mb-1">
                        Reference #
                      </label>
                      <input
    type="text"
    value={payRef}
    onChange={(e) => setPayRef(e.target.value)}
    className="w-full rounded-xl border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
  />
                    </div>
                  </div>
                  <button
    type="submit"
    className="w-full rounded-xl bg-[#1E1B18] hover:bg-[#332E29] py-2.5 text-sm font-bold text-[#FDE047] cursor-pointer"
  >
                    Post AP Payment &amp; Journal Entry
                  </button>
                </>}
            </form>
          </div>
        </div>}
    </div>;
}
export {
  ProcurementApTab
};
