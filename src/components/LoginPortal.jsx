import { useState } from "react";
import { ChevronRight, KeyRound, Mail, Lock, User, Delete, ShieldCheck } from "lucide-react";
import { SearchableSelect } from "./ui/SearchableSelect";

function BurgerBrandEmblem() {
  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M5 17C5 10.6 10.5 7 18 7C25.5 7 31 10.6 31 17H5Z" fill="#E96B1B" />
      <ellipse cx="13" cy="11.5" rx="1.2" ry="0.7" transform="rotate(-15 13 11.5)" fill="#FEF9C3" />
      <ellipse cx="18" cy="10.2" rx="1.2" ry="0.7" fill="#FEF9C3" />
      <ellipse cx="23" cy="11.5" rx="1.2" ry="0.7" transform="rotate(15 23 11.5)" fill="#FEF9C3" />
      <path
        d="M4.5 19.5C6.5 18 8.5 21 11 19.5C13.5 18 15.5 21 18 19.5C20.5 18 22.5 21 25 19.5C27.5 18 29.5 21 31.5 19.5"
        stroke="#F59E0B"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <rect x="4.5" y="21.5" width="27" height="4.2" rx="2.1" fill="#C2410C" />
      <path d="M6 27.5H30C30 29.4 28.4 31 26.5 31H9.5C7.6 31 6 29.4 6 27.5Z" fill="#E96B1B" />
    </svg>
  );
}

const DEFAULT_STAFF = [
  { id: "emp-1", name: "Sumaiya (Admin)", role: "Owner/Admin", pin: "1111", email: "sumaiyahussain270@gmail.com" },
  { id: "emp-2", name: "Bilal Khan", role: "Cashier", pin: "2222", email: "bilal@biteflow.pk" },
  { id: "emp-3", name: "Chef Tariq", role: "Chef", pin: "3333", email: "tariq@biteflow.pk" },
  { id: "emp-4", name: "Sana Tariq", role: "Storekeeper", pin: "4444", email: "sana@biteflow.pk" }
];

