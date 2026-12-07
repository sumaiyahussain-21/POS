import { createInitialState } from "../data/seedData.js";
const STORAGE_KEY = "biteflow_burgers_rms_v3";
function loadBiteFlowState() {
  if (typeof window === "undefined") {
    return createInitialState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialState();
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.menu) || !Array.isArray(parsed.orders) || !Array.isArray(parsed.inventory) || !Array.isArray(parsed.purchases) || !Array.isArray(parsed.suppliers)) {
      return createInitialState();
    }
    return {
      menu: parsed.menu,
      orders: parsed.orders,
      inventory: parsed.inventory,
      purchases: parsed.purchases,
      wastageLogs: Array.isArray(parsed.wastageLogs) ? parsed.wastageLogs : [],
      suppliers: parsed.suppliers,
      adminUser: parsed.adminUser ?? {
        name: "Ahmed Raza",
        email: "admin@biteflow.pk",
        role: "Kitchen Manager"
      }
    };
  } catch {
    return createInitialState();
  }
}
function saveBiteFlowState(state) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
  }
}
function resetBiteFlowState() {
  const fresh = createInitialState();
  saveBiteFlowState(fresh);
  return fresh;
}
export {
  loadBiteFlowState,
  resetBiteFlowState,
  saveBiteFlowState
};
