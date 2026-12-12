// Pure business logic shared by React frontend and Express backend (server.js)

export function parseCsvLines(csvText) {
  const clean = String(csvText || "").replace(/^\uFEFF/, "").trim();
  if (!clean) return [];
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

function normalizeHeader(h) {
  return String(h || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function findColumnIndex(headers, aliases) {
  const normalized = headers.map(normalizeHeader);
  for (const alias of aliases) {
    const idx = normalized.indexOf(normalizeHeader(alias));
    if (idx !== -1) return idx;
  }
  return -1;
}

// ---------------------------------------------------------------------------
// MODULE 2: Recipe & BoM - Add New Recipe Validation
// ---------------------------------------------------------------------------
export function validateNewRecipePayload(payload, inventory = []) {
  const errors = [];
  const fieldErrors = {};

  const name = String(payload?.name || "").trim();
  const category = String(payload?.category || "Signature Burgers").trim();
  const description = String(payload?.description || "").trim();
  const pricePkr = Number(payload?.pricePkr);
  const prepMins = Math.max(1, Number(payload?.prepMins) || 10);

  if (!name) {
    errors.push("Recipe / Dish Name is required.");
    fieldErrors.name = "Recipe name is required.";
  }
  if (!Number.isFinite(pricePkr) || pricePkr <= 0) {
    errors.push("Selling Price must be greater than 0.");
    fieldErrors.pricePkr = "Enter a valid selling price (> 0).";
  }

  const rawComponents = Array.isArray(payload?.components)
    ? payload.components
    : Array.isArray(payload?.recipe)
      ? payload.recipe
      : [];

  if (rawComponents.length === 0) {
    errors.push("At least one recipe component (Component, Quantity, Unit of Measurement) is required.");
    fieldErrors.components = "Add at least one ingredient component.";
  }

  const normalizedRecipe = [];
  const componentErrors = [];

  rawComponents.forEach((comp, idx) => {
    const compId = String(comp?.inventoryItemId || "").trim();
    const compName = String(comp?.component || comp?.componentName || "").trim();
    const qty = Number(comp?.quantity);
    const unit = String(comp?.unit || comp?.uom || "").trim();
    const rowErr = {};

    const matchedInv =
      inventory.find((i) => i.id === compId) ||
      inventory.find((i) => i.name.toLowerCase() === compName.toLowerCase());

    if (!compId && !compName) {
      rowErr.component = "Component is required.";
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      rowErr.quantity = "Quantity must be greater than 0.";
    }
    if (!unit) {
      rowErr.unit = "Unit of Measurement is required.";
    }

    if (Object.keys(rowErr).length > 0) {
      componentErrors[idx] = rowErr;
      errors.push(
        `Row ${idx + 1}: ${Object.values(rowErr).join(" ")}`
      );
    } else {
      normalizedRecipe.push({
        inventoryItemId: matchedInv?.id || compId || `custom-comp-${idx + 1}`,
        componentName: matchedInv?.name || compName || compId,
        quantity: Number(qty.toFixed(4)),
        unit
      });
    }
  });

  if (componentErrors.length > 0) {
    fieldErrors.componentRows = componentErrors;
  }

  if (errors.length > 0) {
    return { valid: false, errors, fieldErrors, normalized: null };
  }

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 32);

  return {
    valid: true,
    errors: [],
    fieldErrors: {},
    normalized: {
      id: `recipe-${slug || "dish"}-${Date.now()}`,
      name,
      category: category || "Signature Burgers",
      pricePkr: Math.round(pricePkr),
      description: description || `${name} crafted fresh to order.`,
      prepMins,
      artwork: payload?.artwork || "crispy-zinger",
      imageUrl: payload?.imageUrl || "/assets/food/classic-zinger.webp",
      badge: String(payload?.badge || "New").trim(),
      recipe: normalizedRecipe
    }
  };
}

// ---------------------------------------------------------------------------
// MODULE 3: Supplier & Mapping - Import CSV
// ---------------------------------------------------------------------------
export function parseAndImportSupplierCsv(
  csvText,
  existingSuppliers = [],
  existingMappings = [],
  inventory = []
) {
  const rows = parseCsvLines(csvText);
  if (rows.length < 2) {
    return {
      ok: false,
      newSuppliers: [],
      newMappings: [],
      skippedDuplicates: 0,
      errors: ["CSV file is empty or missing data rows. Include a header row and at least one supplier row."],
      summary: ""
    };
  }

  const headers = rows[0];
  const nameIdx = findColumnIndex(headers, ["supplier name", "supplier", "name", "vendor", "vendor name"]);
  const phoneIdx = findColumnIndex(headers, ["phone", "phone number", "contact phone", "whatsapp", "whatsapp number", "mobile"]);
  const contactIdx = findColumnIndex(headers, ["contact person", "contact", "representative"]);
  const categoryIdx = findColumnIndex(headers, ["category", "type", "department"]);
  const emailIdx = findColumnIndex(headers, ["email", "email address"]);
  const leadIdx = findColumnIndex(headers, ["lead time", "lead time days", "lead days", "leadtime"]);
  const termsIdx = findColumnIndex(headers, ["payment terms", "terms"]);
  const materialIdx = findColumnIndex(headers, ["material", "material name", "sku", "ingredient", "item"]);
  const priceIdx = findColumnIndex(headers, ["contracted price", "unit price", "price", "net price", "price pkr"]);
  const moqIdx = findColumnIndex(headers, ["moq", "min order qty", "minimum order"]);

  const missingCols = [];
  if (nameIdx === -1) missingCols.push("Supplier Name");
  if (phoneIdx === -1) missingCols.push("Phone / WhatsApp");
  if (missingCols.length > 0) {
    return {
      ok: false,
      newSuppliers: [],
      newMappings: [],
      skippedDuplicates: 0,
      errors: [`Missing required CSV column(s): ${missingCols.join(", ")}. Expected headers such as: Supplier Name, Category, Contact Person, Phone, Email, Lead Time Days, Material, Contracted Price, MOQ.`],
      summary: ""
    };
  }

  const knownSuppliers = [...existingSuppliers];
  const knownMappings = [...existingMappings];
  const newSuppliers = [];
  const newMappings = [];
  const errors = [];
  let skippedDuplicates = 0;

  for (let r = 1; r < rows.length; r += 1) {
    const cols = rows[r];
    const rowNum = r + 1;
    const supplierName = String(cols[nameIdx] || "").trim();
    const phone = String(cols[phoneIdx] || "").trim();
    const contactPerson = contactIdx !== -1 ? String(cols[contactIdx] || "").trim() : "";
    const category = categoryIdx !== -1 ? String(cols[categoryIdx] || "").trim() : "";
    const email = emailIdx !== -1 ? String(cols[emailIdx] || "").trim() : "";
    const rawLead = leadIdx !== -1 ? String(cols[leadIdx] || "").trim() : "";
    const paymentTerms = termsIdx !== -1 ? String(cols[termsIdx] || "").trim() : "Net 7 Days";
    const materialVal = materialIdx !== -1 ? String(cols[materialIdx] || "").trim() : "";
    const rawPrice = priceIdx !== -1 ? Number(String(cols[priceIdx] || "").replace(/[^0-9.-]/g, "")) : NaN;
    const rawMoq = moqIdx !== -1 ? Number(String(cols[moqIdx] || "").replace(/[^0-9.-]/g, "")) : NaN;

    if (!supplierName || !phone) {
      errors.push(`Row ${rowNum}: Supplier Name and Phone are required.`);
      continue;
    }

    const parsedLeadDays = Math.max(1, Number.parseInt(rawLead.replace(/[^0-9]/g, ""), 10) || 2);
    const existingSupplier = knownSuppliers.find(
      (s) => s.name.trim().toLowerCase() === supplierName.toLowerCase()
    );

    let supplierRecord = existingSupplier;
    let supplierWasCreated = false;

    if (!existingSupplier) {
      supplierRecord = {
        id: `sup-csv-${Date.now()}-${r}`,
        name: supplierName,
        category: category || "General Supplies",
        contactPerson: contactPerson || "Sales Desk",
        phoneNumber: phone,
        whatsappNumber: phone,
        email: email || `${supplierName.toLowerCase().replace(/[^a-z0-9]/g, "")}@supplier.pk`,
        leadTime: rawLead || `${parsedLeadDays} Days`,
        leadTimeDays: parsedLeadDays,
        paymentTerms: paymentTerms || "Net 7 Days",
        rating: 4.5
      };
      knownSuppliers.push(supplierRecord);
      newSuppliers.push(supplierRecord);
      supplierWasCreated = true;
    }

    let mappingWasCreated = false;
    if (materialVal) {
      const matchedInv = inventory.find(
        (i) =>
          i.name.toLowerCase() === materialVal.toLowerCase() ||
          i.sku.toLowerCase() === materialVal.toLowerCase() ||
          i.id.toLowerCase() === materialVal.toLowerCase()
      );
      if (matchedInv) {
        const dupMap = knownMappings.find(
          (m) => m.supplierId === supplierRecord.id && m.inventoryItemId === matchedInv.id
        );
        if (!dupMap) {
          const mappingRecord = {
            id: `smap-csv-${Date.now()}-${r}`,
            inventoryItemId: matchedInv.id,
            supplierId: supplierRecord.id,
            contractedPricePkr: Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice) : matchedInv.unitCostEstimatePkr,
            leadTimeDays: parsedLeadDays,
            moq: Number.isFinite(rawMoq) && rawMoq > 0 ? Math.round(rawMoq) : (matchedInv.reorderQuantity || 10),
            preferred: false
          };
          knownMappings.push(mappingRecord);
          newMappings.push(mappingRecord);
          mappingWasCreated = true;
        }
      } else {
        errors.push(`Row ${rowNum}: Material "${materialVal}" not found in Inventory Master (supplier still processed).`);
      }
    }

    if (!supplierWasCreated && !mappingWasCreated) {
      skippedDuplicates += 1;
    }
  }

  const importedTotal = newSuppliers.length + newMappings.length;
  return {
    ok: importedTotal > 0 || (errors.length === 0 && skippedDuplicates > 0),
    newSuppliers,
    newMappings,
    skippedDuplicates,
    errors,
    summary: `Imported ${newSuppliers.length} supplier(s) and ${newMappings.length} mapping(s)${skippedDuplicates > 0 ? `, skipped ${skippedDuplicates} duplicate(s)` : ""}.`
  };
}

// ---------------------------------------------------------------------------
// MODULE 5: Material Creation - CSV Import & Manual Validation
// ---------------------------------------------------------------------------
function normalizeIsoDate(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

export function validateSingleMaterialEntry(payload, existingMaterials = []) {
  const material = String(payload?.material || "").trim();
  const quantity = Number(payload?.quantity);
  const deliveryDate = normalizeIsoDate(payload?.deliveryDate);
  const netPricePkr = Number(payload?.netPricePkr ?? payload?.netPrice);
  const unit = String(payload?.unit || "kg").trim() || "kg";
  const supplierName = String(payload?.supplierName || "").trim();

  const errors = [];
  if (!material) errors.push("Material name is required.");
  if (!Number.isFinite(quantity) || quantity <= 0) errors.push("Quantity must be greater than 0.");
  if (!deliveryDate) errors.push("Delivery Date must be a valid date (YYYY-MM-DD).");
  if (!Number.isFinite(netPricePkr) || netPricePkr < 0) errors.push("Net Price must be a valid non-negative number.");

  if (errors.length > 0) {
    return { valid: false, errors, entry: null };
  }

  const duplicate = existingMaterials.some(
    (m) =>
      m.material.trim().toLowerCase() === material.toLowerCase() &&
      m.deliveryDate === deliveryDate &&
      Number(m.quantity) === quantity &&
      Math.round(Number(m.netPricePkr)) === Math.round(netPricePkr)
  );
  if (duplicate) {
    return { valid: false, errors: ["A duplicate material entry with identical Material, Quantity, Delivery Date, and Net Price already exists."], entry: null };
  }

  return {
    valid: true,
    errors: [],
    entry: {
      id: `mat-entry-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      material,
      quantity: Number(quantity.toFixed(2)),
      unit,
      deliveryDate,
      netPricePkr: Math.round(netPricePkr),
      supplierName: supplierName || "Unassigned Supplier",
      source: payload?.source || "manual",
      createdAt: new Date().toISOString()
    }
  };
}

export function parseAndImportMaterialsCsv(csvText, existingMaterials = []) {
  const rows = parseCsvLines(csvText);
  if (rows.length < 2) {
    return {
      ok: false,
      importedRows: [],
      skippedDuplicates: 0,
      errors: ["CSV file is empty or contains no data rows. Required columns: Material, Quantity, Delivery Date, Net Price."],
      summary: ""
    };
  }

  const headers = rows[0];
  const matIdx = findColumnIndex(headers, ["material", "material name", "material_name"]);
  const qtyIdx = findColumnIndex(headers, ["quantity", "qty"]);
  const dateIdx = findColumnIndex(headers, ["delivery date", "delivery_date", "deliverydate"]);
  const priceIdx = findColumnIndex(headers, ["net price", "net_price", "netprice", "net price pkr", "net price (pkr)"]);
  const unitIdx = findColumnIndex(headers, ["unit", "uom", "unit of measurement"]);
  const supIdx = findColumnIndex(headers, ["supplier", "supplier name", "vendor"]);

  const missingCols = [];
  if (matIdx === -1) missingCols.push("Material");
  if (qtyIdx === -1) missingCols.push("Quantity");
  if (dateIdx === -1) missingCols.push("Delivery Date");
  if (priceIdx === -1) missingCols.push("Net Price");

  if (missingCols.length > 0) {
    return {
      ok: false,
      importedRows: [],
      skippedDuplicates: 0,
      errors: [`Invalid CSV format. Missing mandatory column(s): ${missingCols.join(", ")}.`],
      summary: ""
    };
  }

  const known = [...existingMaterials];
  const importedRows = [];
  const errors = [];
  let skippedDuplicates = 0;

  for (let r = 1; r < rows.length; r += 1) {
    const cols = rows[r];
    const rowNum = r + 1;
    const material = String(cols[matIdx] || "").trim();
    const rawQty = Number(String(cols[qtyIdx] || "").replace(/[^0-9.-]/g, ""));
    const deliveryDate = normalizeIsoDate(cols[dateIdx]);
    const rawPrice = Number(String(cols[priceIdx] || "").replace(/[^0-9.-]/g, ""));
    const unit = unitIdx !== -1 ? String(cols[unitIdx] || "kg").trim() || "kg" : "kg";
    const supplierName = supIdx !== -1 ? String(cols[supIdx] || "").trim() : "";

    const rowErrors = [];
    if (!material) rowErrors.push("Material is blank");
    if (!Number.isFinite(rawQty) || rawQty <= 0) rowErrors.push("Quantity must be > 0");
    if (!deliveryDate) rowErrors.push("Invalid Delivery Date");
    if (!Number.isFinite(rawPrice) || rawPrice < 0) rowErrors.push("Invalid Net Price");

    if (rowErrors.length > 0) {
      errors.push(`Row ${rowNum}: ${rowErrors.join(", ")}.`);
      continue;
    }

    const isDup = known.some(
      (m) =>
        m.material.trim().toLowerCase() === material.toLowerCase() &&
        m.deliveryDate === deliveryDate &&
        Number(m.quantity) === Number(rawQty.toFixed(2)) &&
        Math.round(Number(m.netPricePkr)) === Math.round(rawPrice)
    );
    if (isDup) {
      skippedDuplicates += 1;
      continue;
    }

    const entry = {
      id: `mat-csv-${Date.now()}-${r}`,
      material,
      quantity: Number(rawQty.toFixed(2)),
      unit,
      deliveryDate,
      netPricePkr: Math.round(rawPrice),
      supplierName: supplierName || "CSV Imported",
      source: "csv",
      createdAt: new Date().toISOString()
    };
    known.push(entry);
    importedRows.push(entry);
  }

  return {
    ok: importedRows.length > 0 || (errors.length === 0 && skippedDuplicates > 0),
    importedRows,
    skippedDuplicates,
    errors,
    summary: `Imported ${importedRows.length} material record(s)${skippedDuplicates > 0 ? `, skipped ${skippedDuplicates} duplicate(s)` : ""}.`
  };
}

// ---------------------------------------------------------------------------
// MODULE 6: Inventory - Batch & Expiry Management (FEFO / FIFO + Depletion Alert)
// ---------------------------------------------------------------------------
export function getBatchLifecycleStatus(batch, todayIso = new Date().toISOString()) {
  const todayStr = String(todayIso).slice(0, 10);
  if (batch?.qualityStatus === "Quarantined") return "Quarantined";
  const rem = Number(batch?.remainingQuantity) || 0;
  if (rem <= 0) return "Depleted";
  const exp = String(batch?.expiryDate || "").slice(0, 10);
  if (exp && exp < todayStr) return "Expired";
  if (batch?.qualityStatus === "Near Expiry" || batch?.qualityStatus === "Expiring Soon") {
    return "Expiring Soon";
  }
  if (exp) {
    const daysLeft = Math.floor((Date.parse(exp) - Date.parse(todayStr)) / 86400000);
    if (daysLeft <= 21) return "Expiring Soon";
  }
  return "Available";
}

export function getPriorityBatchIdsByMode(batches = [], mode = "FEFO", todayIso = new Date().toISOString()) {
  const byMaterial = new Map();
  for (const b of batches) {
    const status = getBatchLifecycleStatus(b, todayIso);
    if (status === "Depleted" || status === "Expired" || status === "Quarantined") continue;
    const list = byMaterial.get(b.inventoryItemId) || [];
    list.push(b);
    byMaterial.set(b.inventoryItemId, list);
  }

  const priorityIds = new Set();
  for (const list of byMaterial.values()) {
    list.sort((a, b) => {
      if (mode === "FIFO") {
        const recCmp = String(a.receivedDate || "").localeCompare(String(b.receivedDate || ""));
        if (recCmp !== 0) return recCmp;
      }
      const expCmp = String(a.expiryDate || "").localeCompare(String(b.expiryDate || ""));
      if (expCmp !== 0) return expCmp;
      return String(a.batchNumber || "").localeCompare(String(b.batchNumber || ""));
    });
    if (list[0]) priorityIds.add(list[0].id);
  }
  return priorityIds;
}

export function consumeInventoryBatches({
  batches = [],
  inventory = [],
  suppliers = [],
  existingNotifications = [],
  processedTxIds = [],
  inventoryItemId,
  quantity,
  mode = "FEFO",
  overrideBatchId = "",
  overrideReason = "",
  allowExpiredException = false,
  allowPartial = false,
  transactionId,
  actorName = "Admin",
  source = "Manual Consumption",
  integrationStatus = {},
  nowIso = new Date().toISOString()
}) {
  const txId = String(transactionId || `tx-${Date.now()}-${Math.floor(Math.random() * 10000)}`);
  if (processedTxIds.includes(txId)) {
    return {
      ok: false,
      duplicateTransaction: true,
      error: "Duplicate stock deduction transaction prevented (idempotency guard)."
    };
  }

  const qty = Number(quantity);
  if (!inventoryItemId) {
    return { ok: false, error: "Select a material/product to consume." };
  }
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, error: "Consumption quantity must be greater than 0." };
  }

  const invItem = inventory.find((i) => i.id === inventoryItemId);
  const materialName = invItem?.name || batches.find((b) => b.inventoryItemId === inventoryItemId)?.materialName || inventoryItemId;
  const unit = invItem?.unit || batches.find((b) => b.inventoryItemId === inventoryItemId)?.unit || "units";

  const isOverride = Boolean(overrideBatchId);
  if (isOverride && String(overrideReason || "").trim().length < 3) {
    return {
      ok: false,
      error: "Authorized FEFO/FIFO override requires a recorded reason (min 3 characters)."
    };
  }

  const todayStr = String(nowIso).slice(0, 10);
  const isBatchEligible = (b) => {
    if (b.inventoryItemId !== inventoryItemId) return false;
    if ((Number(b.remainingQuantity) || 0) <= 0) return false;
    if (b.qualityStatus === "Quarantined") return false;
    const isExpired = Boolean(b.expiryDate) && String(b.expiryDate).slice(0, 10) < todayStr;
    if (isExpired && !allowExpiredException) return false;
    return true;
  };

  let orderedBatches = batches.filter(isBatchEligible).sort((a, b) => {
    if (mode === "FIFO") {
      const recCmp = String(a.receivedDate || "").localeCompare(String(b.receivedDate || ""));
      if (recCmp !== 0) return recCmp;
    }
    const expCmp = String(a.expiryDate || "").localeCompare(String(b.expiryDate || ""));
    if (expCmp !== 0) return expCmp;
    return String(a.batchNumber || "").localeCompare(String(b.batchNumber || ""));
  });

  if (isOverride) {
    const target = batches.find((b) => b.id === overrideBatchId);
    if (!target || target.inventoryItemId !== inventoryItemId) {
      return { ok: false, error: "Selected override batch does not belong to this material." };
    }
    if (target.qualityStatus === "Quarantined") {
      return { ok: false, error: `Batch ${target.batchNumber} is Quarantined and cannot be consumed.` };
    }
    if ((Number(target.remainingQuantity) || 0) <= 0) {
      return { ok: false, error: `Batch ${target.batchNumber} is already Depleted (0 remaining).` };
    }
    const isExpired = Boolean(target.expiryDate) && String(target.expiryDate).slice(0, 10) < todayStr;
    if (isExpired && !allowExpiredException) {
      return { ok: false, error: `Batch ${target.batchNumber} is Expired (${target.expiryDate}). Enable authorized expired-stock exception to override.` };
    }
    orderedBatches = [target, ...orderedBatches.filter((b) => b.id !== target.id)];
  }

  const totalEligibleQty = orderedBatches.reduce((s, b) => s + (Number(b.remainingQuantity) || 0), 0);
  if (totalEligibleQty <= 0) {
    return {
      ok: false,
      error: `No valid non-expired stock available for ${materialName}.`
    };
  }
  if (!allowPartial && qty > totalEligibleQty + 1e-6) {
    return {
      ok: false,
      error: `Requested ${qty} ${unit} exceeds available valid batch stock (${Number(totalEligibleQty.toFixed(2))} ${unit}). Expired/quarantined batches are excluded.`
    };
  }

  let remainingToDeduct = Math.min(qty, totalEligibleQty);
  const deductionsByBatchId = new Map();
  const newLogs = [];
  const newNotifications = [];
  const depletedBatches = [];

  for (const batch of orderedBatches) {
    if (remainingToDeduct <= 0) break;
    const avail = Number(batch.remainingQuantity) || 0;
    const take = Number(Math.min(avail, remainingToDeduct).toFixed(4));
    if (take <= 0) continue;
    const nextRemaining = Math.max(0, Number((avail - take).toFixed(2)));
    deductionsByBatchId.set(batch.id, { take, nextRemaining });
    remainingToDeduct = Number((remainingToDeduct - take).toFixed(4));

    newLogs.push({
      id: `bclog-${Date.now()}-${batch.id}-${newLogs.length}`,
      transactionId: txId,
      timestamp: nowIso,
      inventoryItemId,
      materialName: batch.materialName || materialName,
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      quantityDeducted: Number(take.toFixed(2)),
      unit: batch.unit || unit,
      remainingAfter: nextRemaining,
      mode: isOverride && batch.id === overrideBatchId ? "Override" : mode,
      overrideReason: isOverride && batch.id === overrideBatchId ? String(overrideReason).trim() : "",
      actorName,
      source
    });

    if (avail > 0 && nextRemaining === 0) {
      depletedBatches.push(batch);
      const alreadyNotified = existingNotifications.some((n) => n.batchId === batch.id);
      if (!alreadyNotified) {
        const sup =
          suppliers.find((s) => s.id === batch.supplierId) ||
          suppliers.find((s) => s.id === invItem?.supplierId) ||
          suppliers.find((s) => s.name === batch.supplierName);
        const supplierName = sup?.name || batch.supplierName || invItem?.supplierName || "Assigned Supplier";
        const supplierPhone = sup?.whatsappNumber || sup?.phoneNumber || "N/A";
        const supplierEmail = sup?.email || "N/A";
        const hasLiveChannel = Boolean(integrationStatus?.whatsappLive || integrationStatus?.emailLive);
        const channel = integrationStatus?.whatsappLive
          ? "WhatsApp Business API"
          : integrationStatus?.emailLive
            ? "Email (SMTP)"
            : "WhatsApp / Email (Mock — Not Configured)";
        const deliveryStatus = hasLiveChannel
          ? "Sent"
          : "Pending (Mock — External WhatsApp/SMTP not configured)";

        newNotifications.push({
          id: `supnot-${Date.now()}-${batch.id}`,
          batchId: batch.id,
          batchNumber: batch.batchNumber,
          inventoryItemId,
          materialName: batch.materialName || materialName,
          supplierId: sup?.id || batch.supplierId || "",
          supplierName,
          supplierPhone,
          supplierEmail,
          remainingQuantity: 0,
          depletionStatus: "Depleted",
          notifiedAt: nowIso,
          deliveryStatus,
          channel,
          message: `Restock Alert: Batch ${batch.batchNumber} of ${batch.materialName || materialName} has reached 0 ${batch.unit || unit} (Depleted). Please prepare next replenishment delivery.`
        });
      }
    }
  }

  const totalDeducted = Number(
    Array.from(deductionsByBatchId.values())
      .reduce((s, d) => s + d.take, 0)
      .toFixed(2)
  );

  const nextBatches = batches.map((b) => {
    const info = deductionsByBatchId.get(b.id);
    if (!info) return b;
    return {
      ...b,
      remainingQuantity: info.nextRemaining,
      qualityStatus: info.nextRemaining === 0 ? "Depleted" : b.qualityStatus
    };
  });

  const nextInventory = inventory.map((i) => {
    if (i.id !== inventoryItemId) return i;
    return {
      ...i,
      currentStock: Math.max(0, Number((i.currentStock - totalDeducted).toFixed(2))),
      lastUpdated: nowIso
    };
  });

  return {
    ok: true,
    transactionId: txId,
    totalDeducted,
    nextBatches,
    nextInventory,
    newLogs,
    newNotifications,
    depletedBatches,
    nextProcessedTxIds: [...processedTxIds.slice(-199), txId]
  };
}

// ---------------------------------------------------------------------------
// MODULE 7: Date-Range MRP Planner - Item-Wise Sales Analysis
// ---------------------------------------------------------------------------
export function calculateItemWiseSalesAnalysis({
  orders = [],
  menu = [],
  menuItemId,
  startDate,
  endDate
}) {
  if (!startDate || !endDate) {
    return { ok: false, error: "Both Start Date and End Date are required." };
  }
  const sMs = Date.parse(startDate);
  const eMs = Date.parse(endDate);
  if (Number.isNaN(sMs) || Number.isNaN(eMs)) {
    return { ok: false, error: "Enter valid Start and End dates." };
  }
  if (startDate > endDate) {
    return { ok: false, error: "Start Date cannot be after End Date." };
  }
  if (!menuItemId) {
    return { ok: false, error: "Select a restaurant menu item to analyze." };
  }

  const menuItem = menu.find((m) => m.id === menuItemId);
  if (!menuItem) {
    return { ok: false, error: "Selected menu item was not found." };
  }

  let totalQuantitySold = 0;
  let grossSalesPkr = 0;
  let discountsAppliedPkr = 0;
  let taxesPkr = 0;
  const orderBreakdown = [];

  for (const order of orders) {
    if (!order || order.status === "Cancelled") continue;
    const orderDate = String(order.createdAt || "").slice(0, 10);
    if (!orderDate || orderDate < startDate || orderDate > endDate) continue;

    const allLines = Array.isArray(order.items) ? order.items : [];
    const matchingLines = allLines.filter(
      (line) =>
        line.menuItemId === menuItemId ||
        (line.name && line.name.trim().toLowerCase() === menuItem.name.trim().toLowerCase())
    );
    if (matchingLines.length === 0) continue;

    const orderAllLinesGross = allLines.reduce(
      (sum, l) => sum + (Number(l.pricePkr) || 0) * (Number(l.quantity) || 0),
      0
    );
    const itemQtyInOrder = matchingLines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
    const itemGrossInOrder = matchingLines.reduce(
      (sum, l) => sum + (Number(l.pricePkr) || 0) * (Number(l.quantity) || 0),
      0
    );
    const shareRatio = orderAllLinesGross > 0 ? itemGrossInOrder / orderAllLinesGross : 1;

    const orderDiscount = Number(order.discountPkr) || 0;
    const orderTax = Number(order.taxPkr) || 0;

    const allocatedDiscount = Math.round(orderDiscount * shareRatio);
    const allocatedTax = Math.round(orderTax * shareRatio);
    const itemNetSales = Math.max(0, Math.round(itemGrossInOrder - allocatedDiscount));

    totalQuantitySold += itemQtyInOrder;
    grossSalesPkr += Math.round(itemGrossInOrder);
    discountsAppliedPkr += allocatedDiscount;
    taxesPkr += allocatedTax;

    orderBreakdown.push({
      orderId: order.id,
      orderNumber: order.orderNumber,
      date: orderDate,
      customerName: order.customerName || "Walk-in Customer",
      channel: order.source || "POS",
      status: order.status,
      quantity: itemQtyInOrder,
      unitPricePkr: itemQtyInOrder > 0 ? Math.round(itemGrossInOrder / itemQtyInOrder) : menuItem.pricePkr,
      grossSalesPkr: Math.round(itemGrossInOrder),
      discountPkr: allocatedDiscount,
      taxPkr: allocatedTax,
      netSalesPkr: itemNetSales,
      totalRevenuePkr: itemNetSales + allocatedTax
    });
  }

  const netSalesPkr = Math.max(0, grossSalesPkr - discountsAppliedPkr);
  const totalSalesRevenuePkr = netSalesPkr + taxesPkr;
  const totalOrders = orderBreakdown.length;
  const averageSellingPricePkr =
    totalQuantitySold > 0 ? Math.round(grossSalesPkr / totalQuantitySold) : 0;

  return {
    ok: true,
    hasSales: totalQuantitySold > 0,
    startDate,
    endDate,
    menuItemId: menuItem.id,
    selectedItemName: menuItem.name,
    category: menuItem.category,
    unitSellingPricePkr: menuItem.pricePkr,
    totalQuantitySold,
    totalOrders,
    averageSellingPricePkr,
    grossSalesPkr,
    discountsAppliedPkr,
    taxesPkr,
    netSalesPkr,
    totalSalesRevenuePkr,
    orderBreakdown
  };
}

// ---------------------------------------------------------------------------
// MODULE 8 & 9: All Sales Order -> Create Linked Sales Invoice
// ---------------------------------------------------------------------------
export function createLinkedSalesInvoiceFromOrder(
  order,
  existingSalesInvoices = [],
  taxRatePct = 16,
  nowIso = new Date().toISOString()
) {
  if (!order) {
    return { ok: false, duplicate: false, error: "Sales order not found.", invoice: null };
  }
  if (order.status === "Cancelled") {
    return { ok: false, duplicate: false, error: "Cannot generate an invoice for a cancelled order.", invoice: null };
  }

  const existing = existingSalesInvoices.find(
    (inv) =>
      (inv.orderId && inv.orderId === order.id) ||
      (inv.orderNumber && inv.orderNumber === order.orderNumber)
  );
  if (existing) {
    return {
      ok: false,
      duplicate: true,
      existingInvoice: existing,
      error: `Invoice ${existing.invoiceNumber} already exists for order ${order.orderNumber}.`,
      invoice: null
    };
  }

  const items = (Array.isArray(order.items) ? order.items : []).map((it) => ({
    menuItemId: it.menuItemId || "",
    name: it.name || "Menu Item",
    quantity: Number(it.quantity) || 1,
    pricePkr: Number(it.pricePkr) || 0
  }));

  const computedSubtotal = items.reduce((s, it) => s + it.pricePkr * it.quantity, 0);
  const subtotalPkr = Number.isFinite(Number(order.subtotalPkr)) && Number(order.subtotalPkr) > 0
    ? Math.round(Number(order.subtotalPkr))
    : Math.round(computedSubtotal);
  const discountPkr = Math.max(0, Math.round(Number(order.discountPkr) || 0));
  const deliveryFeePkr = Math.max(0, Math.round(Number(order.deliveryFeePkr) || 0));
  const netBeforeTax = Math.max(0, subtotalPkr - discountPkr);
  const taxPkr = Number.isFinite(Number(order.taxPkr))
    ? Math.round(Number(order.taxPkr))
    : Math.round((netBeforeTax * Math.max(0, taxRatePct)) / 100);
  const totalPkr = Number.isFinite(Number(order.totalPkr)) && Number(order.totalPkr) > 0
    ? Math.round(Number(order.totalPkr))
    : Math.max(0, netBeforeTax + taxPkr + deliveryFeePkr);

  const isCodPending =
    order.paymentMethod === "Cash on Delivery" && order.status !== "Delivered";
  const paidPkr = isCodPending ? 0 : totalPkr;
  const status = paidPkr >= totalPkr ? "Paid" : paidPkr > 0 ? "Partial" : "Unpaid";

  const orderDigits = String(order.orderNumber || "").replace(/[^0-9]/g, "") || Date.now().toString().slice(-4);
  const invoiceNumber = `INV-${orderDigits}`;

  const invoice = {
    id: `sinv-${Date.now()}-${orderDigits}`,
    invoiceNumber,
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName || "Walk-in Customer",
    customerContact: order.whatsappNumber || order.phoneNumber || "N/A",
    deliveryAddress: order.deliveryAddress || (order.fulfillmentType === "Pickup" ? "Self Pickup" : "Counter / Dine-In"),
    channel: order.source || "POS",
    issuedAt: nowIso,
    invoiceDate: String(nowIso).slice(0, 10),
    items,
    subtotalPkr,
    discountPkr,
    taxPkr,
    deliveryFeePkr,
    totalPkr,
    paidPkr,
    paymentMethod: order.paymentMethod || "Cash",
    status
  };

  return { ok: true, duplicate: false, error: null, invoice };
}

// ---------------------------------------------------------------------------
// MODULE 13: Post-Delivery Inventory Deduction & Backup Stock Supplier Alert
// ---------------------------------------------------------------------------
export function buildOrderDeductionPopupPayload({
  order,
  deductedItems = [],
  modifierDeductions = [],
  inventory = [],
  suppliers = [],
  menu = [],
  supplierMappings = [],
  nowIso = new Date().toISOString()
}) {
  if (!order) return null;

  const invById = new Map(inventory.map((i) => [i.id, i]));
  const supById = new Map(suppliers.map((s) => [s.id, s]));
  const menuById = new Map(menu.map((m) => [m.id, m]));

  const deductedMap = new Map();
  const addDeduction = (inventoryItemId, amount, fallbackMeta = {}) => {
    const qty = Number(amount);
    if (!inventoryItemId || !Number.isFinite(qty) || qty <= 0) return;
    const prev = deductedMap.get(inventoryItemId);
    if (prev) {
      prev.deductedAmount = Number((prev.deductedAmount + qty).toFixed(3));
    } else {
      deductedMap.set(inventoryItemId, {
        inventoryItemId,
        deductedAmount: Number(qty.toFixed(3)),
        fallbackMeta
      });
    }
  };

  if (Array.isArray(deductedItems) && deductedItems.length > 0) {
    for (const d of deductedItems) {
      addDeduction(d.id || d.inventoryItemId, d.amount ?? d.deductedAmount, d);
    }
    for (const m of modifierDeductions || []) {
      addDeduction(m.id || m.inventoryItemId, m.amount ?? m.deductedAmount, m);
    }
  } else {
    // Reconstruct recipe deductions for already-delivered orders inspected from All Sales Orders
    for (const line of order.items || []) {
      const lineQty = Number(line.quantity) || 0;
      if (lineQty <= 0) continue;
      const menuItem =
        menuById.get(line.menuItemId) ||
        menu.find(
          (m) =>
            m.name &&
            line.name &&
            m.name.trim().toLowerCase() === line.name.trim().toLowerCase()
        );
      if (menuItem && Array.isArray(menuItem.recipe)) {
        for (const req of menuItem.recipe) {
          addDeduction(req.inventoryItemId, (Number(req.quantity) || 0) * lineQty);
        }
      }
      for (const mod of line.modifiers || []) {
        if (mod.inventoryItemId && Number(mod.deductQty) > 0) {
          addDeduction(mod.inventoryItemId, Number(mod.deductQty) * lineQty);
        }
      }
    }
  }

  const orderMenuItemIds = new Set((order.items || []).map((i) => i.menuItemId).filter(Boolean));

  const resolveSupplier = (invItem) => {
    if (!invItem) return null;
    const preferredMap = (supplierMappings || []).find(
      (m) => m.inventoryItemId === invItem.id && m.preferred && supById.has(m.supplierId)
    );
    if (preferredMap) return supById.get(preferredMap.supplierId);

    const anyMap = (supplierMappings || []).find(
      (m) => m.inventoryItemId === invItem.id && supById.has(m.supplierId)
    );
    if (anyMap) return supById.get(anyMap.supplierId);

    if (invItem.supplierId && supById.has(invItem.supplierId)) {
      return supById.get(invItem.supplierId);
    }
    if (invItem.supplierName) {
      const byName = suppliers.find(
        (s) => s.name.trim().toLowerCase() === invItem.supplierName.trim().toLowerCase()
      );
      if (byName) return byName;
    }
    return {
      id: invItem.supplierId || "",
      name: invItem.supplierName || "Assigned Supplier",
      contactPerson: "Supplier Desk",
      phoneNumber: "",
      whatsappNumber: "",
      category: "General Supplies"
    };
  };

  const computeEstimatedServingsLeft = (inventoryItemId, remainingStock) => {
    const usagesInOrder = [];
    const usagesAnywhere = [];
    for (const m of menu) {
      for (const req of m.recipe || []) {
        if (req.inventoryItemId === inventoryItemId && Number(req.quantity) > 0) {
          const servings = Math.floor(remainingStock / Number(req.quantity));
          usagesAnywhere.push(servings);
          if (orderMenuItemIds.has(m.id)) {
            usagesInOrder.push(servings);
          }
        }
      }
    }
    const pool = usagesInOrder.length > 0 ? usagesInOrder : usagesAnywhere;
    if (pool.length === 0) return Math.max(0, Math.floor(remainingStock));
    return Math.max(0, Math.min(...pool));
  };

  const materials = [];
  for (const { inventoryItemId, deductedAmount, fallbackMeta } of deductedMap.values()) {
    const inv = invById.get(inventoryItemId);
    const remainingStock = Number(
      Math.max(0, inv?.currentStock ?? fallbackMeta?.newStock ?? 0).toFixed(2)
    );
    const unit = inv?.unit || fallbackMeta?.unit || "units";
    const reorderLevel = Number(inv?.reorderLevel ?? 10);
    const reorderQuantity = Number(inv?.reorderQuantity ?? 20);
    const estimatedServingsLeft = computeEstimatedServingsLeft(inventoryItemId, remainingStock);
    const isOutOfStock = remainingStock <= 0;
    const isLowBackup =
      isOutOfStock ||
      remainingStock <= reorderLevel ||
      remainingStock <= 10 ||
      estimatedServingsLeft <= 10;
    const supplier = resolveSupplier(inv);

    materials.push({
      inventoryItemId,
      sku: inv?.sku || inventoryItemId.toUpperCase(),
      name: inv?.name || fallbackMeta?.name || inventoryItemId,
      unit,
      deductedAmount: Number(deductedAmount.toFixed(2)),
      remainingStock,
      reorderLevel,
      reorderQuantity,
      estimatedServingsLeft,
      isOutOfStock,
      isLowBackup,
      inventoryItem: inv || {
        id: inventoryItemId,
        sku: inventoryItemId,
        name: fallbackMeta?.name || inventoryItemId,
        currentStock: remainingStock,
        unit,
        reorderLevel,
        reorderQuantity
      },
      supplier
    });
  }

  // Surface out-of-stock and low-backup materials first so staff act immediately
  materials.sort((a, b) => {
    if (a.isOutOfStock !== b.isOutOfStock) return a.isOutOfStock ? -1 : 1;
    if (a.isLowBackup !== b.isLowBackup) return a.isLowBackup ? -1 : 1;
    return a.estimatedServingsLeft - b.estimatedServingsLeft;
  });

  const itemsSummary = (order.items || [])
    .map((it) => `${it.quantity}× ${it.name}`)
    .join(", ");

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName || "Walk-in Customer",
    channel: order.source || "POS",
    itemsSummary,
    deliveredAt: nowIso,
    totalDeductedMaterials: materials.length,
    lowBackupCount: materials.filter((m) => m.isLowBackup).length,
    outOfStockCount: materials.filter((m) => m.isOutOfStock).length,
    materials
  };
}

