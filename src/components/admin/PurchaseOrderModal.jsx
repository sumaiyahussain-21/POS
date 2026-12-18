import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Plus, X } from "lucide-react";
import { calculatePoTotalAmount } from "../../utils/erpLogic";
import { formatPKR } from "../../utils/storeLogic";
import { SearchableSelect } from "../ui/SearchableSelect";

const UOM_OPTIONS = ["kg", "litre", "L", "pcs", "pieces", "slices", "cans", "boxes", "cartons", "g", "ml"];

function buildInitialRows(prefillItems = [], inventory = [], defaultDeliveryDate) {
  if (Array.isArray(prefillItems) && prefillItems.length > 0) {
    return prefillItems.map((item, idx) => {
      const inv = inventory.find((i) => i.id === item.inventoryItemId) || inventory[0];
      const qty = Math.max(1, Number(item.suggestedOrderQty ?? item.quantity ?? inv?.reorderQuantity ?? 10) || 1);
      const rate = Number(item.unitPricePkr ?? inv?.unitCostEstimatePkr ?? 450) || 450;
      return {
        rowId: `po-modal-row-${Date.now()}-${idx}`,
        inventoryItemId: inv?.id || item.inventoryItemId || "",
        materialName: inv?.name || item.materialName || "",
        quantity: String(qty),
        deliveryDate: item.requirementDate || defaultDeliveryDate,
        unit: item.unit || inv?.unit || "kg",
        unitPricePkr: rate,
        netPricePkr: String(Math.round(qty * rate))
      };
    });
  }
  const first = inventory[0];
  const qty = first?.reorderQuantity || 20;
  const rate = first?.unitCostEstimatePkr || 880;
  return [
    {
      rowId: `po-modal-row-${Date.now()}-0`,
      inventoryItemId: first?.id || "",
      materialName: first?.name || "",
      quantity: String(qty),
      deliveryDate: defaultDeliveryDate,
      unit: first?.unit || "kg",
      unitPricePkr: rate,
      netPricePkr: String(Math.round(qty * rate))
    }
  ];
}

function PurchaseOrderModal({
  isOpen,
  onClose,
  inventory = [],
  suppliers = [],
  erp = {},
  prefillItems = [],
  onCreateDirectPo,
  onCreated
}) {
  const defaultDeliveryDate = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);

  const [poSupplierId, setPoSupplierId] = useState("");
  const [poDraftRows, setPoDraftRows] = useState([]);

  useEffect(() => {
    if (!isOpen) return;
    const firstPrefillSupId =
      prefillItems.find((i) => i.supplierId && suppliers.some((s) => s.id === i.supplierId))?.supplierId ||
      suppliers[0]?.id ||
      "";
    setPoSupplierId(firstPrefillSupId);
    setPoDraftRows(buildInitialRows(prefillItems, inventory, defaultDeliveryDate));
  }, [isOpen, prefillItems, inventory, suppliers, defaultDeliveryDate]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (ev) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  const supById = new Map(suppliers.map((s) => [s.id, s]));
  const displayedTotalAmount = calculatePoTotalAmount(poDraftRows);

  const handleAddPoRow = () => {
    const nextInv = inventory[poDraftRows.length % Math.max(1, inventory.length)] || inventory[0];
    const qty = nextInv?.reorderQuantity || 10;
    const rate = erp?.planningMeta?.[nextInv?.id]?.avgUnitCostPkr ?? nextInv?.unitCostEstimatePkr ?? 450;
    setPoDraftRows((prev) => [
      ...prev,
      {
        rowId: `po-modal-row-${Date.now()}-${prev.length}`,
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

    if (!sup || validLines.length === 0 || !onCreateDirectPo) return;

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

    if (onCreated) onCreated(createdPoId);
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mrp-po-modal-title"
      data-testid="mrp-purchase-order-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1E1B18]/45 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl bg-[#F7F4EF] border border-[#E7E0D5] shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E7E0D5] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="mrp-po-modal-title" className="font-display text-lg font-bold text-[#1E1B18]">
              Purchase Order (PO)
            </h2>
            <p className="text-xs text-[#6B6359]">
              Exact Purchase Order fields pre-filled from MRP short items.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Purchase Order popup"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6359] hover:text-[#1E1B18] hover:bg-[#F3EEE6] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Exact Same Form Structure as Purchase Order Page */}
        <form onSubmit={handleSaveNewPo} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5">
            <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden shadow-xs">
              {/* Compact Top Context Strip: Supplier + Add Row */}
              <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="font-bold text-[#574E42]" htmlFor="modal-po-supplier-select">
                    Supplier:
                  </label>
                  <SearchableSelect
                    id="modal-po-supplier-select"
                    data-testid="modal-po-supplier-select"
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
                  data-testid="modal-po-add-row-btn"
                  onClick={handleAddPoRow}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#1E1B18] px-3 py-1.5 text-xs font-bold text-[#FDE047] hover:bg-[#322D27] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Row
                </button>
              </div>

              {/* Exact 5-Column Main Table: Material | Quantity | Delivery Date | Unit of Measurement (UoM) | Net Price (PKR) */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs" data-testid="modal-po-main-table">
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
                    {poDraftRows.map((row, idx) => (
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
                            {[...new Set([row.unit, ...UOM_OPTIONS])].map((u) => (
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
                    ))}
                  </tbody>
                  <tfoot className="bg-[#FAF6EC] border-t-2 border-[#E7E0D5]">
                    <tr>
                      <td colSpan={4} className="px-5 py-4 text-right font-display text-sm font-extrabold text-[#1E1B18]">
                        Total Amount
                      </td>
                      <td
                        className="px-5 py-4 text-right font-mono text-base font-extrabold text-[#B45309] whitespace-nowrap"
                        data-testid="modal-po-total-amount"
                      >
                        {formatPKR(displayedTotalAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="px-6 py-3.5 bg-white border-t border-[#E7E0D5] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <p className="text-xs text-[#6B6359]">
              {poDraftRows.length} material line(s) · No tax or discount applied at PO stage.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#D8CFC2] bg-white px-4 py-2 text-xs font-bold text-[#4B4338] hover:bg-[#FAF6EC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="modal-save-po-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer shadow-xs"
              >
                <CheckCircle2 className="h-4 w-4" />
                Save Purchase Order
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export { PurchaseOrderModal };
