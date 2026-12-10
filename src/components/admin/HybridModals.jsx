import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  Mic,
  MicOff,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  X
} from "lucide-react";
import {
  buildSupplierRestockWhatsAppUrl,
  buildTelHref,
  formatPKR,
  formatStockQuantity,
  isLowStock
} from "../../utils/storeLogic";
import { useVoiceRecognition } from "../../utils/voiceSpeech";
function EmbeddedVoiceBar({
  placeholder,
  samplePhrase,
  initialBanner,
  onApplyPhrase
}) {
  const [phrase, setPhrase] = useState("");
  const { isListening, unsupportedMessage, startListening } = useVoiceRecognition((spoken) => {
    setPhrase(spoken);
    onApplyPhrase(spoken);
  });
  return <div className="rounded-xl bg-[#FEF9C3]/75 border border-[#F59E0B]/35 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#92400E]">
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>AI Voice Auto-Fill</span>
        </span>
        <button
    type="button"
    onClick={() => onApplyPhrase(samplePhrase)}
    className="text-[11px] font-semibold text-[#1E1B18] underline decoration-[#F59E0B] underline-offset-2 hover:text-[#B45309] cursor-pointer"
  >
          Try: &ldquo;{samplePhrase}&rdquo;
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <input
    type="text"
    value={phrase}
    onChange={(e) => setPhrase(e.target.value)}
    onKeyDown={(e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (phrase.trim()) {
          onApplyPhrase(phrase.trim());
          setPhrase("");
        }
      }
    }}
    placeholder={placeholder}
    className="flex-1 rounded-lg border border-[#E7D8A8] bg-white px-3 py-1.5 text-xs text-[#1E1B18] placeholder:text-[#8C8275] focus:border-[#F59E0B] focus:outline-none"
  />
        <button
    type="button"
    onClick={startListening}
    aria-label="Speak to auto-fill modal"
    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg cursor-pointer ${isListening ? "bg-red-600 text-white animate-low-stock-pulse" : "bg-[#1E1B18] text-[#FDE047] hover:bg-[#332E29]"}`}
  >
          {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        </button>
        <button
    type="button"
    onClick={() => {
      if (phrase.trim()) {
        onApplyPhrase(phrase.trim());
        setPhrase("");
      }
    }}
    className="rounded-lg bg-[#F59E0B] px-2.5 py-1.5 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer whitespace-nowrap"
  >
          Fill
        </button>
      </div>

      {initialBanner && <p className="text-[11px] font-medium text-[#15803D]">{initialBanner}</p>}
      {unsupportedMessage && <p className="text-[11px] text-[#92400E]">{unsupportedMessage}</p>}
    </div>;
}
function HybridModals({
  activeModal,
  prefill,
  menu,
  inventory,
  suppliers,
  onClose,
  onCreatePosOrder,
  onRecordPurchase,
  onLogWastage,
  onAddMenuItem,
  onAddInventoryItem,
  onAddSupplier,
  onSwitchModal,
  onVoicePhraseInsideModal
}) {
  useEffect(() => {
    if (!activeModal) return;
    const onEsc = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [activeModal, onClose]);
  if (!activeModal) return null;
  return <div
    className="fixed inset-0 z-50 flex items-center justify-center p-4"
    role="dialog"
    aria-modal="true"
    aria-label="Kitchen Operation Modal"
  >
      <div
    className="fixed inset-0 bg-[#1E1B18]/45 backdrop-blur-[2px]"
    onClick={onClose}
  />

      <div className="animate-modal-in relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#F7F4EF] border border-[#E7E0D5] shadow-2xl">
        {activeModal === "pos-order" && <PosOrderModalContent
    menu={menu}
    prefill={prefill}
    onClose={onClose}
    onSubmit={onCreatePosOrder}
    onVoicePhrase={onVoicePhraseInsideModal}
  />}

        {activeModal === "receive-stock" && <ReceiveStockModalContent
    inventory={inventory}
    prefill={prefill}
    onClose={onClose}
    onSubmit={onRecordPurchase}
    onVoicePhrase={onVoicePhraseInsideModal}
  />}

        {activeModal === "restock-supplier" && <RestockSupplierModalContent
    inventory={inventory}
    suppliers={suppliers}
    prefill={prefill}
    onClose={onClose}
    onLogGrn={(itemId) => onSwitchModal("receive-stock", {
      modal: "receive-stock",
      rawTranscript: "",
      inventoryItemId: itemId,
      summary: ""
    })}
    onVoicePhrase={onVoicePhraseInsideModal}
  />}

        {activeModal === "add-item" && <AddItemModalContent
    inventory={inventory}
    suppliers={suppliers}
    prefill={prefill}
    onClose={onClose}
    onAddMenu={onAddMenuItem}
    onAddInventory={onAddInventoryItem}
    onVoicePhrase={onVoicePhraseInsideModal}
  />}

        {activeModal === "add-supplier" && <AddSupplierModalContent
    prefill={prefill}
    onClose={onClose}
    onSubmit={onAddSupplier}
    onVoicePhrase={onVoicePhraseInsideModal}
  />}

        {activeModal === "log-wastage" && <LogWastageModalContent
    inventory={inventory}
    prefill={prefill}
    onClose={onClose}
    onSubmit={onLogWastage}
    onVoicePhrase={onVoicePhraseInsideModal}
  />}
      </div>
    </div>;
}
function PosOrderModalContent({
  menu,
  prefill,
  onClose,
  onSubmit,
  onVoicePhrase
}) {
  const initialMenu = menu.find((m) => m.id === prefill?.menuItemId) ?? menu[0];
  const [source, setSource] = useState("POS (Dine-in)");
  const [customerName, setCustomerName] = useState("Counter Walk-in Guest");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [selectedMenuId, setSelectedMenuId] = useState(initialMenu?.id ?? "");
  const [qty, setQty] = useState(prefill?.quantity ?? 1);
  const [items, setItems] = useState(
    () => initialMenu ? [
      {
        menuItemId: initialMenu.id,
        name: initialMenu.name,
        pricePkr: initialMenu.pricePkr,
        quantity: prefill?.quantity ?? 1,
        artwork: initialMenu.artwork
      }
    ] : []
  );
  useEffect(() => {
    if (!prefill?.menuItemId) return;
    const found = menu.find((m) => m.id === prefill.menuItemId);
    if (!found) return;
    setSelectedMenuId(found.id);
    const nextQty = prefill.quantity ?? 1;
    setQty(nextQty);
    setItems([
      {
        menuItemId: found.id,
        name: found.name,
        pricePkr: found.pricePkr,
        quantity: nextQty,
        artwork: found.artwork
      }
    ]);
  }, [prefill, menu]);
  const addLineItem = () => {
    const found = menu.find((m) => m.id === selectedMenuId);
    if (!found || qty < 1) return;
    setItems((prev) => {
      const exists = prev.find((i) => i.menuItemId === found.id);
      if (exists) {
        return prev.map(
          (i) => i.menuItemId === found.id ? { ...i, quantity: i.quantity + qty } : i
        );
      }
      return [
        ...prev,
        {
          menuItemId: found.id,
          name: found.name,
          pricePkr: found.pricePkr,
          quantity: qty,
          artwork: found.artwork
        }
      ];
    });
  };
  const total = items.reduce((s, i) => s + i.pricePkr * i.quantity, 0);
  const handleSubmit = (e) => {
    e.preventDefault();
    if (items.length === 0) return;
    onSubmit({ customerName, phoneNumber, source, items });
    onClose();
  };
  return <div>
      <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#E7E0D5]">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1E1B18]">Quick POS Order</h2>
          <p className="text-xs text-[#6B6359]">Log Dine-in, Walk-in, or Phone orders in 2 clicks</p>
        </div>
        <button
    type="button"
    onClick={onClose}
    aria-label="Close modal"
    className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-[#EFE9DF] cursor-pointer"
  >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <EmbeddedVoiceBar
    placeholder="Say e.g. 'Add 2 Zinger burgers POS order'"
    samplePhrase="Add 2 Zinger burgers POS order"
    initialBanner={prefill?.summary}
    onApplyPhrase={onVoicePhrase}
  />

        <div className="grid grid-cols-3 gap-2">
          {["POS (Dine-in)", "POS (Walk-in)", "POS (Phone)"].map((s) => <button
    key={s}
    type="button"
    onClick={() => setSource(s)}
    className={`rounded-xl py-2 px-2 text-xs font-bold border transition-colors cursor-pointer ${source === s ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]" : "bg-white text-[#574E42] border-[#E7E0D5]"}`}
  >
              {s.replace("POS ", "")}
            </button>)}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="pos-guest" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Guest / Table Label
            </label>
            <input
    id="pos-guest"
    type="text"
    value={customerName}
    onChange={(e) => setCustomerName(e.target.value)}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm text-[#1E1B18]"
  />
          </div>
          <div>
            <label htmlFor="pos-phone" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Phone (Optional)
            </label>
            <input
    id="pos-phone"
    type="tel"
    value={phoneNumber}
    onChange={(e) => setPhoneNumber(e.target.value)}
    placeholder="+92 300 ..."
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono text-[#1E1B18]"
  />
          </div>
        </div>

        {
    /* Add item row */
  }
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label htmlFor="pos-item" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Menu Item
            </label>
            <select
    id="pos-item"
    value={selectedMenuId}
    onChange={(e) => setSelectedMenuId(e.target.value)}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm text-[#1E1B18]"
  >
              {menu.map((m) => <option key={m.id} value={m.id}>
                  {m.name} ({formatPKR(m.pricePkr)})
                </option>)}
            </select>
          </div>
          <div className="w-20">
            <label htmlFor="pos-qty" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Qty
            </label>
            <input
    id="pos-qty"
    type="number"
    min="1"
    value={qty}
    onChange={(e) => setQty(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono text-[#1E1B18]"
  />
          </div>
          <button
    type="button"
    onClick={addLineItem}
    className="rounded-xl bg-[#EFE9DF] border border-[#D8CFC2] px-3 py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer h-[38px]"
  >
            + Add
          </button>
        </div>

        {
    /* Selected items list */
  }
        <div className="rounded-xl bg-white border border-[#E7E0D5] divide-y divide-[#F3EEE6]">
          {items.map((item) => <div key={item.menuItemId} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
              <span>
                <strong className="font-mono text-[#B45309] mr-1.5">{item.quantity}×</strong>
                {item.name}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold">
                  {formatPKR(item.pricePkr * item.quantity)}
                </span>
                <button
    type="button"
    onClick={() => setItems((prev) => prev.filter((i) => i.menuItemId !== item.menuItemId))}
    aria-label={`Remove ${item.name}`}
    className="text-[#8C8275] hover:text-red-600 cursor-pointer"
  >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>)}
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#FAF8F4] font-bold text-sm">
            <span>POS Bill Total</span>
            <span className="font-mono text-[#1E1B18]">{formatPKR(total)}</span>
          </div>
        </div>

        <button
    type="submit"
    disabled={items.length === 0}
    className="w-full rounded-xl bg-[#F59E0B] py-3 text-sm font-bold text-[#1E1B18] hover:bg-[#FDE047] disabled:opacity-50 cursor-pointer"
  >
          Send POS Order to Kitchen
        </button>
      </form>
    </div>;
}
function ReceiveStockModalContent({
  inventory,
  prefill,
  onClose,
  onSubmit,
  onVoicePhrase
}) {
  const defaultItem = inventory.find((i) => i.id === prefill?.inventoryItemId) ?? inventory.find((i) => isLowStock(i)) ?? inventory[0];
  const [itemId, setItemId] = useState(defaultItem?.id ?? "");
  const [qty, setQty] = useState(
    String(prefill?.quantity ?? defaultItem?.reorderQuantity ?? 20)
  );
  const [cost, setCost] = useState(
    String(
      Math.round(
        (prefill?.quantity ?? defaultItem?.reorderQuantity ?? 20) * (defaultItem?.unitCostEstimatePkr ?? 500)
      )
    )
  );
  const [supplierName, setSupplierName] = useState(defaultItem?.supplierName ?? "");
  const [paymentStatus, setPaymentStatus] = useState("Paid");
  useEffect(() => {
    if (!prefill?.inventoryItemId) return;
    const item = inventory.find((i) => i.id === prefill.inventoryItemId);
    if (!item) return;
    const nextQty = prefill.quantity ?? item.reorderQuantity;
    setItemId(item.id);
    setQty(String(nextQty));
    setCost(String(Math.round(nextQty * item.unitCostEstimatePkr)));
    setSupplierName(item.supplierName);
  }, [prefill, inventory]);
  const selected = inventory.find((i) => i.id === itemId);
  const parsedQty = Number.parseFloat(qty) || 0;
  const handleMaterialChange = (nextId) => {
    setItemId(nextId);
    const next = inventory.find((i) => i.id === nextId);
    if (next) {
      setQty(String(next.reorderQuantity));
      setCost(String(Math.round(next.reorderQuantity * next.unitCostEstimatePkr)));
      setSupplierName(next.supplierName);
    }
  };
  const handleSubmit = (e) => {
    e.preventDefault();
    const parsedCost = Number.parseFloat(cost) || 0;
    if (!itemId || parsedQty <= 0 || parsedCost <= 0 || !supplierName.trim()) return;
    onSubmit({
      inventoryItemId: itemId,
      quantityReceived: parsedQty,
      totalCostPkr: parsedCost,
      supplierName,
      paymentStatus
    });
    onClose();
  };
  return <div>
      <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#E7E0D5]">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1E1B18]">Receive Stock (GRN)</h2>
          <p className="text-xs text-[#6B6359]">Auto-generates GRN number &amp; increments Kitchen Inventory</p>
        </div>
        <button
    type="button"
    onClick={onClose}
    aria-label="Close modal"
    className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-[#EFE9DF] cursor-pointer"
  >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <EmbeddedVoiceBar
    placeholder="Say e.g. 'Receive 20 kg chicken'"
    samplePhrase="Receive 20 kg chicken"
    initialBanner={prefill?.summary}
    onApplyPhrase={onVoicePhrase}
  />

        <div>
          <label htmlFor="grn-material" className="block text-xs font-semibold text-[#3B3630] mb-1">
            Raw Material SKU
          </label>
          <select
    id="grn-material"
    value={itemId}
    onChange={(e) => handleMaterialChange(e.target.value)}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2.5 text-sm text-[#1E1B18]"
  >
            {inventory.map((item) => <option key={item.id} value={item.id}>
                {item.sku} · {item.name} ({formatStockQuantity(item.currentStock, item.unit)}
                {isLowStock(item) ? " \u2014 LOW" : ""})
              </option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="grn-qty" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Qty Received ({selected?.unit ?? "units"})
            </label>
            <input
    id="grn-qty"
    type="number"
    step="any"
    min="0.1"
    value={qty}
    onChange={(e) => {
      setQty(e.target.value);
      if (selected) {
        const n = Number.parseFloat(e.target.value);
        if (Number.isFinite(n) && n > 0) {
          setCost(String(Math.round(n * selected.unitCostEstimatePkr)));
        }
      }
    }}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono text-[#1E1B18]"
  />
          </div>
          <div>
            <label htmlFor="grn-cost" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Bill Amount (PKR)
            </label>
            <input
    id="grn-cost"
    type="number"
    min="1"
    value={cost}
    onChange={(e) => setCost(e.target.value)}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono text-[#1E1B18]"
  />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="grn-supplier" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Supplier Name
            </label>
            <input
    id="grn-supplier"
    type="text"
    value={supplierName}
    onChange={(e) => setSupplierName(e.target.value)}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm text-[#1E1B18]"
  />
          </div>
          <div>
            <span className="block text-xs font-semibold text-[#3B3630] mb-1">Payment Status</span>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#EFE9DF] p-1">
              {["Paid", "Credit"].map((status) => <button
    key={status}
    type="button"
    onClick={() => setPaymentStatus(status)}
    className={`rounded-lg py-1.5 text-xs font-bold cursor-pointer ${paymentStatus === status ? "bg-white text-[#1E1B18] shadow-xs" : "text-[#6B6359]"}`}
  >
                  {status}
                </button>)}
            </div>
          </div>
        </div>

        {selected && parsedQty > 0 && <div className="rounded-xl bg-[#ECFDF5] border border-[#25D366]/35 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-[#166534] font-medium">New Stock Level:</span>
            <span className="font-mono font-bold text-[#15803D]">
              {formatStockQuantity(selected.currentStock, selected.unit)} →{" "}
              {formatStockQuantity(selected.currentStock + parsedQty, selected.unit)}
            </span>
          </div>}

        <button
    type="submit"
    className="w-full rounded-xl bg-[#F59E0B] py-3 text-sm font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
  >
          Confirm GRN &amp; Update Kitchen Stock
        </button>
      </form>
    </div>;
}
function RestockSupplierModalContent({
  inventory,
  suppliers,
  prefill,
  onClose,
  onLogGrn,
  onVoicePhrase
}) {
  const lowItems = inventory.filter((i) => isLowStock(i));
  const displayItems = lowItems.length > 0 ? lowItems : inventory.slice(0, 3);
  const supplierById = new Map(suppliers.map((s) => [s.id, s]));
  return <div>
      <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#E7E0D5]">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1E1B18]">
            AI Auto-Restock &amp; Call Supplier
          </h2>
          <p className="text-xs text-[#6B6359]">
            1-click phone call or pre-filled WhatsApp vendor dispatch for critical stock
          </p>
        </div>
        <button
    type="button"
    onClick={onClose}
    aria-label="Close modal"
    className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-[#EFE9DF] cursor-pointer"
  >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-6 space-y-4">
        <EmbeddedVoiceBar
    placeholder="Say e.g. 'Receive 20 kg chicken' or 'Check low stock'"
    samplePhrase="Receive 20 kg chicken"
    initialBanner={prefill?.summary}
    onApplyPhrase={onVoicePhrase}
  />

        {lowItems.length === 0 ? <div className="rounded-xl bg-[#ECFDF5] border border-[#25D366]/35 p-4 flex items-center gap-3 text-xs text-[#166534]">
            <CheckCircle2 className="h-5 w-5 text-[#15803D] shrink-0" />
            <span>All raw materials are healthy. Showing top suppliers for proactive replenishment.</span>
          </div> : <p className="text-xs font-bold text-red-700 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" />
            <span>{lowItems.length} raw materials require urgent vendor restock</span>
          </p>}

        <div className="space-y-3">
          {displayItems.map((item) => {
    const supplier = supplierById.get(item.supplierId);
    const callHref = supplier ? buildTelHref(supplier.phoneNumber) : "tel:+923004112233";
    const waHref = supplier ? buildSupplierRestockWhatsAppUrl(item, supplier) : "#";
    return <div
      key={item.id}
      className="rounded-xl bg-white border border-[#E7E0D5] p-4 space-y-3"
    >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[#1E1B18]">
                      {item.name}{" "}
                      <span className="font-mono text-xs text-[#8C8275]">({item.sku})</span>
                    </p>
                    <p className="text-xs text-[#6B6359] mt-0.5">
                      {item.supplierName} · Suggested reorder: {item.reorderQuantity} {item.unit}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-red-700 whitespace-nowrap">
                    {formatStockQuantity(item.currentStock, item.unit)} left
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
      href={callHref}
      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
    >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call Supplier</span>
                  </a>
                  <a
      href={waHref}
      target="_blank"
      rel="noopener noreferrer"
      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-bold text-white hover:bg-[#1EBE5D] whitespace-nowrap"
    >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp Order</span>
                  </a>
                  <button
      type="button"
      onClick={() => onLogGrn(item.id)}
      className="rounded-xl border border-[#D8CFC2] bg-[#F7F4EF] px-3 py-2 text-xs font-bold text-[#1E1B18] hover:border-[#1E1B18] cursor-pointer whitespace-nowrap"
    >
                    Log GRN
                  </button>
                </div>
              </div>;
  })}
        </div>
      </div>
    </div>;
}
function AddItemModalContent({
  inventory,
  suppliers,
  prefill,
  onClose,
  onAddMenu,
  onAddInventory,
  onVoicePhrase
}) {
  const [tab, setTab] = useState(prefill?.defaultTab === "stock" ? "stock" : "menu");
  const [dishName, setDishName] = useState(prefill?.itemName ?? "");
  const [dishCategory, setDishCategory] = useState("Signature Burgers");
  const [dishPrice, setDishPrice] = useState("790");
  const [dishDesc, setDishDesc] = useState("Freshly grilled BiteFlow special prepared to order.");
  const [recipeInvId, setRecipeInvId] = useState(inventory[0]?.id ?? "");
  const [recipeQty, setRecipeQty] = useState("0.15");

  // Material Creation (SRS Page 12 exact fields)
  const [sku, setSku] = useState(`RM-${String(inventory.length + 1).padStart(3, "0")}`);
  const [stockName, setStockName] = useState(prefill?.itemName ?? "");
  const [stockQty, setStockQty] = useState("25");
  const [stockUnit, setStockUnit] = useState("kg");
  const [reorderLevel, setReorderLevel] = useState("10");
  const [leadDays, setLeadDays] = useState("2");
  const [unitCostEstimate, setUnitCostEstimate] = useState("450");
  const [procurementType, setProcurementType] = useState("Draft PO");
  const [supplierSearch, setSupplierSearch] = useState("");
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");

  const filteredSuppliers = suppliers.filter((s) => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      (s.category || "").toLowerCase().includes(q) ||
      (s.contactPerson || "").toLowerCase().includes(q)
    );
  });
  const selectedSupplier = suppliers.find((s) => s.id === supplierId) || filteredSuppliers[0] || null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (tab === "menu") {
      if (!dishName.trim()) return;
      onAddMenu({
        name: dishName,
        category: dishCategory,
        pricePkr: Number.parseFloat(dishPrice) || 650,
        description: dishDesc,
        artwork: dishCategory === "Beverages" ? "craft-cola" : dishCategory === "Fries & Sides" ? "masala-fries" : "crispy-zinger",
        recipe: recipeInvId ? [{ inventoryItemId: recipeInvId, quantity: Number.parseFloat(recipeQty) || 1 }] : []
      });
    } else {
      if (!stockName.trim()) return;
      const isAutoPo = procurementType === "Automatic Purchase order to Supplier";
      onAddInventory({
        sku,
        name: stockName,
        currentStock: Number.parseFloat(stockQty) || 0,
        unit: stockUnit,
        reorderLevel: Number.parseFloat(reorderLevel) || 5,
        reorderQuantity: Math.max(10, (Number.parseFloat(reorderLevel) || 5) * 2),
        leadDays: Math.max(1, Number.parseInt(leadDays, 10) || 2),
        procurementType,
        supplierId: isAutoPo ? (selectedSupplier?.id || supplierId) : "",
        unitCostEstimatePkr: Math.max(1, Number.parseFloat(unitCostEstimate) || 450)
      });
    }
    onClose();
  };
  return <div>
      <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#E7E0D5]">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1E1B18]">
            {tab === "stock" ? "Material Creation (Raw Stock Master)" : "Add Menu Dish or Raw Stock"}
          </h2>
          <p className="text-xs text-[#6B6359]">
            {tab === "stock"
              ? "Define Material Number, Description, Unit, Re-order point, Lead Days, and Procurement Type"
              : "Instantly syncs new dishes to Website or new SKUs to Inventory"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-[#EFE9DF] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <EmbeddedVoiceBar
          placeholder="Say e.g. 'Add Peri Peri Zinger' or 'Receive 20 kg chicken'"
          samplePhrase="Add Peri Peri Zinger"
          initialBanner={prefill?.summary}
          onApplyPhrase={onVoicePhrase}
        />

        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#EFE9DF] p-1">
          <button
            type="button"
            onClick={() => setTab("menu")}
            className={`rounded-lg py-2 text-xs font-bold cursor-pointer ${tab === "menu" ? "bg-white text-[#1E1B18] shadow-xs" : "text-[#6B6359]"}`}
          >
            Website Menu Item
          </button>
          <button
            type="button"
            data-testid="tab-material-creation"
            onClick={() => setTab("stock")}
            className={`rounded-lg py-2 text-xs font-bold cursor-pointer ${tab === "stock" ? "bg-white text-[#1E1B18] shadow-xs" : "text-[#6B6359]"}`}
          >
            Material Creation (SKU)
          </button>
        </div>

        {tab === "menu" ? <div className="space-y-3">
            <div>
              <label htmlFor="new-dish-name" className="block text-xs font-semibold text-[#3B3630] mb-1">
                Menu Item Name
              </label>
              <input
                id="new-dish-name"
                required
                type="text"
                value={dishName}
                onChange={(e) => setDishName(e.target.value)}
                placeholder="e.g. Peri Peri Zinger Burger"
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-dish-cat" className="block text-xs font-semibold text-[#3B3630] mb-1">
                  Category
                </label>
                <select
                  id="new-dish-cat"
                  value={dishCategory}
                  onChange={(e) => setDishCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
                >
                  <option value="Everyday Value">Everyday Value</option>
                  <option value="Signature Burgers">Signature Burgers</option>
                  <option value="Crispy Box Deals">Crispy Box Deals</option>
                  <option value="Fries & Sides">Fries &amp; Sides</option>
                  <option value="Beverages">Beverages</option>
                </select>
              </div>
              <div>
                <label htmlFor="new-dish-price" className="block text-xs font-semibold text-[#3B3630] mb-1">
                  Price (PKR)
                </label>
                <input
                  id="new-dish-price"
                  type="number"
                  min="50"
                  value={dishPrice}
                  onChange={(e) => setDishPrice(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="new-dish-desc" className="block text-xs font-semibold text-[#3B3630] mb-1">
                Short Description
              </label>
              <input
                id="new-dish-desc"
                type="text"
                value={dishDesc}
                onChange={(e) => setDishDesc(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-dish-ing" className="block text-xs font-semibold text-[#3B3630] mb-1">
                  Primary Recipe Ingredient
                </label>
                <select
                  id="new-dish-ing"
                  value={recipeInvId}
                  onChange={(e) => setRecipeInvId(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
                >
                  {inventory.map((i) => <option key={i.id} value={i.id}>
                      {i.name} ({i.unit})
                    </option>)}
                </select>
              </div>
              <div>
                <label htmlFor="new-dish-ing-qty" className="block text-xs font-semibold text-[#3B3630] mb-1">
                  Qty Deducted / Order
                </label>
                <input
                  id="new-dish-ing-qty"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={recipeQty}
                  onChange={(e) => setRecipeQty(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
          </div> : <div className="space-y-3" data-testid="material-creation-form">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="new-sku" className="block text-xs font-semibold text-[#3B3630] mb-1">
                  Material Number
                </label>
                <input
                  id="new-sku"
                  required
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="RM-009"
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono font-bold"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="new-stock-name" className="block text-xs font-semibold text-[#3B3630] mb-1">
                  Material Description
                </label>
                <input
                  id="new-stock-name"
                  required
                  type="text"
                  value={stockName}
                  onChange={(e) => setStockName(e.target.value)}
                  placeholder="e.g. Jalapeno Pickles (Sliced)"
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="new-stock-unit" className="block text-xs font-semibold text-[#3B3630] mb-1">
                  Unit
                </label>
                <select
                  id="new-stock-unit"
                  value={stockUnit}
                  onChange={(e) => setStockUnit(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
                >
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                  <option value="L">L</option>
                  <option value="ml">ml</option>
                  <option value="pcs">pcs</option>
                  <option value="slices">slices</option>
                  <option value="bottles">bottles</option>
                  <option value="cans">cans</option>
                </select>
              </div>
              <div>
                <label htmlFor="new-stock-reorder" className="block text-xs font-semibold text-[#3B3630] mb-1">
                  Re-order point
                </label>
                <input
                  id="new-stock-reorder"
                  required
                  type="number"
                  step="any"
                  min="0"
                  value={reorderLevel}
                  onChange={(e) => setReorderLevel(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="new-stock-lead-days" className="block text-xs font-semibold text-[#3B3630] mb-1">
                  Lead Days
                </label>
                <input
                  id="new-stock-lead-days"
                  required
                  type="number"
                  min="1"
                  max="60"
                  value={leadDays}
                  onChange={(e) => setLeadDays(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-stock-qty" className="block text-xs font-semibold text-[#3B3630] mb-1">
                  Opening Stock
                </label>
                <input
                  id="new-stock-qty"
                  type="number"
                  step="any"
                  min="0"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="new-stock-cost" className="block text-xs font-semibold text-[#3B3630] mb-1">
                  Est. Unit Cost (PKR)
                </label>
                <input
                  id="new-stock-cost"
                  type="number"
                  min="1"
                  value={unitCostEstimate}
                  onChange={(e) => setUnitCostEstimate(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            {/* Procurement Type (SRS Page 12) */}
            <div data-testid="procurement-type-group">
              <label className="block text-xs font-semibold text-[#3B3630] mb-1.5">
                Procurement Type
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  "Automatic Purchase order to Supplier",
                  "Draft PO"
                ].map((opt) => {
                  const active = procurementType === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      data-testid={opt === "Draft PO" ? "proc-type-draft" : "proc-type-auto"}
                      onClick={() => setProcurementType(opt)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? "bg-[#FEF9C3] border-[#F59E0B] text-[#1E1B18] shadow-xs"
                          : "bg-white border-[#D8CFC2] text-[#574E42] hover:border-[#1E1B18]"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={`h-3.5 w-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            active ? "border-[#B45309]" : "border-[#A69C8E]"
                          }`}
                        >
                          {active && <span className="h-1.5 w-1.5 rounded-full bg-[#B45309]" />}
                        </span>
                        <span className="leading-snug">{opt}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Conditional Supplier Name with Search Option (ONLY when Automatic PO is selected) */}
            {procurementType === "Automatic Purchase order to Supplier" && (
              <div
                data-testid="conditional-supplier-box"
                className="rounded-xl border border-[#F59E0B]/50 bg-[#FEF9C3]/35 p-3 space-y-2"
              >
                <label htmlFor="material-supplier-search" className="block text-xs font-bold text-[#1E1B18]">
                  Supplier Name (Search Saved Suppliers)
                </label>
                <input
                  id="material-supplier-search"
                  data-testid="material-supplier-search"
                  type="text"
                  value={supplierSearch}
                  onChange={(e) => {
                    setSupplierSearch(e.target.value);
                    const q = e.target.value.trim().toLowerCase();
                    const firstMatch = suppliers.find(
                      (s) =>
                        s.name.toLowerCase().includes(q) ||
                        (s.category || "").toLowerCase().includes(q)
                    );
                    if (firstMatch) setSupplierId(firstMatch.id);
                  }}
                  placeholder="Search saved suppliers by name or category..."
                  className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-xs text-[#1E1B18]"
                />
                <div className="max-h-28 overflow-y-auto rounded-lg border border-[#E7E0D5] bg-white divide-y divide-[#F3EEE6]">
                  {filteredSuppliers.length === 0 ? (
                    <p className="px-3 py-2 text-[11px] text-[#786F63]">
                      No saved supplier matches "{supplierSearch}".
                    </p>
                  ) : (
                    filteredSuppliers.map((s) => {
                      const picked = (selectedSupplier?.id || supplierId) === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSupplierId(s.id);
                            setSupplierSearch(s.name);
                          }}
                          className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between cursor-pointer ${
                            picked ? "bg-[#FEF9C3] font-bold text-[#1E1B18]" : "hover:bg-[#FAF6EC] text-[#574E42]"
                          }`}
                        >
                          <span className="truncate">{s.name}</span>
                          <span className="text-[10px] text-[#786F63] shrink-0 ml-2">{s.category}</span>
                        </button>
                      );
                    })
                  )}
                </div>
                {selectedSupplier && (
                  <p className="text-[11px] text-[#15803D] font-semibold">
                    Selected Supplier: {selectedSupplier.name} ({selectedSupplier.leadTime})
                  </p>
                )}
              </div>
            )}
          </div>}

        <button
          type="submit"
          data-testid="submit-material-btn"
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] py-3 text-sm font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{tab === "menu" ? "Publish to Live Website Menu" : "Save Material & Sync Auto-PO Rule"}</span>
        </button>
      </form>
    </div>;
}
function AddSupplierModalContent({
  prefill,
  onClose,
  onSubmit,
  onVoicePhrase
}) {
  const [name, setName] = useState(prefill?.supplierName ?? "");
  const [category, setCategory] = useState("Meat & Poultry");
  const [contactPerson, setContactPerson] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("+92 300 ");
  const [leadTime, setLeadTime] = useState("Same-day delivery");
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || phoneNumber.replace(/[^\d]/g, "").length < 10) return;
    onSubmit({
      name,
      category,
      contactPerson,
      phoneNumber,
      whatsappNumber: phoneNumber,
      leadTime
    });
    onClose();
  };
  return <div>
      <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#E7E0D5]">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1E1B18]">Add Verified Supplier</h2>
          <p className="text-xs text-[#6B6359]">Enables 1-click Royal Blue Call &amp; Emerald Green WhatsApp ordering</p>
        </div>
        <button
    type="button"
    onClick={onClose}
    aria-label="Close modal"
    className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-[#EFE9DF] cursor-pointer"
  >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <EmbeddedVoiceBar
    placeholder="Say e.g. 'Add supplier Lahore Fresh Meats'"
    samplePhrase="Add supplier Lahore Fresh Meats"
    initialBanner={prefill?.summary}
    onApplyPhrase={onVoicePhrase}
  />

        <div>
          <label htmlFor="sup-name" className="block text-xs font-semibold text-[#3B3630] mb-1">
            Supplier Business Name
          </label>
          <input
    id="sup-name"
    required
    type="text"
    value={name}
    onChange={(e) => setName(e.target.value)}
    placeholder="e.g. Shahbaz Poultry Traders"
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
  />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sup-cat" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Category
            </label>
            <select
    id="sup-cat"
    value={category}
    onChange={(e) => setCategory(e.target.value)}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
  >
              <option value="Meat & Poultry">Meat &amp; Poultry</option>
              <option value="Bakery">Bakery</option>
              <option value="Dry Goods / Maida">Dry Goods / Maida</option>
              <option value="Dairy & Sauces">Dairy &amp; Sauces</option>
              <option value="Beverages">Beverages</option>
            </select>
          </div>
          <div>
            <label htmlFor="sup-contact" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Contact Person
            </label>
            <input
    id="sup-contact"
    type="text"
    value={contactPerson}
    onChange={(e) => setContactPerson(e.target.value)}
    placeholder="e.g. Raza Butt"
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
  />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sup-phone" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Phone &amp; WhatsApp
            </label>
            <input
    id="sup-phone"
    required
    type="tel"
    value={phoneNumber}
    onChange={(e) => setPhoneNumber(e.target.value)}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono"
  />
          </div>
          <div>
            <label htmlFor="sup-lead" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Delivery Lead Time
            </label>
            <input
    id="sup-lead"
    type="text"
    value={leadTime}
    onChange={(e) => setLeadTime(e.target.value)}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
  />
          </div>
        </div>

        <button
    type="submit"
    className="w-full rounded-xl bg-[#F59E0B] py-3 text-sm font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
  >
          Save Supplier to Hub
        </button>
      </form>
    </div>;
}
function LogWastageModalContent({
  inventory,
  prefill,
  onClose,
  onSubmit,
  onVoicePhrase
}) {
  const initialItem = inventory.find((i) => i.id === prefill?.inventoryItemId) ?? inventory[0];
  const [itemId, setItemId] = useState(initialItem?.id ?? "");
  const [qty, setQty] = useState(String(prefill?.quantity ?? 1));
  const [reason, setReason] = useState("Spoiled / Expired during shift");
  const selected = inventory.find((i) => i.id === itemId);
  const handleSubmit = (e) => {
    e.preventDefault();
    const parsed = Number.parseFloat(qty);
    if (!itemId || !Number.isFinite(parsed) || parsed <= 0) return;
    onSubmit(itemId, parsed, reason);
    onClose();
  };
  return <div>
      <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#E7E0D5]">
        <div>
          <h2 className="font-display text-lg font-bold text-red-800">Log Kitchen Wastage</h2>
          <p className="text-xs text-[#6B6359]">
            Deducts spoiled stock immediately; hitting 0 auto-pauses linked website dishes
          </p>
        </div>
        <button
    type="button"
    onClick={onClose}
    aria-label="Close modal"
    className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-[#EFE9DF] cursor-pointer"
  >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <EmbeddedVoiceBar
    placeholder="Say e.g. 'Log wastage 2 kg chicken'"
    samplePhrase="Log wastage 2 kg chicken"
    initialBanner={prefill?.summary}
    onApplyPhrase={onVoicePhrase}
  />

        <div>
          <label htmlFor="waste-material" className="block text-xs font-semibold text-[#3B3630] mb-1">
            Ingredient
          </label>
          <select
    id="waste-material"
    value={itemId}
    onChange={(e) => setItemId(e.target.value)}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
  >
            {inventory.map((i) => <option key={i.id} value={i.id}>
                {i.name} ({formatStockQuantity(i.currentStock, i.unit)} available)
              </option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="waste-qty" className="block text-xs font-semibold text-[#3B3630] mb-1">
              Qty Lost ({selected?.unit ?? "units"})
            </label>
            <input
    id="waste-qty"
    type="number"
    step="any"
    min="0.1"
    value={qty}
    onChange={(e) => setQty(e.target.value)}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm font-mono"
  />
          </div>
          <div className="flex items-end">
            {selected && <button
    type="button"
    onClick={() => setQty(String(selected.currentStock))}
    className="w-full rounded-xl border border-red-200 bg-red-50 py-2 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
  >
                Zero Out ({formatStockQuantity(selected.currentStock, selected.unit)})
              </button>}
          </div>
        </div>

        <div>
          <label htmlFor="waste-reason" className="block text-xs font-semibold text-[#3B3630] mb-1">
            Reason
          </label>
          <input
    id="waste-reason"
    type="text"
    value={reason}
    onChange={(e) => setReason(e.target.value)}
    className="w-full rounded-xl border border-[#D8CFC2] bg-white px-3 py-2 text-sm"
  />
        </div>

        <button
    type="submit"
    className="w-full rounded-xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700 cursor-pointer"
  >
          Deduct Wastage from Inventory
        </button>
      </form>
    </div>;
}
export {
  HybridModals
};
