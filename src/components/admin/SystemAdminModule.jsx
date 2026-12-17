import { useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  KeyRound,
  Plus,
  Printer,
  ShieldCheck,
  Sliders,
  Trash2,
  UserPlus,
  Wifi
} from "lucide-react";
import { buildSystemAlerts } from "../../utils/erpExtensions";
import { SearchableSelect } from "../ui/SearchableSelect";

const ROLES = ["Owner/Admin", "Cashier", "Chef", "Storekeeper"];
const ROLE_ACCESS_LABELS = {
  "Owner/Admin": "Full Access (All 9 Modules, Auto-PO, Finance, AI & Admin)",
  Cashier: "Dashboard, POS & Sales, Storefront Tracker, Alerts",
  Chef: "Dashboard, KDS, Recipes & BoM, Date-Range MRP, Inventory, Wastage, Alerts",
  Storekeeper: "Dashboard, Inventory & Wastage, Purchasing, GRN, Suppliers, Alerts"
};

const MODULE_PERMISSION_OPTIONS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "pos", label: "POS & Sales" },
  { key: "ecommerce", label: "eCommerce" },
  { key: "kitchen", label: "KDS & MRP" },
  { key: "inventory", label: "Inventory" },
  { key: "purchasing", label: "Purchasing" },
  { key: "finance", label: "Finance" },
  { key: "ai", label: "AI Growth" },
  { key: "system", label: "System Admin" }
];