function LoginPortal({ onLoginSuccess, employees = [] }) {
  const staffList = employees.length > 0 ? employees : DEFAULT_STAFF;
  const [mode, setMode] = useState("login"); // 'login' | 'pin' | 'signup'
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("biteflow2026");
  const [role, setRole] = useState("Chef");
  const [pinValue, setPinValue] = useState("");
  const [error, setError] = useState(null);
  const [showForgotHint, setShowForgotHint] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid work email address.");
      return;
    }
    if (password.trim().length < 4) {
      setError("Password must be at least 4 characters.");
      return;
    }
    if (mode === "signup" && fullName.trim().length < 2) {
      setError("Please enter your full name to create an account.");
      return;
    }
    setError(null);
    const matchedStaff = staffList.find(
      (s) => s.email && s.email.toLowerCase() === email.trim().toLowerCase()
    );
    onLoginSuccess({
      id: matchedStaff?.id || `staff-${Date.now()}`,
      name: mode === "signup" ? fullName.trim() : matchedStaff?.name || "Sumaiya (Admin)",
      email: email.trim(),
      role: mode === "signup" ? role : matchedStaff?.role || "Owner/Admin"
    });
  };

  const handlePinDigit = (digit) => {
    if (pinValue.length >= 4) return;
    const nextPin = pinValue + digit;
    setPinValue(nextPin);
    setError(null);
    if (nextPin.length === 4) {
      const match = staffList.find((s) => String(s.pin) === nextPin);
      if (match) {
        onLoginSuccess({
          id: match.id,
          name: match.name,
          email: match.email || `${match.name.toLowerCase().replace(/\s+/g, ".")}@biteflow.pk`,
          role: match.role
        });
      } else {
        setError("Invalid 4-digit staff PIN. Try one of the active staff PINs below.");
        setTimeout(() => setPinValue(""), 450);
      }
    }
  };

  const handleQuickStaffPin = (staff) => {
    setError(null);
    onLoginSuccess({
      id: staff.id,
      name: staff.name,
      email: staff.email || `${staff.name.toLowerCase().replace(/\s+/g, ".")}@biteflow.pk`,
      role: staff.role
    });
  };

  const handleOneClickDemo = () => {
    const owner = staffList.find((s) => s.role === "Owner/Admin" || s.role === "Owner & Admin") || staffList[0];
    onLoginSuccess({
      id: owner?.id || "emp-1",
      name: owner?.name || "Sumaiya (Admin)",
      email: owner?.email || "sumaiyahussain270@gmail.com",
      role: "Owner/Admin"
    });
  };

  return (
    <div className="min-h-[calc(100vh-44px)] w-full relative overflow-hidden bg-login-theme-doodle flex items-center justify-center py-8 px-4 sm:px-8">
      <div className="relative z-20 w-full max-w-[1040px] mx-auto flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-12 xl:gap-16">
        <div className="w-full max-w-[452px] shrink-0 rounded-[24px] bg-white px-7 py-7 sm:px-9 sm:py-9 shadow-[0_24px_60px_rgba(110,78,22,0.14)] border border-[#EADBC0] animate-tab-enter">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <BurgerBrandEmblem />
              <span className="font-display text-[21px] font-extrabold tracking-tight text-[#1E1B18]">
                BiteFlow Burgers
              </span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#FEF9C3] border border-[#F59E0B]/30 px-2.5 py-1 text-[11px] font-bold text-[#B45309]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Staff ERP
            </span>
          </div>

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-[#F5F0E6] p-1 border border-[#E7E0D5]"
          >
            {[
              { id: "login", label: "Email Login" },
              { id: "pin", label: "Staff PIN" },
              { id: "signup", label: "Sign Up" }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => {
                  setMode(tab.id);
                  setError(null);
                  setPinValue("");
                }}
                className={`rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                  mode === tab.id
                    ? "bg-[#1E1B18] text-[#FDE047] shadow-xs"
                    : "text-[#574E42] hover:text-[#1E1B18]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <h1 className="mt-5 font-display text-[28px] sm:text-[32px] font-extrabold tracking-tight text-[#1E1B18] leading-tight">
            {mode === "pin"
              ? "Quick Staff PIN"
              : mode === "signup"
              ? "Create account"
              : "Welcome back"}
          </h1>
          <p className="mt-1 text-[13px] text-[#7A7267]">
            {mode === "pin"
              ? "Tap your 4-digit shift PIN to switch between Owner, Cashier, Chef, or Storekeeper."
              : mode === "signup"
              ? "Set up your BiteFlow kitchen & manager account."
              : "Manage your restaurant POS, kitchen display, inventory, and finance."}
          </p>

          {error && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]">
              {error}
            </div>
          )}

          {mode === "pin" ? (
            <div className="mt-5 space-y-4">
              {/* 4-dot PIN display */}
              <div className="flex items-center justify-center gap-3 py-2" aria-label="Entered PIN digits">
                {[0, 1, 2, 3].map((idx) => {
                  const filled = idx < pinValue.length;
                  return (
                    <div
                      key={idx}
                      className={`h-11 w-11 rounded-xl border-2 flex items-center justify-center font-mono text-lg font-bold transition-all ${
                        filled
                          ? "border-[#F59E0B] bg-[#FEF9C3] text-[#1E1B18]"
                          : "border-[#DFDBD2] bg-[#FAF6EC] text-[#B8AFA3]"
                      }`}
                    >
                      {filled ? "•" : ""}
                    </div>
                  );
                })}
              </div>

              {/* Numeric Keypad */}
              <div className="grid grid-cols-3 gap-2">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handlePinDigit(d)}
                    className="h-11 rounded-xl border border-[#E7E0D5] bg-[#FAF6EC] text-base font-mono font-bold text-[#1E1B18] hover:bg-[#FEF9C3] hover:border-[#F59E0B] transition-colors cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setPinValue("");
                    setError(null);
                  }}
                  className="h-11 rounded-xl border border-[#E7E0D5] bg-white text-xs font-bold text-[#6B6359] hover:text-[#1E1B18] cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => handlePinDigit("0")}
                  className="h-11 rounded-xl border border-[#E7E0D5] bg-[#FAF6EC] text-base font-mono font-bold text-[#1E1B18] hover:bg-[#FEF9C3] hover:border-[#F59E0B] transition-colors cursor-pointer"
                >
                  0
                </button>
                <button
                  type="button"
                  aria-label="Backspace PIN digit"
                  onClick={() => setPinValue((p) => p.slice(0, -1))}
                  className="h-11 rounded-xl border border-[#E7E0D5] bg-white flex items-center justify-center text-[#574E42] hover:text-[#1E1B18] cursor-pointer"
                >
                  <Delete className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Active Shift Staff Quick Switcher */}
              <div className="pt-2 border-t border-[#F1ECE1]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A7267] mb-2">
                  Quick Role Switch (Demo PINs)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {staffList.slice(0, 4).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleQuickStaffPin(s)}
                      className="flex flex-col items-start rounded-xl border border-[#E7E0D5] bg-[#FAF6EC]/70 px-3 py-2 text-left hover:border-[#F59E0B] hover:bg-[#FEF9C3]/60 transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-bold text-[#1E1B18] truncate w-full">{s.name}</span>
                      <span className="text-[11px] text-[#6B6359] flex items-center justify-between w-full mt-0.5">
                        <span>{s.role}</span>
                        <span className="font-mono font-bold text-[#B45309]">PIN {s.pin || "1111"}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {showForgotHint && (
                <div className="mt-4 rounded-xl bg-[#FEF9C3] border border-[#F59E0B]/35 px-3.5 py-2.5 text-xs text-[#574E42] flex items-center justify-between gap-2">
                  <span>
                    Demo access: <strong className="text-[#1E1B18]">sumaiyahussain270@gmail.com</strong> /{" "}
                    <strong className="text-[#1E1B18]">biteflow2026</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail("sumaiyahussain270@gmail.com");
                      setPassword("biteflow2026");
                      setShowForgotHint(false);
                    }}
                    className="font-bold text-[#B45309] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Auto-fill
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                {mode === "signup" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="staff-name" className="block text-[13px] font-semibold text-[#1E1B18] mb-1.5">
                        Full Name
                      </label>
                      <div className="relative">
                        <input
                          id="staff-name"
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Sana Malik"
                          className="w-full rounded-xl border border-[#DFDBD2] bg-white pl-3.5 pr-9 py-2.5 text-sm text-[#1E1B18] placeholder:text-[#9A9389] focus:border-[#F59E0B] focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60"
                        />
                        <User
                          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C8478]"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="staff-role" className="block text-[13px] font-semibold text-[#1E1B18] mb-1.5">
                        Role
                      </label>
                      <SearchableSelect
                        id="staff-role"
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full rounded-xl border border-[#DFDBD2] bg-white px-3 py-2.5 text-sm text-[#1E1B18] focus:border-[#F59E0B] focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60 cursor-pointer"
                      >
                        <option value="Owner/Admin">Owner/Admin</option>
                        <option value="Cashier">Cashier</option>
                        <option value="Chef">Chef</option>
                        <option value="Storekeeper">Storekeeper</option>
                      </SearchableSelect>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="portal-email" className="block text-[13px] font-semibold text-[#1E1B18] mb-1.5">
                    Email
                  </label>
                  <div className="relative">
                    <input
                      id="portal-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email"
                      className="w-full rounded-xl border border-[#DFDBD2] bg-white pl-3.5 pr-10 py-3 text-sm text-[#1E1B18] placeholder:text-[#9A9389] focus:border-[#F59E0B] focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60"
                    />
                    <Mail
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-[#7D756A]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="portal-password" className="block text-[13px] font-semibold text-[#1E1B18]">
                      Password
                    </label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => setShowForgotHint((prev) => !prev)}
                        className="text-xs font-medium text-[#7A7267] hover:text-[#1E1B18] transition-colors cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="portal-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••"
                      className="w-full rounded-xl border border-[#DFDBD2] bg-white pl-3.5 pr-10 py-3 text-sm text-[#1E1B18] placeholder:text-[#9A9389] focus:border-[#F59E0B] focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60"
                    />
                    <Lock
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-[#7D756A]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="mt-2 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D99116] px-5 py-3.5 text-[15px] font-bold text-white transition-all duration-200 hover:bg-[#C6810E] shadow-[0_6px_18px_rgba(217,145,22,0.28)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E1B18]"
                >
                  <span>{mode === "login" ? "Sign In" : "Create Account"}</span>
                  <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </form>
            </>
          )}

          <div className="mt-5 pt-4 border-t border-[#F1ECE1] flex items-center justify-center">
            <button
              type="button"
              onClick={handleOneClickDemo}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FEF9C3]/80 border border-[#F59E0B]/30 px-3.5 py-2 text-xs font-semibold text-[#1E1B18] transition-colors hover:bg-[#FDE047] cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
              <span>1-Click Demo Owner Login</span>
            </button>
          </div>
        </div>

        {/* Elevated Unboxed Full-Body 3D Male Chef Mascot with Shoes */}
        <div
          data-testid="login-chef-mascot"
          className="hidden md:flex pointer-events-none select-none shrink-0 items-center justify-center -mt-6 lg:-mt-10 -ml-2"
        >
          <img
            src="/assets/male-chef-mascot-transparent.webp?v=2"
            alt="Friendly full-body 3D stylized BiteFlow Male Chef standing in chef shoes welcoming you to the kitchen"
            width={397}
            height={760}
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="h-[480px] lg:h-[545px] xl:h-[580px] w-auto object-contain"
            style={{
              filter:
                "drop-shadow(0 0 2px #ffffff) drop-shadow(0 0 2px #ffffff) drop-shadow(0 18px 28px rgba(110,78,22,0.18))"
            }}
          />
        </div>
      </div>
    </div>
  );
}

export { LoginPortal };
