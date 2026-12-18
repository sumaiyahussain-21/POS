import { useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Eye,
  Mail,
  MessageCircle,
  Minus,
  PackageCheck,
  Plus,
  Printer,
  Receipt,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  X
} from "lucide-react";
import { formatPKR, formatStockQuantity, getPoGrnLineItems } from "../../utils/storeLogic";
import {
  calculatePoTotalAmount,
  calculateReorderPoint
} from "../../utils/erpLogic";
import { evaluateAutoPoTriggers } from "../../utils/erpExtensions";
import { SupplierInvoiceFromPoModal } from "./SupplierInvoiceFromPoModal";
import { SearchableSelect } from "../ui/SearchableSelect";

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
  onSaveGrnDocument,
  onUpdateAutoPoConfig,
  onRunAutoPoScan,
  onCreateInvoice,
  onRecordSupplierPayment,
  onNavigateToSupplierBills
}) {
  // ---- Screen 21: Clean Purchase Order (Single 5-Column Main Table) State ----
  const defaultDeliveryDate = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const [selectedPoView, setSelectedPoView] = useState("new"); // "new" | po.id
  const [poSupplierId, setPoSupplierId] = useState(suppliers[0]?.id || "");
  const [poDraftRows, setPoDraftRows] = useState(() => {
    const first = inventory[0];
    const qty = first?.reorderQuantity || 20;
    const rate = first?.unitCostEstimatePkr || 880;
    return [
      {
        rowId: "po-row-1",
        inventoryItemId: first?.id || "",
        materialName: first?.name || "",
        quantity: String(qty),
        deliveryDate: defaultDeliveryDate,
        unit: first?.unit || "kg",
        unitPricePkr: rate,
        netPricePkr: String(Math.round(qty * rate))
      }
    ];
  });
  const [pdfPreviewPo, setPdfPreviewPo] = useState(null);
  const [confirmDeletePoId, setConfirmDeletePoId] = useState(null);
  const [invoiceModalState, setInvoiceModalState] = useState(null); // { po, existingInvoice, initialMode }

  // ---- Screen 22: GRN State (SRS Page 13 — Manual GR entry vs Purchase Order entry) ----
  const [grnType, setGrnType] = useState("Purchase Order entry");
  const [grnPoId, setGrnPoId] = useState(
    () => erp?.purchaseOrders?.find((p) => p.status !== "Fully Received")?.id || ""
  );
  const [poRowQtyOverrides, setPoRowQtyOverrides] = useState({});
  const [poRowRejectedOverrides, setPoRowRejectedOverrides] = useState({});
  const [manualSupplierId, setManualSupplierId] = useState(suppliers[0]?.id || "");
  const [manualPaymentStatus, setManualPaymentStatus] = useState("Credit");
  const [manualRows, setManualRows] = useState(() => {
    const first = inventory[0];
    return [
      {
        rowId: "manual-1",
        inventoryItemId: first?.id || "",
        materialName: first?.name || "",
        qty: "10",
        rejectedQty: "0",
        unit: first?.unit || "kg",
        batchNumber: `BCH-MAN-${new Date().toISOString().slice(5, 10).replace("-", "")}A`,
        unitPricePkr: first?.unitCostEstimatePkr || 450
      }
    ];
  });
  const [grnLocation, setGrnLocation] = useState("Cold Storage");
  const [grnExpiry, setGrnExpiry] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [grnItemSearch, setGrnItemSearch] = useState("");
  const [grnHistorySearch, setGrnHistorySearch] = useState("");
  const [lastSavedGrn, setLastSavedGrn] = useState(null);

  const supById = new Map(suppliers.map((s) => [s.id, s]));

  // ==================== SCREEN 21: CLEAN PURCHASE ORDER (5-COLUMN SINGLE TABLE — NO TAX/DISCOUNT) ====================
  if (screen === "purchase-orders") {
    const allPos = erp?.purchaseOrders || [];
    const allInvoices = erp?.invoices || [];
    const getLinkedInvoicesForPo = (po) =>
      allInvoices.filter(
        (inv) =>
          inv.poId === po.id ||
          inv.linkedPoNumber === po.poNumber ||
          inv.poNumber === po.poNumber
      );
    const activeSavedPo = selectedPoView !== "new" ? allPos.find((p) => p.id === selectedPoView) || null : null;
    const isNewMode = !activeSavedPo;
    const uomOptions = ["kg", "litre", "L", "pcs", "pieces", "slices", "cans", "boxes", "cartons", "g", "ml"];

    const handleAddPoRow = () => {
      const nextInv = inventory[poDraftRows.length % Math.max(1, inventory.length)] || inventory[0];
      const qty = nextInv?.reorderQuantity || 10;
      const rate = erp?.planningMeta?.[nextInv?.id]?.avgUnitCostPkr ?? nextInv?.unitCostEstimatePkr ?? 450;
      setPoDraftRows((prev) => [
        ...prev,
        {
          rowId: `po-row-${Date.now()}-${prev.length}`,
          inventoryItemId: nextInv?.id || "",
          materialName: nextInv?.name || "",
          quantity: String(qty),
          deliveryDate: defaultDeliveryDate,
          unit: nextInv?.unit || "kg",
          unitPricePkr: rate,
          netPricePkr: String(Math.round(qty * rate))
        }
      ]);
    };

    const handleUpdateDraftRow = (rowId, field, value) => {
      setPoDraftRows((prev) =>
        prev.map((row) => {
          if (row.rowId !== rowId) return row;
          if (field === "inventoryItemId") {
            const inv = inventory.find((i) => i.id === value);
            if (!inv) return row;
            const rate = erp?.planningMeta?.[inv.id]?.avgUnitCostPkr ?? inv.unitCostEstimatePkr ?? 450;
            const qtyNum = Math.max(1, Number(row.quantity) || inv.reorderQuantity || 10);
            return {
              ...row,
              inventoryItemId: inv.id,
              materialName: inv.name,
              unit: inv.unit,
              unitPricePkr: rate,
              netPricePkr: String(Math.round(qtyNum * rate))
            };
          }
          if (field === "quantity") {
            const qtyNum = Math.max(0, Number(value) || 0);
            return {
              ...row,
              quantity: value,
              netPricePkr: String(Math.round(qtyNum * (Number(row.unitPricePkr) || 0)))
            };
          }
          if (field === "netPricePkr") {
            const netNum = Math.max(0, Number(value) || 0);
            const qtyNum = Math.max(1, Number(row.quantity) || 1);
            return {
              ...row,
              netPricePkr: value,
              unitPricePkr: Math.round(netNum / qtyNum)
            };
          }
          return { ...row, [field]: value };
        })
      );
    };

    const handleRemoveDraftRow = (rowId) => {
      setPoDraftRows((prev) => (prev.length > 1 ? prev.filter((r) => r.rowId !== rowId) : prev));
    };

    const handleSaveNewPo = (e) => {
      e.preventDefault();
      const sup = supById.get(poSupplierId) || suppliers[0];
      const validLines = poDraftRows
        .map((r) => {
          const inv = inventory.find((i) => i.id === r.inventoryItemId) || inventory[0];
          const qty = Math.max(1, Number(r.quantity) || 1);
          const netPrice = Math.max(1, Math.round(Number(r.netPricePkr) || 0));
          return {
            inventoryItemId: inv?.id || r.inventoryItemId,
            materialName: inv?.name || r.materialName,
            orderedQuantity: qty,
            receivedQuantity: 0,
            deliveryDate: r.deliveryDate || defaultDeliveryDate,
            unit: r.unit || inv?.unit || "kg",
            unitPricePkr: Math.max(1, Math.round(netPrice / qty)),
            netPricePkr: netPrice
          };
        })
        .filter((l) => l.materialName);

      if (!sup || validLines.length === 0) return;

      const createdPoId = onCreateDirectPo({
        supplierId: sup.id,
        inventoryItemId: validLines[0].inventoryItemId,
        orderedQuantity: validLines[0].orderedQuantity,
        unit: validLines[0].unit,
        unitPricePkr: validLines[0].unitPricePkr,
        netPricePkr: validLines[0].netPricePkr,
        expectedDeliveryDate: validLines[0].deliveryDate,
        items: validLines
      });

      if (createdPoId) {
        setSelectedPoView(createdPoId);
      }
      const first = inventory[0];
      const qty = first?.reorderQuantity || 20;
      const rate = first?.unitCostEstimatePkr || 880;
      setPoDraftRows([
        {
          rowId: `po-row-${Date.now()}`,
          inventoryItemId: first?.id || "",
          materialName: first?.name || "",
          quantity: String(qty),
          deliveryDate: defaultDeliveryDate,
          unit: first?.unit || "kg",
          unitPricePkr: rate,
          netPricePkr: String(Math.round(qty * rate))
        }
      ]);
    };

    const savedPoRows = activeSavedPo
      ? Array.isArray(activeSavedPo.items) && activeSavedPo.items.length > 0
        ? activeSavedPo.items.map((line, idx) => ({
            rowId: `${activeSavedPo.id}-line-${idx}`,
            materialName: line.materialName,
            quantity: line.orderedQuantity,
            deliveryDate: line.deliveryDate || activeSavedPo.expectedDeliveryDate,
            unit: line.unit || activeSavedPo.unit,
            netPricePkr: Number(line.netPricePkr ?? Math.round((line.orderedQuantity || 0) * (line.unitPricePkr || 0)))
          }))
        : [
            {
              rowId: `${activeSavedPo.id}-single`,
              materialName: activeSavedPo.materialName,
              quantity: activeSavedPo.orderedQuantity,
              deliveryDate: activeSavedPo.expectedDeliveryDate,
              unit: activeSavedPo.unit,
              netPricePkr: Number(activeSavedPo.totalPkr ?? Math.round(activeSavedPo.orderedQuantity * activeSavedPo.unitPricePkr))
            }
          ]
      : [];

    const displayedTotalAmount = isNewMode
      ? calculatePoTotalAmount(poDraftRows)
      : calculatePoTotalAmount(savedPoRows);

    const buildPoWhatsappHref = (po) => {
      const sup = supById.get(po.supplierId);
      const cleanPhone = (sup?.whatsappNumber || sup?.phoneNumber || po.supplierWhatsapp || "923004112233").replace(/[^\d]/g, "");
      const lines =
        Array.isArray(po.items) && po.items.length > 0
          ? po.items
              .map(
                (l) =>
                  `- ${l.materialName}: ${l.orderedQuantity} ${l.unit} | Delivery: ${l.deliveryDate || po.expectedDeliveryDate} | Net Price: ${formatPKR(l.netPricePkr ?? l.orderedQuantity * l.unitPricePkr)}`
              )
              .join("\n")
          : `- ${po.materialName}: ${po.orderedQuantity} ${po.unit} | Delivery: ${po.expectedDeliveryDate} | Net Price: ${formatPKR(po.totalPkr)}`;
      const msg = `Assalam-o-Alaikum ${po.supplierName}! BiteFlow Burgers Purchase Order ${po.poNumber}:\n${lines}\nTotal Amount: ${formatPKR(po.totalPkr)}\nPlease confirm delivery.`;
      return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
    };

    const buildPoMailtoHref = (po) => {
      const sup = supById.get(po.supplierId);
      const email = sup?.email || po.supplierEmail || "";
      const subject = `BiteFlow Burgers Purchase Order ${po.poNumber}`;
      const body = `Purchase Order ${po.poNumber}\nSupplier: ${po.supplierName}\nDelivery Date: ${po.expectedDeliveryDate}\nTotal Amount: ${formatPKR(po.totalPkr)}`;
      return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };

    return (
      <div className="space-y-5 animate-tab-enter">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
              Purchase Order (PO)
            </h1>
            <p className="text-sm text-[#574E42] mt-1">
              Clean material order sheet with Net Price and Total Amount. Supplier discounts and taxes are recorded later on the Supplier Invoice screen.
            </p>
          </div>
          <button
            type="button"
            data-testid="new-po-btn"
            onClick={() => setSelectedPoView("new")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
              isNewMode
                ? "bg-[#1E1B18] text-[#FDE047]"
                : "bg-[#F59E0B] text-[#1E1B18] hover:bg-[#FDE047]"
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            New Purchase Order
          </button>
        </div>

        {/* Minimal PO Switcher Bar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[#786F63] mr-1">Saved POs ({allPos.length}):</span>
          {allPos.map((po) => (
            <button
              key={po.id}
              type="button"
              data-testid={`select-po-${po.poNumber}`}
              onClick={() => setSelectedPoView(po.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold border transition-colors cursor-pointer ${
                selectedPoView === po.id
                  ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                  : "bg-white text-[#574E42] border-[#E7E0D5] hover:border-[#1E1B18]"
              }`}
            >
              <span className="font-mono font-bold">{po.poNumber}</span>
              <span className="opacity-80">· {po.supplierName.split(" ")[0]}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                  po.status === "Fully Received"
                    ? "bg-[#DCFCE7] text-[#15803D]"
                    : po.status === "Draft"
                    ? "bg-[#FEF9C3] text-[#B45309]"
                    : "bg-[#FAF8F4] text-[#574E42]"
                }`}
              >
                {po.status}
              </span>
            </button>
          ))}
        </div>

        {/* Single Clean Main Purchase Order Table */}
        <form
          onSubmit={handleSaveNewPo}
          className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden shadow-xs"
        >
          {/* Compact Top Context Strip */}
          <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC] flex flex-wrap items-center justify-between gap-3 text-xs">
            {isNewMode ? (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="font-bold text-[#574E42]" htmlFor="po-supplier-select">
                    Supplier:
                  </label>
                  <SearchableSelect
                    id="po-supplier-select"
                    data-testid="po-supplier-select"
                    value={poSupplierId}
                    onChange={(e) => setPoSupplierId(e.target.value)}
                    className="rounded-xl border border-[#D8CFC2] bg-white px-3 py-1.5 font-semibold text-[#1E1B18]"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>
                <button
                  type="button"
                  data-testid="po-add-row-btn"
                  onClick={handleAddPoRow}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#1E1B18] px-3 py-1.5 text-xs font-bold text-[#FDE047] hover:bg-[#322D27] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Row
                </button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm font-extrabold text-[#1E1B18]">
                    {activeSavedPo.poNumber}
                  </span>
                  <span className="text-[#574E42] font-semibold">{activeSavedPo.supplierName}</span>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                      activeSavedPo.status === "Fully Received" || activeSavedPo.status === "Dispatched"
                        ? "bg-[#DCFCE7] text-[#15803D]"
                        : activeSavedPo.status === "Draft" || activeSavedPo.status === "Draft (Pending Approval)"
                        ? "bg-[#FEF9C3] text-[#B45309]"
                        : "bg-[#FAF8F4] text-[#574E42]"
                    }`}
                  >
                    {activeSavedPo.status}
                  </span>
                  {activeSavedPo.autoGenerated && activeSavedPo.dispatchChannel && (
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-bold border ${
                        activeSavedPo.autoDispatched
                          ? "bg-emerald-50 border-emerald-200 text-[#15803D]"
                          : "bg-amber-50 border-amber-200 text-[#92400E]"
                      }`}
                    >
                      {activeSavedPo.dispatchChannel}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(activeSavedPo.status === "Draft" || activeSavedPo.status === "Draft (Pending Approval)") && (
                    <button
                      type="button"
                      onClick={() => onApproveDraftPo(activeSavedPo.id)}
                      className="rounded-lg bg-[#1E1B18] px-3 py-1.5 text-[11px] font-bold text-[#FDE047] cursor-pointer"
                    >
                      Approve &amp; Send
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="active-po-add-invoice-btn"
                    onClick={() =>
                      setInvoiceModalState({
                        po: activeSavedPo,
                        existingInvoice: null,
                        initialMode: "create"
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F59E0B] hover:bg-[#FDE047] px-2.5 py-1.5 text-[11px] font-bold text-[#1E1B18] cursor-pointer shadow-xs"
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    + Add Supplier Bill / Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfPreviewPo(activeSavedPo)}
                    title="Print / PDF Preview"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 text-[11px] font-bold hover:border-[#1E1B18] cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    PDF
                  </button>
                  <a
                    href={buildPoWhatsappHref(activeSavedPo)}
                    target="_blank"
                    rel="noreferrer"
                    title="Send PO via WhatsApp"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#25D366] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#1EBE5D]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                  <a
                    href={buildPoMailtoHref(activeSavedPo)}
                    title="Send PO via Email"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#1E1B18] px-2.5 py-1.5 text-[11px] font-bold text-[#FDE047] hover:bg-[#332E29]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Email
                  </a>
                  <button
                    type="button"
                    onClick={() => setConfirmDeletePoId(activeSavedPo.id)}
                    title="Delete PO"
                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-[#B91C1C] hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Exact 5-Column Main Table: Material | Quantity | Delivery Date | Unit of Measurement (UoM) | Net Price */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs" data-testid="po-main-table">
              <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-5 py-3.5">Material</th>
                  <th className="px-4 py-3.5 w-32">Quantity</th>
                  <th className="px-4 py-3.5 w-44">Delivery Date</th>
                  <th className="px-4 py-3.5 w-44">Unit of Measurement (UoM)</th>
                  <th className="px-5 py-3.5 text-right w-48">Net Price (PKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {isNewMode
                  ? poDraftRows.map((row, idx) => (
                      <tr key={row.rowId} className="hover:bg-[#FAF6EC]/40">
                        <td className="px-5 py-3">
                          <SearchableSelect
                            aria-label={`Material row ${idx + 1}`}
                            value={row.inventoryItemId}
                            onChange={(e) => handleUpdateDraftRow(row.rowId, "inventoryItemId", e.target.value)}
                            className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-semibold text-[#1E1B18]"
                          >
                            {inventory.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name}
                              </option>
                            ))}
                          </SearchableSelect>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            min={1}
                            step="any"
                            aria-label={`Quantity row ${idx + 1}`}
                            value={row.quantity}
                            onChange={(e) => handleUpdateDraftRow(row.rowId, "quantity", e.target.value)}
                            className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-mono font-bold text-[#1E1B18]"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="date"
                            aria-label={`Delivery Date row ${idx + 1}`}
                            value={row.deliveryDate}
                            onChange={(e) => handleUpdateDraftRow(row.rowId, "deliveryDate", e.target.value)}
                            className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-mono text-[#1E1B18]"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <SearchableSelect
                            aria-label={`Unit of Measurement row ${idx + 1}`}
                            value={row.unit}
                            onChange={(e) => handleUpdateDraftRow(row.rowId, "unit", e.target.value)}
                            className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 font-semibold text-[#1E1B18]"
                          >
                            {[...new Set([row.unit, ...uomOptions])].map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </SearchableSelect>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-2 w-full">
                            <input
                              type="number"
                              min={1}
                              aria-label={`Net Price row ${idx + 1}`}
                              value={row.netPricePkr}
                              onChange={(e) => handleUpdateDraftRow(row.rowId, "netPricePkr", e.target.value)}
                              className="w-32 rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-right font-mono font-bold text-[#1E1B18]"
                            />
                            {poDraftRows.length > 1 && (
                              <button
                                type="button"
                                aria-label={`Remove row ${idx + 1}`}
                                onClick={() => handleRemoveDraftRow(row.rowId)}
                                className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  : savedPoRows.map((row) => (
                      <tr key={row.rowId} className="hover:bg-[#FAF6EC]/40">
                        <td className="px-5 py-3.5 font-bold text-[#1E1B18]">{row.materialName}</td>
                        <td className="px-4 py-3.5 font-mono font-bold text-[#1E1B18]">{row.quantity}</td>
                        <td className="px-4 py-3.5 font-mono text-[#574E42]">{row.deliveryDate}</td>
                        <td className="px-4 py-3.5 font-semibold text-[#574E42]">{row.unit}</td>
                        <td className="px-5 py-3.5 text-right font-mono font-bold text-[#1E1B18]">
                          {formatPKR(row.netPricePkr)}
                        </td>
                      </tr>
                    ))}
              </tbody>

              {/* Summary Footer: Total Amount */}
              <tfoot className="bg-[#FAF6EC] border-t-2 border-[#E7E0D5]" data-testid="po-summary-footer">
                <tr>
                  <td colSpan={4} className="px-5 py-4 text-right font-display text-sm font-extrabold text-[#1E1B18]">
                    Total Amount
                  </td>
                  <td
                    className="px-5 py-4 text-right font-mono text-base font-extrabold text-[#B45309] whitespace-nowrap"
                    data-testid="po-total-amount"
                  >
                    {formatPKR(displayedTotalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {isNewMode && (
            <div className="px-5 py-3.5 border-t border-[#EFE9DF] bg-white flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#6B6359]">
                {poDraftRows.length} material line(s) · No tax or discount applied at PO stage.
              </p>
              <button
                type="submit"
                data-testid="save-po-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer shadow-xs"
              >
                <CheckCircle2 className="h-4 w-4" />
                Save Purchase Order
              </button>
            </div>
          )}
        </form>

        {/* Saved Purchase Orders List — Direct "+ Add Supplier Bill / Invoice" & "Pay Now" Action on Every Row */}
        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-[#B45309]" />
                Purchase Orders &amp; Supplier Billing ({allPos.length})
              </h2>
              <p className="text-[11px] text-[#6B6359]">
                Click <strong>+ Add Supplier Bill / Invoice</strong> on any PO row to auto-fill items &amp; supplier, enter vendor discounts/taxes, and process payment right away.
              </p>
            </div>
            {onNavigateToSupplierBills && (
              <button
                type="button"
                onClick={onNavigateToSupplierBills}
                className="rounded-xl border border-[#D8CFC2] bg-white hover:border-[#1E1B18] px-3 py-1.5 text-[11px] font-bold text-[#1E1B18] cursor-pointer"
              >
                Open Supplier Bills &amp; AP ({allInvoices.length})
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs" data-testid="po-list-table">
              <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-3">PO # / Delivery</th>
                  <th className="px-4 py-3">Supplier &amp; Materials</th>
                  <th className="px-4 py-3 text-right">PO Total</th>
                  <th className="px-4 py-3">Status &amp; Supplier Bill</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {allPos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#786F63]">
                      No saved Purchase Orders yet. Create a PO above to start ordering and billing.
                    </td>
                  </tr>
                ) : (
                  allPos.map((po) => {
                    const linkedBills = getLinkedInvoicesForPo(po);
                    const unpaidBill = linkedBills.find(
                      (b) => Math.max(0, (b.totalPayablePkr || 0) - (b.paidAmountPkr || 0)) > 0
                    );
                    const latestBill = unpaidBill || linkedBills[0] || null;
                    const unpaidBalance = unpaidBill
                      ? Math.max(0, (unpaidBill.totalPayablePkr || 0) - (unpaidBill.paidAmountPkr || 0))
                      : 0;
                    const itemSummary =
                      Array.isArray(po.items) && po.items.length > 1
                        ? `${po.items[0].materialName} +${po.items.length - 1} more`
                        : `${po.materialName} (${po.orderedQuantity} ${po.unit})`;

                    return (
                      <tr
                        key={po.id}
                        data-testid={`po-list-row-${po.poNumber}`}
                        className={`hover:bg-[#FAF6EC]/50 transition-colors ${
                          selectedPoView === po.id ? "bg-[#FEF9C3]/25" : ""
                        }`}
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="font-mono font-extrabold text-[#1E1B18]">{po.poNumber}</p>
                          <p className="text-[11px] font-mono text-[#786F63]">Due {po.expectedDeliveryDate}</p>
                        </td>
                        <td className="px-4 py-3 max-w-[260px]">
                          <p className="font-bold text-[#1E1B18] truncate" title={po.supplierName}>
                            {po.supplierName}
                          </p>
                          <p className="text-[11px] text-[#574E42] truncate" title={itemSummary}>
                            {itemSummary}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-[#1E1B18] whitespace-nowrap">
                          {formatPKR(po.totalPkr)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-block rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                                po.status === "Fully Received"
                                  ? "bg-[#DCFCE7] text-[#15803D]"
                                  : po.status === "Draft"
                                  ? "bg-[#FEF9C3] text-[#B45309]"
                                  : "bg-[#FAF8F4] text-[#574E42]"
                              }`}
                            >
                              {po.status}
                            </span>
                            {latestBill ? (
                              <span
                                className={`inline-block rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                                  unpaidBalance <= 0
                                    ? "bg-[#DCFCE7] text-[#15803D]"
                                    : "bg-[#FEF9C3] text-[#B45309]"
                                }`}
                              >
                                {latestBill.invoiceNumber} ·{" "}
                                {unpaidBalance <= 0 ? "Paid" : `Due ${formatPKR(unpaidBalance)}`}
                              </span>
                            ) : (
                              <span className="text-[10px] text-[#786F63]">No supplier bill yet</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              data-testid={`po-row-add-invoice-${po.poNumber}`}
                              onClick={() =>
                                setInvoiceModalState({
                                  po,
                                  existingInvoice: null,
                                  initialMode: "create"
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#1E1B18] hover:bg-[#332E29] px-2.5 py-1.5 text-[11px] font-bold text-[#FDE047] cursor-pointer transition-colors"
                            >
                              <Receipt className="h-3 w-3" />
                              + Add Supplier Bill / Invoice
                            </button>
                            {unpaidBill && (
                              <button
                                type="button"
                                data-testid={`po-row-pay-now-${po.poNumber}`}
                                onClick={() =>
                                  setInvoiceModalState({
                                    po,
                                    existingInvoice: unpaidBill,
                                    initialMode: "pay"
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                              >
                                <CreditCard className="h-3 w-3" />
                                Pay Now
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedPoView(po.id)}
                              title="View PO details"
                              className="rounded-lg border border-[#D8CFC2] bg-white hover:border-[#1E1B18] p-1.5 text-[#574E42] cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPdfPreviewPo(po)}
                              title="PDF Preview"
                              className="rounded-lg border border-[#D8CFC2] bg-white hover:border-[#1E1B18] p-1.5 text-[#574E42] cursor-pointer"
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Auto-Filled Supplier Invoice & Immediate Payment Popup */}
        {invoiceModalState && (
          <SupplierInvoiceFromPoModal
            po={invoiceModalState.po}
            existingInvoice={invoiceModalState.existingInvoice}
            existingInvoices={allInvoices}
            initialMode={invoiceModalState.initialMode}
            onClose={() => setInvoiceModalState(null)}
            onCreateInvoice={onCreateInvoice}
            onRecordSupplierPayment={onRecordSupplierPayment}
            onOpenSupplierBills={onNavigateToSupplierBills}
          />
        )}

        {/* Printable PO PDF Preview Modal (Clean 5-Column Format) */}
        {pdfPreviewPo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="fixed inset-0 bg-[#1E1B18]/45" onClick={() => setPdfPreviewPo(null)} />
            <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-white p-6 border border-[#E7E0D5] shadow-2xl space-y-4">
              <div className="flex justify-between items-start border-b border-[#EFE9DF] pb-3">
                <div>
                  <p className="text-[11px] font-bold uppercase text-[#B45309]">BiteFlow Burgers · Official Purchase Order</p>
                  <h3 className="font-display text-lg font-extrabold text-[#1E1B18]">
                    {pdfPreviewPo.poNumber} · {pdfPreviewPo.supplierName}
                  </h3>
                </div>
                <button type="button" onClick={() => setPdfPreviewPo(null)} className="cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <table className="w-full text-left text-xs border border-[#E7E0D5] rounded-xl overflow-hidden">
                <thead className="bg-[#FAF6EC] text-[#574E42] font-bold">
                  <tr>
                    <th className="px-3 py-2">Material</th>
                    <th className="px-3 py-2">Quantity</th>
                    <th className="px-3 py-2">Delivery Date</th>
                    <th className="px-3 py-2">UoM</th>
                    <th className="px-3 py-2 text-right">Net Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6]">
                  {(Array.isArray(pdfPreviewPo.items) && pdfPreviewPo.items.length > 0
                    ? pdfPreviewPo.items
                    : [
                        {
                          materialName: pdfPreviewPo.materialName,
                          orderedQuantity: pdfPreviewPo.orderedQuantity,
                          deliveryDate: pdfPreviewPo.expectedDeliveryDate,
                          unit: pdfPreviewPo.unit,
                          netPricePkr: pdfPreviewPo.totalPkr
                        }
                      ]
                  ).map((l, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 font-semibold">{l.materialName}</td>
                      <td className="px-3 py-2 font-mono">{l.orderedQuantity}</td>
                      <td className="px-3 py-2 font-mono">{l.deliveryDate || pdfPreviewPo.expectedDeliveryDate}</td>
                      <td className="px-3 py-2">{l.unit || pdfPreviewPo.unit}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold">
                        {formatPKR(l.netPricePkr ?? Math.round(l.orderedQuantity * l.unitPricePkr))}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#FAF6EC] border-t border-[#E7E0D5] font-bold">
                  <tr>
                    <td colSpan={4} className="px-3 py-2.5 text-right">
                      Total Amount
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#B45309]">
                      {formatPKR(pdfPreviewPo.totalPkr)}
                    </td>
                  </tr>
                </tfoot>
              </table>
              <div className="flex flex-wrap justify-end gap-2">
                <a
                  href={buildPoWhatsappHref(pdfPreviewPo)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp PO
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
                    if (selectedPoView === confirmDeletePoId) setSelectedPoView("new");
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

  // ==================== SCREEN 22: GOODS RECEIPT NOTE (GRN) — SRS PAGES 10 & 13 ====================
  if (screen === "grn-receiving") {
    const receivablePos = (erp?.purchaseOrders || []).filter((p) => p.status !== "Fully Received");
    const activePo = receivablePos.find((p) => p.id === grnPoId) || receivablePos[0] || null;
    const poFetchedRows = activePo ? getPoGrnLineItems(activePo) : [];

    const handleAddManualRow = () => {
      const nextItem = inventory[manualRows.length % Math.max(1, inventory.length)] || inventory[0];
      setManualRows((prev) => [
        ...prev,
        {
          rowId: `manual-${Date.now()}-${prev.length}`,
          inventoryItemId: nextItem?.id || "",
          materialName: nextItem?.name || "",
          qty: "5",
          rejectedQty: "0",
          unit: nextItem?.unit || "kg",
          batchNumber: `BCH-MAN-${new Date().toISOString().slice(5, 10).replace("-", "")}-${prev.length + 1}`,
          unitPricePkr: nextItem?.unitCostEstimatePkr || 400
        }
      ]);
    };

    const handleManualRowChange = (rowId, field, value) => {
      setManualRows((prev) =>
        prev.map((row) => {
          if (row.rowId !== rowId) return row;
          if (field === "inventoryItemId") {
            const matched = inventory.find((i) => i.id === value);
            return {
              ...row,
              inventoryItemId: value,
              materialName: matched?.name || row.materialName,
              unit: matched?.unit || row.unit,
              unitPricePkr: erp?.planningMeta?.[value]?.avgUnitCostPkr ?? matched?.unitCostEstimatePkr ?? row.unitPricePkr
            };
          }
          return { ...row, [field]: value };
        })
      );
    };

    const handleSubmitGrn = (e) => {
      e.preventDefault();
      if (grnType === "Purchase Order entry") {
        if (!activePo || poFetchedRows.length === 0) return;
        const lines = poFetchedRows
          .map((row) => ({
            inventoryItemId: row.inventoryItemId,
            materialName: row.materialName,
            quantityReceived: Number(poRowQtyOverrides[row.rowId] ?? row.qty) || 0,
            rejectedQuantity: Number(poRowRejectedOverrides[row.rowId] ?? 0) || 0,
            unit: row.unit,
            batchNumber: row.batchNumber,
            unitPricePkr: row.unitPricePkr
          }))
          .filter((l) => l.quantityReceived > 0);
        if (lines.length === 0) return;
        if (onSaveGrnDocument) {
          const doc = onSaveGrnDocument({
            grnType: "Purchase Order entry",
            poId: activePo.id,
            poNumber: activePo.poNumber,
            supplierName: activePo.supplierName,
            paymentStatus: "Credit",
            storageLocation: grnLocation,
            expiryDate: grnExpiry,
            lines
          });
          if (doc?.grnNumber) {
            setLastSavedGrn(doc);
            setPoRowQtyOverrides({});
            setPoRowRejectedOverrides({});
          }
        } else if (onReceivePoGrn) {
          const first = lines[0];
          onReceivePoGrn(activePo.id, first.quantityReceived + first.rejectedQuantity, first.quantityReceived, first.unitPricePkr, {
            storageLocation: grnLocation,
            expiryDate: grnExpiry
          });
        }
      } else {
        const sup = supById.get(manualSupplierId) || suppliers[0];
        const lines = manualRows
          .map((row) => {
            const matched = inventory.find((i) => i.id === row.inventoryItemId);
            return {
              inventoryItemId: row.inventoryItemId,
              materialName: matched?.name || row.materialName,
              quantityReceived: Number(row.qty) || 0,
              rejectedQuantity: Number(row.rejectedQty) || 0,
              unit: (row.unit || matched?.unit || "kg").trim(),
              batchNumber: (row.batchNumber || `BCH-MAN-${Date.now().toString().slice(-4)}`).trim(),
              unitPricePkr: Number(row.unitPricePkr) || matched?.unitCostEstimatePkr || 400
            };
          })
          .filter((l) => l.inventoryItemId && l.quantityReceived > 0);
        if (lines.length === 0) return;
        if (onSaveGrnDocument) {
          const doc = onSaveGrnDocument({
            grnType: "Manual GR entry",
            poId: null,
            poNumber: "MANUAL",
            supplierName: "Manual GR Entry",
            paymentStatus: manualPaymentStatus,
            storageLocation: "Kitchen Line",
            expiryDate: grnExpiry,
            lines
          });
          if (doc?.grnNumber) {
            setLastSavedGrn(doc);
          }
        }
      }
    };

    const grnSearchNorm = grnItemSearch.trim().toLowerCase();
    const filteredPoFetchedRows = !grnSearchNorm
      ? poFetchedRows
      : poFetchedRows.filter((row) => {
          const qtyVal = String(poRowQtyOverrides[row.rowId] ?? row.qty ?? "").toLowerCase();
          return (
            String(row.materialName || "").toLowerCase().includes(grnSearchNorm) ||
            qtyVal.includes(grnSearchNorm) ||
            String(row.unit || "").toLowerCase().includes(grnSearchNorm) ||
            String(row.batchNumber || "").toLowerCase().includes(grnSearchNorm)
          );
        });
    const filteredManualRows = !grnSearchNorm
      ? manualRows
      : manualRows.filter((row) => {
          const inv = inventory.find((i) => i.id === row.inventoryItemId);
          return (
            String(row.materialName || inv?.name || "").toLowerCase().includes(grnSearchNorm) ||
            String(inv?.sku || "").toLowerCase().includes(grnSearchNorm) ||
            String(row.qty || "").toLowerCase().includes(grnSearchNorm) ||
            String(row.unit || "").toLowerCase().includes(grnSearchNorm) ||
            String(row.batchNumber || "").toLowerCase().includes(grnSearchNorm)
          );
        });

    const currentTotalValuePkr =
      grnType === "Purchase Order entry"
        ? poFetchedRows.reduce(
            (sum, row) => sum + Math.round((Number(poRowQtyOverrides[row.rowId] ?? row.qty) || 0) * row.unitPricePkr),
            0
          )
        : manualRows.reduce(
            (sum, row) => sum + Math.round((Number(row.qty) || 0) * (Number(row.unitPricePkr) || 0)),
            0
          );

    return (
      <div className="space-y-5 animate-tab-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Goods Receipt Note (GRN)
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Receive stock via <strong>Purchase Order entry</strong> (auto-fetched items; only Qty editable) or{" "}
            <strong>Manual GR entry</strong>. Saving generates a unique GRN Document Number and updates Inventory, FEFO Batches &amp; GL.
          </p>
        </div>

        {/* Newly Generated GRN Document Number Confirmation Banner */}
        {lastSavedGrn && (
          <div
            data-testid="grn-doc-confirmation"
            className="rounded-2xl bg-[#DCFCE7] border border-emerald-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-[#15803D] shrink-0" />
              <div>
                <p className="text-sm font-bold text-emerald-950">
                  GRN Document Created:{" "}
                  <span className="font-mono bg-emerald-200/80 px-2 py-0.5 rounded-md">
                    {lastSavedGrn.grnNumber}
                  </span>
                </p>
                <p className="text-xs text-[#15803D] mt-0.5">
                  {lastSavedGrn.grnType} · {lastSavedGrn.lineCount} item(s) posted to {lastSavedGrn.storageLocation} · Value{" "}
                  <strong className="font-mono">{formatPKR(lastSavedGrn.totalCostPkr)}</strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastSavedGrn(null)}
              className="text-xs font-bold text-[#15803D] hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmitGrn}
          className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-5"
        >
          {/* Step 1: Good Receipt Type + Header Fields */}
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 ${
              grnType === "Purchase Order entry" ? "lg:grid-cols-4" : "lg:grid-cols-2"
            } gap-3 items-end text-xs`}
          >
            <div>
              <label htmlFor="grn-type-select" className="block font-bold text-[#574E42] mb-1">
                Good Receipt Type
              </label>
              <SearchableSelect
                id="grn-type-select"
                data-testid="grn-type-select"
                value={grnType}
                onChange={(e) => {
                  setGrnType(e.target.value);
                  setGrnItemSearch("");
                }}
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FEF9C3]/60 px-3 py-2.5 font-bold text-[#1E1B18]"
              >
                <option value="Purchase Order entry">Purchase Order entry</option>
                <option value="Manual GR entry">Manual GR entry</option>
              </SearchableSelect>
            </div>

            {grnType === "Purchase Order entry" && (
              <>
                <div>
                  <label htmlFor="grn-po-select" className="block font-bold text-[#574E42] mb-1">
                    Purchase Order Number
                  </label>
                  <SearchableSelect
                    id="grn-po-select"
                    data-testid="grn-po-select"
                    value={activePo?.id || ""}
                    onChange={(e) => {
                      setGrnPoId(e.target.value);
                      setPoRowQtyOverrides({});
                      setPoRowRejectedOverrides({});
                    }}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2.5 font-mono font-bold text-[#1E1B18]"
                  >
                    {receivablePos.length === 0 ? (
                      <option value="">No open POs available</option>
                    ) : (
                      receivablePos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.poNumber} · {p.supplierName}
                        </option>
                      ))
                    )}
                  </SearchableSelect>
                </div>

                <div>
                  <label htmlFor="grn-loc" className="block font-bold text-[#574E42] mb-1">
                    Warehouse / Putaway Location
                  </label>
                  <SearchableSelect
                    id="grn-loc"
                    value={grnLocation}
                    onChange={(e) => setGrnLocation(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2.5"
                  >
                    <option value="Cold Storage">Cold Storage</option>
                    <option value="Dry Store">Dry Store</option>
                    <option value="Kitchen Line">Kitchen Line</option>
                  </SearchableSelect>
                </div>
              </>
            )}

            <div>
              <label htmlFor="grn-expiry" className="block font-bold text-[#574E42] mb-1">
                Batch Expiry Date (FEFO)
              </label>
              <input
                id="grn-expiry"
                type="date"
                value={grnExpiry}
                onChange={(e) => setGrnExpiry(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] px-3 py-2.5 font-mono"
              />
            </div>
          </div>

          {/* Contextual Editability Notice */}
          <div className="rounded-xl bg-[#FAF6EC] border border-[#E7E0D5] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#574E42]">
            {grnType === "Purchase Order entry" ? (
              <span>
                <strong>Purchase Order Entry Mode:</strong> Material, Unit, and Batch are auto-fetched from{" "}
                <strong className="font-mono text-[#1E1B18]">{activePo?.poNumber || "selected PO"}</strong> (read-only).{" "}
                <strong className="text-[#B45309]">Only Qty is editable</strong> to support partial deliveries.
              </span>
            ) : (
              <span>
                <strong>Manual GR Entry Mode:</strong> Add rows and enter <strong>Material, Qty, Unit, and Batch</strong>{" "}
                directly for walk-in or direct receipts.
              </span>
            )}
            {grnType === "Manual GR entry" && (
              <div className="flex items-center gap-2">
                <SearchableSelect
                  value={manualPaymentStatus}
                  onChange={(e) => setManualPaymentStatus(e.target.value)}
                  className="rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1 text-xs font-semibold"
                >
                  <option value="Credit">Payment: Credit (AP)</option>
                  <option value="Paid">Payment: Cash Paid</option>
                </SearchableSelect>
                <button
                  type="button"
                  data-testid="add-manual-grn-row"
                  onClick={handleAddManualRow}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#1E1B18] px-3 py-1.5 text-xs font-bold text-[#FDE047] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Row
                </button>
              </div>
            )}
          </div>

          {/* Search Bar directly above Material | Quantity | Unit | Batch header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#786F63]"
                aria-hidden="true"
              />
              <input
                type="text"
                autoComplete="off"
                data-testid="grn-items-search-input"
                value={grnItemSearch}
                onChange={(e) => setGrnItemSearch(e.target.value)}
                placeholder="Search Material, Quantity, Unit, or Batch..."
                aria-label="Search GRN materials, quantity, unit, or batch"
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF8F4] pl-9 pr-8 py-2 text-xs text-[#1E1B18] focus:bg-white focus:border-[#F59E0B] focus:outline-none"
              />
              {grnItemSearch && (
                <button
                  type="button"
                  aria-label="Clear GRN search"
                  onClick={() => setGrnItemSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#786F63] hover:text-[#1E1B18] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <span className="text-[11px] font-mono text-[#786F63]">
              Showing{" "}
              {grnType === "Purchase Order entry"
                ? `${filteredPoFetchedRows.length}/${poFetchedRows.length}`
                : `${filteredManualRows.length}/${manualRows.length}`}{" "}
              item row(s)
            </span>
          </div>

          {/* Line-Item Receipt Table: Material | Qty | Unit | Batch */}
          {grnType === "Purchase Order entry" && !activePo ? (
            <div className="rounded-xl border border-dashed border-[#D8CFC2] p-6 text-center text-xs text-[#6B6359]">
              All Purchase Orders are fully received. Switch to <strong>Manual GR entry</strong> or create a new Direct PO.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E7E0D5]">
              <table className="w-full text-left text-xs" data-testid="grn-items-table">
                <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                  <tr>
                    <th className="px-4 py-3">Material</th>
                    <th className="px-4 py-3 w-36">Qty (Received)</th>
                    <th className="px-4 py-3 w-28">Unit</th>
                    <th className="px-4 py-3 w-44">Batch</th>
                    <th className="px-4 py-3 w-28">Damaged/Rej.</th>
                    <th className="px-4 py-3 text-right">Line Value</th>
                    {grnType === "Manual GR entry" && <th className="px-3 py-3 w-12" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEE6]">
                  {grnType === "Purchase Order entry"
                    ? filteredPoFetchedRows.map((row) => {
                        const qtyVal = poRowQtyOverrides[row.rowId] ?? String(row.qty);
                        const rejVal = poRowRejectedOverrides[row.rowId] ?? "0";
                        return (
                          <tr key={row.rowId} className="bg-white">
                            <td className="px-4 py-3">
                              <input
                                type="text"
                                readOnly
                                value={row.materialName}
                                className="w-full rounded-lg border border-[#EFE9DF] bg-[#FAF8F4] px-2.5 py-1.5 font-semibold text-[#1E1B18] cursor-not-allowed"
                              />
                              <span className="block text-[10px] text-[#786F63] mt-0.5">
                                Ordered: {row.orderedQuantity} {row.unit} · Previously Rec: {row.receivedQuantity} {row.unit}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                data-testid={`po-grn-qty-${row.inventoryItemId}`}
                                value={qtyVal}
                                onChange={(e) =>
                                  setPoRowQtyOverrides((prev) => ({ ...prev, [row.rowId]: e.target.value }))
                                }
                                className="w-full rounded-lg border-2 border-[#F59E0B] bg-white px-2.5 py-1.5 font-mono font-bold text-[#1E1B18]"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="text"
                                readOnly
                                value={row.unit}
                                className="w-full rounded-lg border border-[#EFE9DF] bg-[#FAF8F4] px-2.5 py-1.5 font-mono text-[#574E42] cursor-not-allowed"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="text"
                                readOnly
                                value={row.batchNumber}
                                className="w-full rounded-lg border border-[#EFE9DF] bg-[#FAF8F4] px-2.5 py-1.5 font-mono text-[#574E42] cursor-not-allowed"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                value={rejVal}
                                onChange={(e) =>
                                  setPoRowRejectedOverrides((prev) => ({ ...prev, [row.rowId]: e.target.value }))
                                }
                                className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 font-mono"
                              />
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-[#1E1B18]">
                              {formatPKR(Math.round((Number(qtyVal) || 0) * row.unitPricePkr))}
                            </td>
                          </tr>
                        );
                      })
                    : filteredManualRows.map((row) => (
                        <tr key={row.rowId} className="bg-white">
                          <td className="px-4 py-3">
                            <SearchableSelect
                              value={row.inventoryItemId}
                              onChange={(e) => handleManualRowChange(row.rowId, "inventoryItemId", e.target.value)}
                              className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 font-semibold text-[#1E1B18]"
                            >
                              {inventory.map((i) => (
                                <option key={i.id} value={i.id}>
                                  {i.sku} · {i.name}
                                </option>
                              ))}
                            </SearchableSelect>
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              step="0.5"
                              min="0.5"
                              value={row.qty}
                              onChange={(e) => handleManualRowChange(row.rowId, "qty", e.target.value)}
                              className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 font-mono font-bold"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={row.unit}
                              onChange={(e) => handleManualRowChange(row.rowId, "unit", e.target.value)}
                              className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 font-mono"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={row.batchNumber}
                              onChange={(e) => handleManualRowChange(row.rowId, "batchNumber", e.target.value)}
                              className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 font-mono"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              value={row.rejectedQty}
                              onChange={(e) => handleManualRowChange(row.rowId, "rejectedQty", e.target.value)}
                              className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 font-mono"
                            />
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-[#1E1B18]">
                            {formatPKR(Math.round((Number(row.qty) || 0) * (Number(row.unitPricePkr) || 0)))}
                          </td>
                          <td className="px-3 py-3 text-right">
                            {manualRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setManualRows((prev) => prev.filter((r) => r.rowId !== row.rowId))}
                                className="rounded-lg p-1 text-[#B91C1C] hover:bg-red-50 cursor-pointer"
                                title="Remove row"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFE9DF]">
            <p className="text-xs text-[#6B6359]">
              Receipt Total Value:{" "}
              <strong className="font-mono text-sm text-[#15803D]">{formatPKR(currentTotalValuePkr)}</strong> · Auto-generates unique{" "}
              <strong className="font-mono text-[#1E1B18]">GRN-XXXXXX</strong> Document Number on Save
            </p>
            <button
              type="submit"
              data-testid="save-grn-btn"
              disabled={grnType === "Purchase Order entry" && !activePo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1EBE5D] disabled:opacity-50 cursor-pointer"
            >
              <PackageCheck className="h-4 w-4" />
              Save GRN &amp; Generate Document #
            </button>
          </div>
        </form>

        {/* GRN History Ledger */}
        {(() => {
          const histNorm = grnHistorySearch.trim().toLowerCase();
          const filteredPurchases = !histNorm
            ? purchases
            : purchases.filter((p) =>
                String(p.grnNumber || "").toLowerCase().includes(histNorm) ||
                String(p.poNumber || "").toLowerCase().includes(histNorm) ||
                String(p.grnType || "").toLowerCase().includes(histNorm) ||
                String(p.inventoryItemName || p.materialName || "").toLowerCase().includes(histNorm) ||
                String(p.batchNumber || "").toLowerCase().includes(histNorm) ||
                String(p.supplierName || "").toLowerCase().includes(histNorm) ||
                String(p.paymentStatus || "").toLowerCase().includes(histNorm)
              );
          return (
            <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC] flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-sm font-bold text-[#1E1B18]">
                  Posted Goods Receipt Notes ({filteredPurchases.length} / {purchases.length})
                </h3>
                <div className="relative w-full sm:w-72">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#786F63]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    autoComplete="off"
                    data-testid="grn-history-search-input"
                    value={grnHistorySearch}
                    onChange={(e) => setGrnHistorySearch(e.target.value)}
                    placeholder="Search GRN #, PO #, material, batch..."
                    aria-label="Search posted GRN history"
                    className="w-full rounded-xl border border-[#D8CFC2] bg-white pl-8 pr-7 py-1.5 text-xs text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none"
                  />
                  {grnHistorySearch && (
                    <button
                      type="button"
                      aria-label="Clear GRN history search"
                      onClick={() => setGrnHistorySearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#786F63] hover:text-[#1E1B18] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                    <tr>
                      <th className="px-4 py-3">GRN Doc #</th>
                      <th className="px-4 py-3">Entry Type / Ref</th>
                      <th className="px-4 py-3">Material</th>
                      <th className="px-4 py-3">Batch</th>
                      <th className="px-4 py-3">Supplier</th>
                      <th className="px-4 py-3 text-right">Qty Received</th>
                      <th className="px-4 py-3 text-right">Total Cost</th>
                      <th className="px-4 py-3">Payment Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EEE6]">
                    {filteredPurchases.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-6 text-center text-xs text-[#786F63]">
                          No GRN records match &ldquo;{grnHistorySearch}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      filteredPurchases.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3 font-mono font-bold text-[#1E1B18] whitespace-nowrap">{p.grnNumber}</td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="inline-block whitespace-nowrap rounded-md bg-[#FAF6EC] border border-[#E7E0D5] px-2 py-0.5 text-[10px] font-bold text-[#574E42]">
                              {p.grnType || "Purchase Order entry"}
                            </span>
                            {p.poNumber && p.poNumber !== "MANUAL" && (
                              <span className="block text-[10px] font-mono text-[#786F63] mt-0.5">{p.poNumber}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-semibold">{p.inventoryItemName || p.materialName || "—"}</td>
                          <td className="px-4 py-3 font-mono text-[11px] text-[#574E42] whitespace-nowrap">{p.batchNumber || "—"}</td>
                          <td className="px-4 py-3">{p.supplierName}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-[#15803D] whitespace-nowrap">
                            +{formatStockQuantity(p.quantityReceived, p.unit)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold whitespace-nowrap">{formatPKR(p.totalCostPkr)}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                                p.paymentStatus === "Paid"
                                  ? "bg-[#DCFCE7] text-[#15803D]"
                                  : "bg-[#FEF9C3] text-[#B45309]"
                              }`}
                            >
                              {p.paymentStatus}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  // ==================== SCREEN 24: AUTO-PO ADMIN AUTOMATION RULES ====================
  const config = erp?.autoPoConfig || {
    enabled: true,
    mode: "draft_approval",
    applyMode: "global",
    perMaterialModes: {},
    notifyDashboard: true,
    dispatchWhatsApp: true,
    dispatchEmail: false,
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
      ? calculateReorderPoint(
          meta.avgDailyConsumption ?? 5,
          meta.planningLeadTimeDays ?? inv?.leadDays ?? 2,
          meta.safetyBufferValue ?? 1.25
        )
      : inv?.reorderLevel ?? 0;
    return {
      inventoryItemId: po.inventoryItemId,
      materialName: po.materialName,
      supplierName: po.supplierName,
      currentStock: inv?.currentStock ?? 0,
      rop,
      unit: po.unit,
      suggestedQty: po.orderedQuantity,
      estimatedTotalPkr: po.totalPkr,
      status: po.status
    };
  });

  const normalizedMode =
    config.mode === "full-auto" || config.mode === "full_auto_dispatch"
      ? "full_auto_dispatch"
      : "draft_approval";
  const applyMode = config.applyMode === "per-material" ? "per-material" : "global";
  const perMaterialModes = config.perMaterialModes || {};

  return (
    <div className="space-y-5 animate-tab-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Auto-PO Admin Automation Rules
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Automatically generate Direct Purchase Orders whenever stock drops to or below exact ROP{" "}
            (<span className="font-mono text-xs">Safety Buffer × Lead Time × Avg Daily Usage</span>).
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

      {/* Global vs Per-Material Scope Selector (SRS Page 10) */}
      <div
        data-testid="autopo-scope-toggle"
        className="rounded-2xl bg-white border border-[#E7E0D5] p-4 flex flex-wrap items-center justify-between gap-3"
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#786F63]">Granularity Mode</p>
          <p className="text-xs text-[#574E42] mt-0.5">
            Apply one global rule across all materials or configure Mode A / Mode B individually per SKU.
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-[#EFE9DF] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => onUpdateAutoPoConfig({ ...config, applyMode: "global" })}
            className={`rounded-lg px-3.5 py-2 cursor-pointer transition-colors ${
              applyMode === "global" ? "bg-[#1E1B18] text-[#FDE047]" : "text-[#574E42]"
            }`}
          >
            Global (All Materials)
          </button>
          <button
            type="button"
            data-testid="autopo-per-material-btn"
            onClick={() => onUpdateAutoPoConfig({ ...config, applyMode: "per-material" })}
            className={`rounded-lg px-3.5 py-2 cursor-pointer transition-colors ${
              applyMode === "per-material" ? "bg-[#1E1B18] text-[#FDE047]" : "text-[#574E42]"
            }`}
          >
            Per-Material Override Table
          </button>
        </div>
      </div>

      {/* Mode A vs Mode B Selector */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            id: "full_auto_dispatch",
            title: "Mode A: Full Auto-Dispatch",
            desc: "Immediately issues Direct POs in 'Dispatched' status as soon as raw material crosses its exact Reorder Point (ROP) during POS/KDS deductions."
          },
          {
            id: "draft_approval",
            title: "Mode B: Draft PO with Admin Approval",
            desc: "Automatically creates 'Draft (Pending Approval)' Purchase Orders and pushes an approval alert to the Notification Center before dispatch."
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
                  {active ? (applyMode === "global" ? "Active Global Mode" : "Default Fallback") : "Select"}
                </span>
              </div>
              <p className="text-xs text-[#574E42] mt-2 leading-relaxed">{opt.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Per-Material Override Table (SRS Page 10) */}
      <div
        data-testid="per-material-override-table"
        className={`rounded-2xl bg-white border overflow-hidden transition-opacity ${
          applyMode === "per-material" ? "border-[#F59E0B] shadow-sm" : "border-[#E7E0D5] opacity-85"
        }`}
      >
        <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[#1E1B18]">
              Per-Material Auto-PO Override Matrix ({inventory.length} SKUs)
            </h3>
            <p className="text-[11px] text-[#6B6359]">
              {applyMode === "per-material"
                ? "Active: Each material follows its individual Mode A or Mode B rule below."
                : "Switch Granularity Mode to 'Per-Material Override Table' above to enforce individual SKU overrides."}
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF8F4] border-b border-[#E7E0D5] text-[#574E42] font-bold">
              <tr>
                <th className="px-4 py-2.5">Material</th>
                <th className="px-4 py-2.5">Stock / Exact ROP</th>
                <th className="px-4 py-2.5">Preferred Supplier</th>
                <th className="px-4 py-2.5 text-right">Material Automation Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EEE6]">
              {inventory.map((item) => {
                const meta = erp?.planningMeta?.[item.id];
                const computedRop = meta
                  ? calculateReorderPoint(
                      meta.avgDailyConsumption ?? 5,
                      meta.planningLeadTimeDays ?? item.leadDays ?? 2,
                      meta.safetyBufferValue ?? 1.25
                    )
                  : item.reorderLevel;
                const exactRop =
                  meta?.reorderPointOverride !== undefined &&
                  meta?.reorderPointOverride !== null &&
                  Number(meta.reorderPointOverride) > 0
                    ? Number(meta.reorderPointOverride)
                    : computedRop;
                const metaProcNorm = String(meta?.procurementType || "").toLowerCase();
                const itemProcNorm = String(item.procurementType || "").toLowerCase();
                const currentItemMode =
                  metaProcNorm === "automatic purchasing" ||
                  metaProcNorm === "automatic purchase order to supplier" ||
                  perMaterialModes[item.id] === "full_auto_dispatch" ||
                  perMaterialModes[item.id] === "full-auto" ||
                  (!meta?.procurementType &&
                    !perMaterialModes[item.id] &&
                    (itemProcNorm === "automatic purchasing" ||
                      itemProcNorm === "automatic purchase order to supplier"))
                    ? "full_auto_dispatch"
                    : "draft_approval";
                const linkedSupplier = meta?.autoPoSupplierName || item.supplierName || "Unassigned Supplier";
                const displaySupplier =
                  currentItemMode === "full_auto_dispatch"
                    ? `${linkedSupplier} (Auto WhatsApp/Email)`
                    : `${linkedSupplier} (Draft Only)`;
                return (
                  <tr key={item.id}>
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-[#1E1B18]">{item.name}</span>
                      <span className="block font-mono text-[10px] text-[#786F63]">{item.sku}</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">
                      <span className={item.currentStock <= exactRop ? "font-bold text-[#B91C1C]" : "text-[#1E1B18]"}>
                        {item.currentStock} {item.unit}
                      </span>{" "}
                      / <span className="text-[#574E42]">ROP {exactRop}</span>
                    </td>
                    <td className="px-4 py-2.5 text-[#574E42]">{displaySupplier}</td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex rounded-lg border border-[#E7E0D5] bg-[#FAF8F4] p-0.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateAutoPoConfig({
                              ...config,
                              applyMode: "per-material",
                              perMaterialModes: { ...perMaterialModes, [item.id]: "full_auto_dispatch" }
                            })
                          }
                          className={`rounded-md px-2.5 py-1 cursor-pointer transition-colors ${
                            currentItemMode === "full_auto_dispatch"
                              ? "bg-[#1E1B18] text-[#FDE047]"
                              : "text-[#574E42] hover:text-[#1E1B18]"
                          }`}
                        >
                          Automatic PO
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateAutoPoConfig({
                              ...config,
                              applyMode: "per-material",
                              perMaterialModes: { ...perMaterialModes, [item.id]: "draft_approval" }
                            })
                          }
                          className={`rounded-md px-2.5 py-1 cursor-pointer transition-colors ${
                            currentItemMode === "draft_approval"
                              ? "bg-[#1E1B18] text-[#FDE047]"
                              : "text-[#574E42] hover:text-[#1E1B18]"
                          }`}
                        >
                          Draft PO
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Automation Settings & Notification Channels */}
      <div className="rounded-2xl bg-white border border-[#E7E0D5] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <label className="inline-flex items-center gap-2 font-bold text-[#1E1B18] cursor-pointer">
            <input
              type="checkbox"
              checked={config.enabled !== false}
              onChange={(e) => onUpdateAutoPoConfig({ ...config, enabled: e.target.checked })}
              className="h-4 w-4 accent-[#1E1B18]"
            />
            Auto-Trigger on KDS / POS Stock Deduction
          </label>
          <label className="inline-flex items-center gap-2 font-semibold text-[#574E42] cursor-pointer">
            <input
              type="checkbox"
              checked={config.notifyDashboard !== false}
              onChange={(e) => onUpdateAutoPoConfig({ ...config, notifyDashboard: e.target.checked })}
              className="h-4 w-4 accent-[#1E1B18]"
            />
            Dashboard Alert Center
          </label>
          <label className="inline-flex items-center gap-2 font-semibold text-[#574E42] cursor-pointer">
            <input
              type="checkbox"
              checked={config.dispatchWhatsApp !== false && config.notifyWhatsapp !== false}
              onChange={(e) =>
                onUpdateAutoPoConfig({ ...config, dispatchWhatsApp: e.target.checked, notifyWhatsapp: e.target.checked })
              }
              className="h-4 w-4 accent-[#25D366]"
            />
            WhatsApp PDF Dispatch ({integrationStatus?.whatsappCloud?.connected ? "API Connected" : "Click-to-Chat Mode"})
          </label>
          <label className="inline-flex items-center gap-2 font-semibold text-[#574E42] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(config.dispatchEmail || config.notifyEmail)}
              onChange={(e) =>
                onUpdateAutoPoConfig({ ...config, dispatchEmail: e.target.checked, notifyEmail: e.target.checked })
              }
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
                  <p className="font-bold text-[#1E1B18]">
                    {t.materialName}{" "}
                    <span className="ml-1.5 rounded bg-[#FAF6EC] border border-[#E7E0D5] px-1.5 py-0.5 text-[10px] font-semibold text-[#574E42]">
                      Will create: {t.status}
                    </span>
                  </p>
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
                  {entry.summary || `${entry.materialName} (${entry.quantity}) — ${entry.trigger || entry.status}`}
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
