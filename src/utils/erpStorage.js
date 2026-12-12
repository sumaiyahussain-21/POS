import { INITIAL_ERP_STATE } from "../data/erpSeedData.js";
const ERP_STORAGE_KEY = "biteflow_erp_v4";

function cloneInitialErp() {
  return structuredClone(INITIAL_ERP_STATE);
}

function hydrateErpState(parsed) {
  const base = cloneInitialErp();
  if (!parsed || typeof parsed !== "object") return base;
  return {
    ...base,
    ...parsed,
    planningMeta: { ...base.planningMeta, ...(parsed.planningMeta || {}) },
    loyaltySettings: { ...base.loyaltySettings, ...(parsed.loyaltySettings || {}) },
    autoPoConfig: { ...base.autoPoConfig, ...(parsed.autoPoConfig || {}) },
    rolePermissions: { ...base.rolePermissions, ...(parsed.rolePermissions || {}) },
    systemSettings: {
      ...base.systemSettings,
      ...(parsed.systemSettings || {}),
      receiptPrinter: { ...base.systemSettings.receiptPrinter, ...(parsed.systemSettings?.receiptPrinter || {}) },
      kitchenPrinter: { ...base.systemSettings.kitchenPrinter, ...(parsed.systemSettings?.kitchenPrinter || {}) }
    },
    uomRules: Array.isArray(parsed.uomRules) ? parsed.uomRules : base.uomRules,
    subAssemblies: Array.isArray(parsed.subAssemblies) ? parsed.subAssemblies : base.subAssemblies,
    modifiers: Array.isArray(parsed.modifiers) ? parsed.modifiers : base.modifiers,
    webMenuHiddenIds: Array.isArray(parsed.webMenuHiddenIds) ? parsed.webMenuHiddenIds : base.webMenuHiddenIds,
    deliveryZones: Array.isArray(parsed.deliveryZones) ? parsed.deliveryZones : base.deliveryZones,
    pickupSlots: Array.isArray(parsed.pickupSlots) ? parsed.pickupSlots : base.pickupSlots,
    promoCodes: Array.isArray(parsed.promoCodes) ? parsed.promoCodes : base.promoCodes,
    supplierMappings: Array.isArray(parsed.supplierMappings) ? parsed.supplierMappings : base.supplierMappings,
    salesInvoices: Array.isArray(parsed.salesInvoices) ? parsed.salesInvoices : base.salesInvoices,
    shifts: Array.isArray(parsed.shifts) ? parsed.shifts : base.shifts,
    pettyCashEntries: Array.isArray(parsed.pettyCashEntries) ? parsed.pettyCashEntries : base.pettyCashEntries,
    stockTakes: Array.isArray(parsed.stockTakes) ? parsed.stockTakes : base.stockTakes,
    dismissedAlertIds: Array.isArray(parsed.dismissedAlertIds) ? parsed.dismissedAlertIds : base.dismissedAlertIds,
    aiCampaigns: Array.isArray(parsed.aiCampaigns) ? parsed.aiCampaigns : base.aiCampaigns,
    aiRndDrafts: Array.isArray(parsed.aiRndDrafts) ? parsed.aiRndDrafts : base.aiRndDrafts,
    batchRotationConfig: { ...base.batchRotationConfig, ...(parsed.batchRotationConfig || {}) },
    batchConsumptionLogs: Array.isArray(parsed.batchConsumptionLogs) ? parsed.batchConsumptionLogs : base.batchConsumptionLogs,
    supplierNotifications: Array.isArray(parsed.supplierNotifications) ? parsed.supplierNotifications : base.supplierNotifications,
    processedBatchTxIds: Array.isArray(parsed.processedBatchTxIds) ? parsed.processedBatchTxIds : base.processedBatchTxIds,
    materialEntries: Array.isArray(parsed.materialEntries) ? parsed.materialEntries : base.materialEntries,
    customers: Array.isArray(parsed.customers) ? parsed.customers : base.customers,
    fgInventory: { ...base.fgInventory, ...(parsed.fgInventory || {}) },
    fgProductionPlans: Array.isArray(parsed.fgProductionPlans) && parsed.fgProductionPlans.length > 0 ? parsed.fgProductionPlans : base.fgProductionPlans,
    mrpDraftPos: Array.isArray(parsed.mrpDraftPos) ? parsed.mrpDraftPos : base.mrpDraftPos,
    mrpRunHistory: Array.isArray(parsed.mrpRunHistory) ? parsed.mrpRunHistory : base.mrpRunHistory
  };
}

function loadErpState() {
  if (typeof window === "undefined") {
    return cloneInitialErp();
  }
  try {
    const raw = window.localStorage.getItem(ERP_STORAGE_KEY);
    if (!raw) return cloneInitialErp();
    const parsed = JSON.parse(raw);
    return hydrateErpState(parsed);
  } catch {
    return cloneInitialErp();
  }
}

function saveErpState(state) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ERP_STORAGE_KEY, JSON.stringify(state));
  } catch {
  }
}

function resetErpState() {
  const fresh = cloneInitialErp();
  saveErpState(fresh);
  return fresh;
}

export {
  hydrateErpState,
  loadErpState,
  resetErpState,
  saveErpState
};
