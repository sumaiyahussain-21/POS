import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, Download, Edit3, Layers, Minus, Plus, Save, Trash2, Upload, X } from "lucide-react";
import { formatPKR, getMenuItemAvailability } from "../../utils/storeLogic";
import { adjustNumericValue, calculateProductCosting, getSmartPriceStep } from "../../utils/erpLogic";
import { buildRecipesExcelRows, RECIPE_BOM_EXCEL_HEADERS } from "../../utils/erpAdvancedLogic";
import { downloadStyledExcelSheet, readSpreadsheetFileAsRows } from "../../utils/excelExport";
import { FoodArtwork } from "../FoodArtwork";
import { SearchableSelect } from "../ui/SearchableSelect";

function MenuRecipesTab({
  menu,
  inventory,
  erp,
  onOpenAddMenuModal,
  onCreateNewRecipe,
  onImportRecipesRows,
  onUpdateRecipe,
  onUpdateMenuPrice,
  onDeleteMenuItem,
  onAddSubAssembly,
  onDeleteSubAssembly
}) {
  const recipeFileInputRef = useRef(null);
  const [editingId, setEditingId] = useState(null);
  const [draftRecipe, setDraftRecipe] = useState([]);
  const [showSubForm, setShowSubForm] = useState(false);
  const [subName, setSubName] = useState("");
  const [subYieldQty, setSubYieldQty] = useState("20");
  const [subYieldUnit, setSubYieldUnit] = useState("portions");
  const [subIngId, setSubIngId] = useState(inventory[0]?.id || "");
  const [subIngQty, setSubIngQty] = useState("2");

  // Module 2: Add New Recipe Modal State
  const [showNewRecipeModal, setShowNewRecipeModal] = useState(false);
  const [recipeName, setRecipeName] = useState("");
  const [recipeCategory, setRecipeCategory] = useState("Signature Burgers");
  const [recipePrice, setRecipePrice] = useState("750");
  const [recipePrepMins, setRecipePrepMins] = useState("10");
  const [recipeDescription, setRecipeDescription] = useState("");
  const [recipeComponents, setRecipeComponents] = useState(() => [
    {
      inventoryItemId: inventory[0]?.id || "",
      quantity: "",
      unit: inventory[0]?.unit || "kg"
    }
  ]);
  const [recipeErrors, setRecipeErrors] = useState([]);
  const [recipeSaving, setRecipeSaving] = useState(false);
  const [recipeBanner, setRecipeBanner] = useState(null);

  const invById = new Map(inventory.map((i) => [i.id, i]));
  const subAssemblies = erp?.subAssemblies || [];

  useEffect(() => {
    if (!showNewRecipeModal) return undefined;
    const handleEsc = (e) => {
      if (e.key === "Escape") setShowNewRecipeModal(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [showNewRecipeModal]);

  const openNewRecipeModal = () => {
    setRecipeName("");
    setRecipeCategory("Signature Burgers");
    setRecipePrice("750");
    setRecipePrepMins("10");
    setRecipeDescription("");
    setRecipeComponents([
      {
        inventoryItemId: inventory[0]?.id || "",
        quantity: "",
        unit: inventory[0]?.unit || "kg"
      }
    ]);
    setRecipeErrors([]);
    setShowNewRecipeModal(true);
  };

  const handleRecipeComponentChange = (idx, field, value) => {
    setRecipeComponents((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (field === "inventoryItemId") {
          const matched = invById.get(value);
          return {
            ...row,
            inventoryItemId: value,
            unit: matched?.unit || row.unit || ""
          };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleSubmitNewRecipe = async (e) => {
    e.preventDefault();
    const errs = [];
    if (!recipeName.trim()) errs.push("Recipe Name is required.");
    if (!recipePrice || Number(recipePrice) <= 0) errs.push("Selling Price must be greater than 0.");
    if (recipeComponents.length === 0) errs.push("At least one recipe component is required.");

    recipeComponents.forEach((row, idx) => {
      if (!String(row.inventoryItemId || "").trim()) {
        errs.push(`Component row ${idx + 1}: Component (*) is required.`);
      }
      if (!row.quantity || Number(row.quantity) <= 0) {
        errs.push(`Component row ${idx + 1}: Quantity (*) must be greater than 0.`);
      }
      if (!String(row.unit || "").trim()) {
        errs.push(`Component row ${idx + 1}: Unit of Measurement (*) is required.`);
      }
    });

    if (errs.length > 0) {
      setRecipeErrors(errs);
      return;
    }

    setRecipeSaving(true);
    setRecipeErrors([]);
    try {
      const payload = {
        name: recipeName.trim(),
        category: recipeCategory,
        pricePkr: Number(recipePrice),
        prepMins: Number(recipePrepMins) || 10,
        description: recipeDescription.trim(),
        components: recipeComponents.map((c) => ({
          inventoryItemId: c.inventoryItemId,
          component: invById.get(c.inventoryItemId)?.name || c.inventoryItemId,
          quantity: Number(c.quantity),
          unit: c.unit.trim()
        }))
      };
      const res = onCreateNewRecipe
        ? await onCreateNewRecipe(payload)
        : { ok: false, errors: ["Recipe handler not connected."] };
      if (res?.ok) {
        setShowNewRecipeModal(false);
        setRecipeBanner({
          tone: "success",
          text: `Recipe "${res.recipe?.name || payload.name}" saved with ${payload.components.length} BoM component(s).`
        });
      } else {
        setRecipeErrors(res?.errors || ["Unable to save recipe."]);
      }
    } finally {
      setRecipeSaving(false);
    }
  };

  const startEditing = (item) => {
    setEditingId(item.id);
    setDraftRecipe(item.recipe.map((r) => ({ ...r })));
  };

  const handleSave = (menuItemId) => {
    const cleaned = draftRecipe.filter((r) => r.inventoryItemId && r.quantity > 0);
    onUpdateRecipe(menuItemId, cleaned);
    setEditingId(null);
  };

  const handleCreateSubAssembly = (e) => {
    e.preventDefault();
    if (!subName.trim() || !subIngId) return;
    onAddSubAssembly?.({
      name: subName.trim(),
      yieldQty: Math.max(1, Number(subYieldQty) || 10),
      yieldUnit: subYieldUnit.trim() || "portions",
      components: [{ inventoryItemId: subIngId, quantity: Math.max(0.05, Number(subIngQty) || 1) }]
    });
    setSubName("");
    setShowSubForm(false);
  };

  const handleExportRecipesExcel = () => {
    const rows = buildRecipesExcelRows(menu, inventory);
    downloadStyledExcelSheet({
      filename: "biteflow-recipes-bom.xlsx",
      sheetName: "Recipes & BoM",
      reportTitle: "BiteFlow Burgers — Recipes & Bill of Materials (BoM)",
      headers: RECIPE_BOM_EXCEL_HEADERS,
      rows,
      numericColumnIndices: [2, 3, 6]
    });
  };

  const handleImportRecipesFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const rows = await readSpreadsheetFileAsRows(file);
      const res = onImportRecipesRows
        ? await onImportRecipesRows(rows, file.name)
        : { ok: false, errors: ["Recipe import handler not connected."] };
      if (res?.ok) {
        setRecipeBanner({
          tone: "success",
          text:
            res.summary +
            (res.errors?.length ? ` (${res.errors.length} warning(s): ${res.errors[0]})` : "")
        });
      } else {
        setRecipeBanner({
          tone: "error",
          text: res?.errors?.join(" · ") || "Could not import recipes file."
        });
      }
    } catch (err) {
      setRecipeBanner({
        tone: "error",
        text: err?.message || "Unexpected error while reading uploaded recipe file."
      });
    }
  };

  return (
    <div className="space-y-6 animate-tab-enter">
      <div className="space-y-4">
        <div className="w-full">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Recipes &amp; Bill of Materials (BoM)
          </h1>
          <p className="text-sm text-[#574E42] mt-1 leading-relaxed">
            Multi-level recipes, sub-assemblies, live food cost margins, and exact raw ingredient quantities auto-deducted upon kitchen completion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={recipeFileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            data-testid="recipes-import-file-input"
            onChange={handleImportRecipesFile}
            className="hidden"
          />
          <button
            type="button"
            data-testid="export-recipes-excel-btn"
            onClick={handleExportRecipesExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2.5 text-xs font-bold text-[#1E1B18] hover:border-[#1E1B18] cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
            <span>Export Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            data-testid="import-recipes-csv-btn"
            onClick={() => recipeFileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/40 bg-[#FEF9C3] px-3.5 py-2.5 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
            <span>Import CSV / Excel</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSubForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8CFC2] bg-white px-3.5 py-2.5 text-xs font-bold text-[#1E1B18] hover:border-[#1E1B18] cursor-pointer whitespace-nowrap"
          >
            <Layers className="h-3.5 w-3.5 text-[#B45309]" />
            <span>{showSubForm ? "Close Sub-Assembly" : "+ Sub-Assembly BoM"}</span>
          </button>
          <button
            type="button"
            data-testid="add-new-recipe-btn"
            onClick={openNewRecipeModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1E1B18] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#FDE047] transition-colors hover:bg-[#332E29] whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Add New Recipe</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddMenuModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-3.5 py-2.5 text-xs font-bold text-[#1E1B18] transition-colors hover:bg-[#FDE047] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Quick Menu Item</span>
          </button>
        </div>
      </div>

      {recipeBanner && (
        <div
          role="status"
          data-testid="recipe-feedback-banner"
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 ${
            recipeBanner.tone === "error"
              ? "border-red-200 bg-red-50 text-[#B91C1C]"
              : "border-emerald-200 bg-[#DCFCE7] text-[#15803D]"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {recipeBanner.tone === "error" ? (
              <AlertCircle className="h-4 w-4 text-[#B91C1C] shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-[#15803D] shrink-0" />
            )}
            {recipeBanner.text}
          </span>
          <button
            type="button"
            onClick={() => setRecipeBanner(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Multi-Level Sub-Assemblies Panel */}
      <section className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#1E1B18] flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#B45309]" />
              Kitchen Sub-Assemblies &amp; Prep Batches ({subAssemblies.length})
            </h2>
            <p className="text-xs text-[#6B6359]">
              Intermediate recipes (sauces, marinated fillets, spice mixes) reused across finished burger BoMs.
            </p>
          </div>
        </div>

        {showSubForm && (
          <form
            onSubmit={handleCreateSubAssembly}
            className="rounded-xl bg-[#FAF6EC] border border-[#E7E0D5] p-3.5 grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-[#574E42] mb-1">Sub-Assembly Name</label>
              <input
                type="text"
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="e.g. Signature Garlic Mayo Base"
                className="w-full rounded-lg border border-[#D8CFC2] bg-white px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#574E42] mb-1">Yield Qty</label>
              <input
                type="number"
                min={1}
                value={subYieldQty}
                onChange={(e) => setSubYieldQty(e.target.value)}
                className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#574E42] mb-1">Primary Raw Material</label>
              <SearchableSelect
                value={subIngId}
                onChange={(e) => setSubIngId(e.target.value)}
                className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2 py-1.5 text-xs"
              >
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} ({i.unit})
                  </option>
                ))}
              </SearchableSelect>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#574E42] mb-1">Raw Qty Used</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={subIngQty}
                onChange={(e) => setSubIngQty(e.target.value)}
                className="w-full rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[#1E1B18] py-2 text-xs font-bold text-[#FDE047] cursor-pointer"
            >
              Save Sub-BoM
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {subAssemblies.map((sub) => {
            const batchCost = (sub.components || []).reduce((sum, c) => {
              const inv = invById.get(c.inventoryItemId);
              const rate = erp?.planningMeta?.[c.inventoryItemId]?.avgUnitCostPkr ?? inv?.unitCostEstimatePkr ?? 0;
              return sum + c.quantity * rate;
            }, 0);
            const costPerUnit = Math.round(batchCost / Math.max(1, sub.yieldQty));
            return (
              <div key={sub.id} className="rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#1E1B18]">{sub.name}</p>
                    <p className="text-[11px] text-[#6B6359]">
                      Yield: {sub.yieldQty} {sub.yieldUnit} · {formatPKR(costPerUnit)}/{sub.yieldUnit.replace(/s$/, "")}
                    </p>
                  </div>
                  {onDeleteSubAssembly && (
                    <button
                      type="button"
                      onClick={() => onDeleteSubAssembly(sub.id)}
                      className="text-[#8C8275] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <ul className="space-y-0.5 text-[11px] text-[#574E42]">
                  {(sub.components || []).map((c, idx) => {
                    const inv = invById.get(c.inventoryItemId);
                    return (
                      <li key={idx} className="flex justify-between">
                        <span>{inv?.name || c.inventoryItemId}</span>
                        <span className="font-mono font-semibold">
                          {c.quantity} {inv?.unit || ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Finished Menu Recipes Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {menu.map((item) => {
          const isEditing = editingId === item.id;
          const avail = getMenuItemAvailability(item, inventory);
          const costing = calculateProductCosting(item, inventory, erp?.planningMeta || {});
          const foodCostPct = item.pricePkr > 0 ? Math.round((costing.totalRecipeCostPkr / item.pricePkr) * 100) : 0;

          return (
            <article
              key={item.id}
              className="rounded-2xl bg-white border border-[#E7E0D5] p-5 flex flex-col gap-4"
            >
              <div className="flex items-start gap-4">
                <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-[#E7E0D5]">
                  <FoodArtwork variant={item.artwork} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-[#8C8275]">{item.category}</p>
                      <h2 className="font-display text-base font-bold text-[#1E1B18]">{item.name}</h2>
                    </div>
                    <div className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D5] bg-[#FAF8F4] p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMenuPrice(
                            item.id,
                            adjustNumericValue(item.pricePkr, -getSmartPriceStep(item.pricePkr), 10)
                          )
                        }
                        aria-label={`Decrease price for ${item.name}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white border border-[#E7E0D5] text-[#1E1B18] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <span
                        data-testid={`menu-price-${item.id}`}
                        className="min-w-[74px] text-center font-mono tabular-nums text-xs font-bold text-[#1E1B18] whitespace-nowrap px-1"
                      >
                        {formatPKR(item.pricePkr)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMenuPrice(
                            item.id,
                            adjustNumericValue(item.pricePkr, getSmartPriceStep(item.pricePkr), 10)
                          )
                        }
                        aria-label={`Increase price for ${item.name}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white border border-[#E7E0D5] text-[#1E1B18] hover:bg-[#DCFCE7] hover:text-[#15803D] cursor-pointer"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[11px]">
                    {avail.available ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[#15803D]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        In Stock
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-[#B91C1C]">
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Paused ({avail.missingIngredients.join(", ")})
                      </span>
                    )}
                    <span className="font-mono text-[#574E42]">
                      BoM Cost: <strong>{formatPKR(costing.totalRecipeCostPkr)}</strong> ({foodCostPct}%)
                    </span>
                    <span className="font-mono font-bold text-[#15803D]">
                      Margin {costing.contributionMarginPct}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] p-3.5">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-bold text-[#3B3630]">
                    Auto-Deducted Recipe BoM (per 1 order)
                  </span>
                  {!isEditing ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#B45309] hover:text-[#1E1B18] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit Recipe</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMenuItem(item.id)}
                        aria-label={`Remove ${item.name} from menu`}
                        className="text-[#8C8275] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSave(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#1E1B18] px-2.5 py-1 text-xs font-bold text-[#FDE047] cursor-pointer"
                      >
                        <Save className="h-3 w-3" aria-hidden="true" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D8CFC2] bg-white px-2 py-1 text-xs font-semibold text-[#574E42] cursor-pointer"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                {!isEditing ? (
                  <ul className="space-y-1 text-xs">
                    {item.recipe.map((req) => {
                      const inv = invById.get(req.inventoryItemId);
                      return (
                        <li
                          key={req.inventoryItemId}
                          className="flex items-center justify-between text-[#574E42]"
                        >
                          <span>{inv?.name ?? req.inventoryItemId}</span>
                          <span className="font-mono tabular-nums font-bold text-[#1E1B18]">
                            {req.quantity} {inv?.unit ?? "units"}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="space-y-2">
                    {draftRecipe.map((req, idx) => {
                      const inv = invById.get(req.inventoryItemId);
                      return (
                        <div key={`${req.inventoryItemId}-${idx}`} className="flex items-center gap-2">
                          <SearchableSelect
                            aria-label="Recipe ingredient"
                            value={req.inventoryItemId}
                            onChange={(e) =>
                              setDraftRecipe((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, inventoryItemId: e.target.value } : r
                                )
                              )
                            }
                            className="flex-1 rounded-lg border border-[#D8CFC2] bg-white px-2.5 py-1.5 text-xs text-[#1E1B18]"
                          >
                            {inventory.map((stock) => (
                              <option key={stock.id} value={stock.id}>
                                {stock.name} ({stock.unit})
                              </option>
                            ))}
                          </SearchableSelect>
                          <input
                            aria-label="Recipe quantity"
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={req.quantity}
                            onChange={(e) =>
                              setDraftRecipe((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, quantity: Number.parseFloat(e.target.value) || 0 }
                                    : r
                                )
                              )
                            }
                            className="w-20 rounded-lg border border-[#D8CFC2] bg-white px-2 py-1.5 text-xs font-mono tabular-nums text-[#1E1B18]"
                          />
                          <span className="text-[11px] font-mono text-[#786F63] w-10">
                            {inv?.unit ?? ""}
                          </span>
                          <button
                            type="button"
                            onClick={() => setDraftRecipe((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove recipe ingredient"
                            className="text-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() =>
                        setDraftRecipe((prev) => [
                          ...prev,
                          { inventoryItemId: inventory[0]?.id ?? "", quantity: 1 }
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#B45309] hover:text-[#1E1B18] mt-1 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Ingredient Row</span>
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {/* Module 2: Add New Recipe Modal — Portaled to document.body like HybridModals & InventoryDeductionModal */}
      {showNewRecipeModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-new-recipe-title"
            data-testid="add-new-recipe-modal"
          >
            <div
              className="fixed inset-0 bg-[#1E1B18]/45 backdrop-blur-[2px]"
              onClick={() => setShowNewRecipeModal(false)}
            />
            <div className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl bg-[#F7F4EF] border border-[#E7E0D5] shadow-2xl animate-modal-in">
              {/* Crisp White Header matching HybridModals */}
              <div className="flex items-start justify-between gap-3 px-6 py-4 bg-white border-b border-[#E7E0D5] shrink-0">
                <div>
                  <h3
                    id="add-new-recipe-title"
                    className="font-display text-lg font-bold text-[#1E1B18]"
                  >
                    Add New Recipe &amp; BoM
                  </h3>
                  <p className="text-xs text-[#6B6359] mt-0.5">
                    Define a finished menu recipe and its bill of materials. Mandatory fields are marked with{" "}
                    <span className="text-[#B91C1C] font-bold">*</span>.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close Add New Recipe modal"
                  onClick={() => setShowNewRecipeModal(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#574E42] hover:bg-[#EFE9DF] hover:text-[#1E1B18] cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={handleSubmitNewRecipe}
                noValidate
                className="flex flex-col flex-1 min-h-0"
              >
                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                  {recipeErrors.length > 0 && (
                    <div
                      data-testid="recipe-form-errors"
                      className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-[#B91C1C] space-y-1"
                    >
                      {recipeErrors.map((err, i) => (
                        <p key={i} className="font-semibold">
                          • {err}
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="rounded-xl bg-white border border-[#E7E0D5] p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="new-recipe-name"
                          className="block text-xs font-bold text-[#1E1B18] mb-1"
                        >
                          Recipe Name <span className="text-[#B91C1C]">*</span>
                        </label>
                        <input
                          id="new-recipe-name"
                          data-testid="recipe-name-input"
                          type="text"
                          value={recipeName}
                          onChange={(e) => setRecipeName(e.target.value)}
                          placeholder="e.g., Crispy Garlic Parmesan Burger"
                          className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-3 py-2 text-xs text-[#1E1B18] focus:bg-white focus:border-[#F59E0B] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="new-recipe-category"
                          className="block text-xs font-bold text-[#1E1B18] mb-1"
                        >
                          Category
                        </label>
                        <SearchableSelect
                          id="new-recipe-category"
                          value={recipeCategory}
                          onChange={(e) => setRecipeCategory(e.target.value)}
                          className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-3 py-2 text-xs text-[#1E1B18] focus:bg-white focus:border-[#F59E0B] focus:outline-none"
                        >
                          <option value="Signature Burgers">Signature Burgers</option>
                          <option value="Deals & Boxes">Deals &amp; Boxes</option>
                          <option value="Loaded Fries">Loaded Fries</option>
                          <option value="Chilled Drinks">Chilled Drinks</option>
                          <option value="Sides & Specials">Sides &amp; Specials</option>
                        </SearchableSelect>
                      </div>
                      <div>
                        <label
                          htmlFor="new-recipe-price"
                          className="block text-xs font-bold text-[#1E1B18] mb-1"
                        >
                          Selling Price (PKR) <span className="text-[#B91C1C]">*</span>
                        </label>
                        <input
                          id="new-recipe-price"
                          data-testid="recipe-price-input"
                          type="number"
                          min="1"
                          value={recipePrice}
                          onChange={(e) => setRecipePrice(e.target.value)}
                          className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-3 py-2 text-xs font-mono text-[#1E1B18] focus:bg-white focus:border-[#F59E0B] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="new-recipe-prep"
                          className="block text-xs font-bold text-[#1E1B18] mb-1"
                        >
                          Prep Time (Minutes)
                        </label>
                        <input
                          id="new-recipe-prep"
                          type="number"
                          min="1"
                          value={recipePrepMins}
                          onChange={(e) => setRecipePrepMins(e.target.value)}
                          className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-3 py-2 text-xs font-mono text-[#1E1B18] focus:bg-white focus:border-[#F59E0B] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="new-recipe-desc"
                        className="block text-xs font-bold text-[#1E1B18] mb-1"
                      >
                        Description
                      </label>
                      <input
                        id="new-recipe-desc"
                        type="text"
                        value={recipeDescription}
                        onChange={(e) => setRecipeDescription(e.target.value)}
                        placeholder="Short kitchen & storefront description"
                        className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-3 py-2 text-xs text-[#1E1B18] focus:bg-white focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Mandatory Recipe BoM Components */}
                  <div className="rounded-xl border border-[#E7E0D5] bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#1E1B18]">
                          Recipe Components (Mandatory)
                        </h4>
                        <p className="text-[11px] text-[#6B6359]">
                          Component *, Quantity *, and Unit of Measurement * are compulsory for every row.
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="add-recipe-component-row"
                        onClick={() =>
                          setRecipeComponents((prev) => [
                            ...prev,
                            { inventoryItemId: "", quantity: "", unit: "" }
                          ])
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#FAF6EC] border border-[#D8CFC2] px-2.5 py-1.5 text-[11px] font-bold text-[#1E1B18] hover:border-[#1E1B18] cursor-pointer shrink-0"
                      >
                        <Plus className="h-3 w-3" />
                        Add Component
                      </button>
                    </div>

                    <div className="grid grid-cols-12 gap-2 text-[11px] font-bold text-[#574E42] px-0.5">
                      <div className="col-span-5">
                        Component <span className="text-[#B91C1C]">*</span>
                      </div>
                      <div className="col-span-3">
                        Quantity <span className="text-[#B91C1C]">*</span>
                      </div>
                      <div className="col-span-3">
                        Unit of Measurement <span className="text-[#B91C1C]">*</span>
                      </div>
                      <div className="col-span-1" />
                    </div>

                    <div className="space-y-2">
                      {recipeComponents.map((row, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                          <SearchableSelect
                            aria-label={`Component row ${idx + 1}`}
                            data-testid={`recipe-comp-select-${idx}`}
                            value={row.inventoryItemId}
                            onChange={(e) =>
                              handleRecipeComponentChange(idx, "inventoryItemId", e.target.value)
                            }
                            className="col-span-5 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-2.5 py-2 text-xs text-[#1E1B18] focus:bg-white focus:border-[#F59E0B] focus:outline-none"
                          >
                            <option value="">-- Select Component * --</option>
                            {inventory.map((stock) => (
                              <option key={stock.id} value={stock.id}>
                                {stock.name} ({stock.sku})
                              </option>
                            ))}
                          </SearchableSelect>

                          <input
                            aria-label={`Quantity row ${idx + 1}`}
                            data-testid={`recipe-qty-input-${idx}`}
                            type="number"
                            step="any"
                            min="0.001"
                            placeholder="Qty *"
                            value={row.quantity}
                            onChange={(e) =>
                              handleRecipeComponentChange(idx, "quantity", e.target.value)
                            }
                            className="col-span-3 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-2.5 py-2 text-xs font-mono text-[#1E1B18] focus:bg-white focus:border-[#F59E0B] focus:outline-none"
                          />

                          <SearchableSelect
                            aria-label={`Unit of Measurement row ${idx + 1}`}
                            data-testid={`recipe-uom-select-${idx}`}
                            value={row.unit}
                            onChange={(e) =>
                              handleRecipeComponentChange(idx, "unit", e.target.value)
                            }
                            className="col-span-3 rounded-xl border border-[#D8CFC2] bg-[#FAF6EC]/60 px-2.5 py-2 text-xs text-[#1E1B18] focus:bg-white focus:border-[#F59E0B] focus:outline-none"
                          >
                            <option value="">-- UoM * --</option>
                            <option value="kg">kg</option>
                            <option value="g">g</option>
                            <option value="L">L</option>
                            <option value="ml">ml</option>
                            <option value="pcs">pcs</option>
                            <option value="slices">slices</option>
                            <option value="bottles">bottles</option>
                            <option value="tbsp">tbsp</option>
                            <option value="packs">packs</option>
                          </SearchableSelect>

                          <div className="col-span-1 flex justify-end">
                            {recipeComponents.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRecipeComponents((prev) => prev.filter((_, i) => i !== idx))
                                }
                                aria-label="Remove component row"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#7A6F5D] hover:bg-red-50 hover:text-[#B91C1C] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sticky Footer matching other modals */}
                <div className="flex items-center justify-end gap-2 px-6 py-4 bg-white border-t border-[#E7E0D5] shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowNewRecipeModal(false)}
                    className="rounded-xl border border-[#D8CFC2] bg-white px-4 py-2 text-xs font-bold text-[#574E42] hover:bg-[#FAF6EC] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={recipeSaving}
                    data-testid="save-new-recipe-btn"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-5 py-2 text-xs font-bold text-[#FDE047] hover:bg-[#332E29] cursor-pointer disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{recipeSaving ? "Saving..." : "Save Recipe"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export { MenuRecipesTab };