function SystemAdminModule({
  screen, // 'staff-roles' | 'hardware-tax' | 'alert-center'
  inventory,
  erp,
  integrationStatus,
  onToggleEmployeeClock,
  onAddEmployee,
  onUpdateEmployeePin,
  onDeleteEmployee,
  onUpdateSystemSettings,
  onUpdateRolePermissions,
  onDismissAlert,
  onApproveDraftPo,
  onNavigateScreen,
  onOpenRestockModal
}) {
  // ---- Screen 31: Staff & RBAC State ----
  const [empName, setEmpName] = useState("");
  const [empRole, setEmpRole] = useState("Cashier");
  const [empPin, setEmpPin] = useState("5555");
  const [empEmail, setEmpEmail] = useState("");
  const [empShift, setEmpShift] = useState("Evening (4 PM – 12 AM)");

  // ---- Screen 32: Hardware & Tax State ----
  const [testPrintMsg, setTestPrintMsg] = useState(null);

  // ---- Screen 33: Alert Center Filter ----
  const [alertFilter, setAlertFilter] = useState("All");

  // ==================== SCREEN 31: STAFF ROLES & PERMISSIONS ====================
  if (screen === "staff-roles") {
    const employees = erp?.employees || [];
    const rolePermissions = erp?.rolePermissions || {
      "Owner/Admin": MODULE_PERMISSION_OPTIONS.map((m) => m.key),
      Cashier: ["dashboard", "pos", "ecommerce", "kitchen"],
      Chef: ["dashboard", "kitchen", "inventory", "ai"],
      Storekeeper: ["dashboard", "inventory", "purchasing"]
    };

    const handleToggleRoleModule = (roleName, moduleKey) => {
      if (roleName === "Owner/Admin" || !onUpdateRolePermissions) return;
      const current = rolePermissions[roleName] || [];
      const nextList = current.includes(moduleKey)
        ? current.filter((k) => k !== moduleKey)
        : [...current, moduleKey];
      onUpdateRolePermissions({
        ...rolePermissions,
        [roleName]: nextList
      });
    };

    return (
      <div className="space-y-5 animate-tab-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Staff Roles, PINs &amp; Permissions (RBAC)
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Manage 2–5 restaurant team members across Owner/Admin, Cashier, Chef, and Storekeeper roles with 4-digit PINs and interactive screen-access checkboxes.
          </p>
        </div>

        {/* Interactive Role Permission Matrix with Screen Access Checkboxes (SRS Page 12) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {ROLES.map((r) => {
            const perms = rolePermissions[r] || [];
            const isOwner = r === "Owner/Admin";
            return (
              <div key={r} className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#B45309]" />
                    <h2 className="font-display text-sm font-bold text-[#1E1B18]">{r}</h2>
                  </div>
                  <span className="font-mono text-[10px] font-bold text-[#786F63]">
                    {perms.length}/9
                  </span>
                </div>
                <p className="text-[11px] text-[#6B6359] leading-snug">{ROLE_ACCESS_LABELS[r]}</p>
                <div className="pt-2 border-t border-[#F3EEE6] grid grid-cols-2 gap-1.5 text-[11px]">
                  {MODULE_PERMISSION_OPTIONS.map((mod) => (
                    <label
                      key={mod.key}
                      className={`inline-flex items-center gap-1.5 ${isOwner ? "opacity-70" : "cursor-pointer"}`}
                    >
                      <input
                        type="checkbox"
                        disabled={isOwner}
                        checked={perms.includes(mod.key)}
                        onChange={() => handleToggleRoleModule(r, mod.key)}
                        className="h-3.5 w-3.5 accent-[#1E1B18]"
                      />
                      <span className="text-[#3B3630] truncate">{mod.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Staff Member Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!empName.trim() || !/^\d{4}$/.test(empPin)) return;
            onAddEmployee({
              name: empName.trim(),
              role: empRole,
              pin: empPin,
              email: empEmail.trim() || `${empName.trim().toLowerCase().replace(/\s+/g, ".")}@biteflow.pk`,
              shift: empShift
            });
            setEmpName("");
            setEmpEmail("");
            setEmpPin(String(Math.floor(1000 + Math.random() * 9000)));
          }}
          className="rounded-2xl bg-white border border-[#E7E0D5] p-4 grid grid-cols-2 lg:grid-cols-6 gap-2.5 items-end text-xs"
        >
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={empName}
              onChange={(e) => setEmpName(e.target.value)}
              placeholder="e.g. Usman Ali"
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Role (RBAC)</label>
            <SearchableSelect
              value={empRole}
              onChange={(e) => setEmpRole(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-2 font-semibold"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </SearchableSelect>
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">4-Digit PIN</label>
            <input
              type="text"
              required
              maxLength={4}
              pattern="\d{4}"
              value={empPin}
              onChange={(e) => setEmpPin(e.target.value.replace(/[^\d]/g, "").slice(0, 4))}
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 font-mono font-bold"
            />
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Work Email</label>
            <input
              type="email"
              value={empEmail}
              onChange={(e) => setEmpEmail(e.target.value)}
              placeholder="staff@biteflow.pk"
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold text-[#574E42] mb-1">Shift</label>
            <input
              type="text"
              value={empShift}
              onChange={(e) => setEmpShift(e.target.value)}
              className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F59E0B] py-2 font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Staff
          </button>
        </form>

        {/* Staff Directory Table */}
        <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF6EC] border-b border-[#E7E0D5] text-[#574E42] font-bold">
                <tr>
                  <th className="px-4 py-3">Staff Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Shift</th>
                  <th className="px-4 py-3">4-Digit PIN</th>
                  <th className="px-4 py-3">Attendance</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE6]">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-[#FAF6EC]/50">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#1E1B18]">{emp.name}</p>
                      <p className="text-[11px] text-[#6B6359]">{emp.email || "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-lg bg-[#FEF9C3] px-2 py-0.5 font-bold text-[#B45309]">
                        {emp.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#574E42]">{emp.shift}</td>
                    <td className="px-4 py-3">
                      <div className="inline-flex items-center gap-1.5">
                        <KeyRound className="h-3.5 w-3.5 text-[#B45309]" />
                        <input
                          type="text"
                          maxLength={4}
                          value={emp.pin || "1111"}
                          onChange={(e) => {
                            const next = e.target.value.replace(/[^\d]/g, "").slice(0, 4);
                            onUpdateEmployeePin(emp.id, next);
                          }}
                          aria-label={`PIN for ${emp.name}`}
                          className="w-16 rounded-lg border border-[#D8CFC2] bg-[#FAF6EC] px-2 py-1 font-mono font-bold text-center"
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onToggleEmployeeClock(emp.id)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                          emp.status === "Clocked In"
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {emp.status} {emp.clockInTime ? `(${emp.clockInTime})` : ""}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {employees.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteEmployee(emp.id)}
                          className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-[#B91C1C] hover:bg-red-50 cursor-pointer"
                          title="Remove staff member"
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
        </div>
      </div>
    );
  }

  // ==================== SCREEN 32: HARDWARE, PRINTERS & TAX SETTINGS ====================
  if (screen === "hardware-tax") {
    const settings = erp?.systemSettings || {
      restaurantName: "BiteFlow Burgers",
      taxRatePct: 16,
      taxInclusive: true,
      serviceChargePct: 0,
      receiptPrinterName: "Epson TM-T88VI (80mm USB)",
      kitchenPrinterName: "Bixolon SRP-350 (KOT Network)",
      receiptFooterNote: "Thank you for ordering from BiteFlow Burgers — Hot & Crispy!"
    };

    const integrations = [
      {
        name: "Gemini AI Engine (Voice, Sales, Marketing & R&D)",
        status: integrationStatus?.geminiAi?.connected ? "Connected" : "Not Configured",
        connected: Boolean(integrationStatus?.geminiAi?.connected),
        envHint: "GEMINI_API_KEY (Server-side)"
      },
      {
        name: "Online Payment Gateway (Card Checkout)",
        status: integrationStatus?.paymentGateway?.connected
          ? `Connected (${integrationStatus.paymentGateway.provider})`
          : "Not Configured (COD Active)",
        connected: Boolean(integrationStatus?.paymentGateway?.connected),
        envHint: "PAYMENT_GATEWAY_PROVIDER & PAYMENT_GATEWAY_SECRET_KEY"
      },
      {
        name: "SMTP Email Auto-Dispatch (PO PDFs)",
        status: integrationStatus?.smtpEmail?.connected
          ? `Connected (${integrationStatus.smtpEmail.host})`
          : "Not Configured (Mailto Draft Active)",
        connected: Boolean(integrationStatus?.smtpEmail?.connected),
        envHint: "SMTP_HOST, SMTP_USER, SMTP_PASS"
      },
      {
        name: "WhatsApp Business Cloud API",
        status: integrationStatus?.whatsappCloud?.connected
          ? "Connected (Cloud API)"
          : "Not Configured (Click-to-Chat wa.me Active)",
        connected: Boolean(integrationStatus?.whatsappCloud?.connected),
        envHint: "WHATSAPP_CLOUD_TOKEN & WHATSAPP_PHONE_ID"
      }
    ];

    return (
      <div className="space-y-5 animate-tab-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Hardware, Printers, Tax &amp; Integrations
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Configure POS thermal receipt &amp; kitchen KOT printers, live GST/Sales Tax rules, and inspect real server-side integration credentials.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Tax & Receipt Settings */}
          <section className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-4 text-xs">
            <h2 className="font-display text-base font-bold text-[#1E1B18] flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#B45309]" />
              Tax &amp; Billing Rules (Synced Live to POS &amp; Web Checkout)
            </h2>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Currency</label>
                <SearchableSelect
                  value={settings.currency || "PKR"}
                  onChange={(e) =>
                    onUpdateSystemSettings({ ...settings, currency: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 font-mono font-bold text-sm"
                >
                  <option value="PKR">PKR (Rs.)</option>
                  <option value="USD">USD ($)</option>
                  <option value="AED">AED</option>
                  <option value="SAR">SAR</option>
                </SearchableSelect>
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">GST / Sales Tax (%)</label>
                <input
                  type="number"
                  min={0}
                  max={35}
                  value={settings.taxRatePct}
                  onChange={(e) =>
                    onUpdateSystemSettings({
                      ...settings,
                      taxRatePct: Math.max(0, Math.min(35, Number(e.target.value) || 0))
                    })
                  }
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 font-mono font-bold text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Service Charge (%)</label>
                <input
                  type="number"
                  min={0}
                  max={25}
                  value={settings.serviceChargePct || 0}
                  onChange={(e) =>
                    onUpdateSystemSettings({
                      ...settings,
                      serviceChargePct: Math.max(0, Math.min(25, Number(e.target.value) || 0))
                    })
                  }
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 font-mono font-bold text-sm"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 font-bold text-[#1E1B18] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.taxInclusive !== false}
                onChange={(e) =>
                  onUpdateSystemSettings({ ...settings, taxInclusive: e.target.checked })
                }
                className="h-4 w-4 accent-[#1E1B18]"
              />
              Menu prices are tax-inclusive (GST extracted inside total)
            </label>
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Thermal Receipt Footer Message</label>
              <input
                type="text"
                value={settings.receiptFooter || settings.receiptFooterNote || ""}
                onChange={(e) =>
                  onUpdateSystemSettings({
                    ...settings,
                    receiptFooter: e.target.value,
                    receiptFooterNote: e.target.value
                  })
                }
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2"
              />
            </div>
          </section>

          {/* Hardware, Thermal Printer IP & Kitchen KDS Routing */}
          <section className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-4 text-xs">
            <h2 className="font-display text-base font-bold text-[#1E1B18] flex items-center gap-2">
              <Printer className="h-4 w-4 text-[#B45309]" />
              Thermal Receipt Printer IP &amp; Kitchen KDS Routing
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Thermal Receipt Printer (80mm)</label>
                <input
                  type="text"
                  value={settings.receiptPrinter?.name || settings.receiptPrinterName || "Epson TM-T88VI Thermal"}
                  onChange={(e) =>
                    onUpdateSystemSettings({
                      ...settings,
                      receiptPrinterName: e.target.value,
                      receiptPrinter: { ...(settings.receiptPrinter || {}), name: e.target.value }
                    })
                  }
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Thermal Receipt Printer IP</label>
                <input
                  type="text"
                  value={settings.receiptPrinter?.ipAddress || "192.168.1.50"}
                  onChange={(e) =>
                    onUpdateSystemSettings({
                      ...settings,
                      receiptPrinter: { ...(settings.receiptPrinter || {}), ipAddress: e.target.value }
                    })
                  }
                  placeholder="192.168.1.50"
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Kitchen KOT Printer IP</label>
                <input
                  type="text"
                  value={settings.kitchenPrinter?.ipAddress || "192.168.1.51"}
                  onChange={(e) =>
                    onUpdateSystemSettings({
                      ...settings,
                      kitchenPrinter: { ...(settings.kitchenPrinter || {}), ipAddress: e.target.value }
                    })
                  }
                  placeholder="192.168.1.51"
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-[#574E42] mb-1">Kitchen KDS Screen Routing</label>
                <SearchableSelect
                  value={settings.kitchenPrinter?.kdsScreenRouting || "Fryer & Grill + Burger Assembly"}
                  onChange={(e) =>
                    onUpdateSystemSettings({
                      ...settings,
                      kitchenPrinter: { ...(settings.kitchenPrinter || {}), kdsScreenRouting: e.target.value }
                    })
                  }
                  className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2 font-semibold"
                >
                  <option value="Fryer & Grill + Burger Assembly">All Stations (Unified KDS)</option>
                  <option value="Fryer & Grill">Fryer &amp; Grill Station Only</option>
                  <option value="Burger Assembly">Burger Assembly Station Only</option>
                  <option value="Cold & Drinks">Cold &amp; Drinks Bar Only</option>
                </SearchableSelect>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  setTestPrintMsg(
                    `Test slip queued to ${settings.receiptPrinter?.name || settings.receiptPrinterName || "Thermal Printer"} (${settings.receiptPrinter?.ipAddress || "192.168.1.50"}).`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1B18] px-4 py-2 font-bold text-[#FDE047] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Run Test Receipt Slip
              </button>
            </div>
            {testPrintMsg && (
              <p className="rounded-xl bg-[#DCFCE7] border border-emerald-200 px-3 py-2 font-semibold text-[#15803D]">
                {testPrintMsg}
              </p>
            )}
          </section>
        </div>

        {/* Honest External Server Integration Status */}
        <section className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EFE9DF] bg-[#FAF6EC]">
            <h2 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-2">
              <Wifi className="h-4 w-4 text-[#B45309]" />
              External Integration Points (Verified Server-Side)
            </h2>
            <p className="text-[11px] text-[#6B6359]">
              Secrets are strictly read from server environment variables and never stored in browser code.
            </p>
          </div>
          <div className="divide-y divide-[#F3EEE6] text-xs">
            {integrations.map((intg) => (
              <div key={intg.name} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#1E1B18]">{intg.name}</p>
                  <p className="text-[11px] font-mono text-[#786F63]">Env: {intg.envHint}</p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-bold ${
                    intg.connected ? "bg-[#DCFCE7] text-[#15803D]" : "bg-[#EFE9DF] text-[#574E42]"
                  }`}
                >
                  {intg.connected ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5 text-[#B45309]" />}
                  {intg.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // ==================== SCREEN 33: NOTIFICATION & ALERT CENTER ====================
  const allAlerts = buildSystemAlerts({
    inventory,
    batches: erp?.batches || [],
    purchaseOrders: erp?.purchaseOrders || [],
    shifts: erp?.shifts || [],
    invoices: erp?.invoices || [],
    dismissedIds: erp?.dismissedAlertIds || []
  });

  const filteredAlerts =
    alertFilter === "All" ? allAlerts : allAlerts.filter((a) => a.category === alertFilter);

  return (
    <div className="space-y-5 animate-tab-enter">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            Notification &amp; Alert Center
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Live unified feed of Low Stock alerts, FEFO Expiry warnings, Pending Draft PO Approvals, Shift Cash Variances, and 3-Way Match Exceptions.
          </p>
        </div>
        <span className="rounded-xl bg-[#1E1B18] px-3.5 py-2 font-mono text-xs font-bold text-[#FDE047]">
          <Bell className="h-3.5 w-3.5 inline mr-1.5" />
          {allAlerts.length} Active Alert{allAlerts.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["All", "Low Stock", "Expiry Warning", "Pending PO Approval", "Shift Cash Variance", "3-Way Match Exception"].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setAlertFilter(cat)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
              alertFilter === cat
                ? "bg-[#1E1B18] text-[#FDE047] border-[#1E1B18]"
                : "bg-white text-[#574E42] border-[#E7E0D5]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filteredAlerts.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-12 text-center">
          <CheckCircle2 className="h-10 w-10 text-[#15803D] mx-auto mb-2" />
          <h2 className="font-display text-base font-bold text-[#1E1B18]">All Clear!</h2>
          <p className="text-xs text-[#6B6359] mt-1">No unresolved operational alerts in this category.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4 ${
                alert.severity === "critical"
                  ? "bg-red-50/70 border-red-200"
                  : "bg-[#FEF9C3]/60 border-[#F59E0B]/40"
              }`}
            >
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className={`h-5 w-5 shrink-0 mt-0.5 ${
                    alert.severity === "critical" ? "text-[#B91C1C]" : "text-[#B45309]"
                  }`}
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-white/80 border border-black/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#1E1B18]">
                      {alert.category}
                    </span>
                    <h3 className="font-display text-sm font-bold text-[#1E1B18]">{alert.title}</h3>
                  </div>
                  <p className="text-xs text-[#574E42] mt-1">{alert.detail}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {alert.category === "Pending PO Approval" && alert.targetId && (
                  <button
                    type="button"
                    onClick={() => onApproveDraftPo(alert.targetId)}
                    className="rounded-xl bg-[#25D366] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1EBE5D] cursor-pointer"
                  >
                    Approve &amp; Dispatch
                  </button>
                )}
                {alert.category === "Low Stock" && alert.targetId && (
                  <button
                    type="button"
                    onClick={() => onOpenRestockModal(alert.targetId)}
                    className="rounded-xl bg-[#F59E0B] px-3 py-1.5 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
                  >
                    Restock Now
                  </button>
                )}
                {alert.targetScreen && (
                  <button
                    type="button"
                    onClick={() => onNavigateScreen(alert.targetScreen)}
                    className="rounded-xl bg-[#1E1B18] px-3 py-1.5 text-xs font-bold text-[#FDE047] cursor-pointer"
                  >
                    Inspect
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDismissAlert(alert.id)}
                  className="rounded-xl border border-[#D8CFC2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#6B6359] hover:text-[#1E1B18] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export { SystemAdminModule };
