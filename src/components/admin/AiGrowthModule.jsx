import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChefHat,
  Copy,
  Loader2,
  Megaphone,
  MessageCircle,
  Plus,
  Sparkles,
  Tag,
  TrendingUp
} from "lucide-react";
import { formatPKR } from "../../utils/storeLogic";
import { computeSalesAnalytics } from "../../utils/erpExtensions";
import { SearchableSelect } from "../ui/SearchableSelect";

function AiGrowthModule({
  screen, // 'ai-sales' | 'ai-marketing' | 'ai-menu-rnd'
  menu,
  inventory,
  orders,
  erp,
  onPublishComboToMenu,
  onActivateMarketingPromo,
  onSaveAiCampaign,
  onConvertRndToRecipe
}) {
  // ---- Screen 28: AI Sales & Combo Optimizer ----
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesError, setSalesError] = useState(null);
  const [salesPlan, setSalesPlan] = useState(null);

  // ---- Screen 29: AI Marketing Campaign Studio ----
  const [targetSegment, setTargetSegment] = useState("Lapsed Customers");
  const [campaignGoal, setCampaignGoal] = useState("Win back regulars with a weekday Crispy Zinger combo offer");
  const [mktLoading, setMktLoading] = useState(false);
  const [mktError, setMktError] = useState(null);
  const [mktResult, setMktResult] = useState(null);
  const [copiedField, setCopiedField] = useState(null);

  // ---- Screen 30: AI Seasonal & Trend Menu R&D ----
  const [seasonTheme, setSeasonTheme] = useState("Winter Smoky BBQ & Loaded Cheese");
  const [targetFoodCostPct, setTargetFoodCostPct] = useState("30");
  const [rndLoading, setRndLoading] = useState(false);
  const [rndError, setRndError] = useState(null);
  const [rndProposals, setRndProposals] = useState(erp?.aiRndDrafts || []);

  const analytics = useMemo(
    () => computeSalesAnalytics(orders, menu, inventory, erp?.planningMeta || {}),
    [orders, menu, inventory, erp?.planningMeta]
  );

  const customers = erp?.customers || [];
  const lapsedCustomers = useMemo(() => {
    const cutoff = Date.now() - 21 * 86400000;
    return customers.filter((c) => new Date(c.lastOrderDate || "2026-01-01").getTime() < cutoff);
  }, [customers]);
  const topSpenders = useMemo(
    () => [...customers].sort((a, b) => b.totalSpentPkr - a.totalSpentPkr).slice(0, 4),
    [customers]
  );

  const handleCopy = (label, text) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1800);
  };

  // ==================== SCREEN 28: AI SALES & COMBO OPTIMIZER ====================
  if (screen === "ai-sales") {
    const runSalesOptimizer = async () => {
      setSalesLoading(true);
      setSalesError(null);
      try {
        const res = await fetch("/api/ai/sales-optimizer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            salesSummary: {
              totalRevenuePkr: analytics.totalRevenuePkr,
              orderCount: analytics.orderCount,
              topSellers: analytics.topSellers.slice(0, 6),
              slowMovers: analytics.slowMovers.slice(0, 6)
            },
            menuCosting: menu.map((m) => ({
              id: m.id,
              name: m.name,
              category: m.category,
              pricePkr: m.pricePkr
            })),
            goal: "Maximize average order value, bundle slow movers, and lift off-peak demand"
          })
        });
        const json = await res.json();
        if (!res.ok || json.error) {
          setSalesError(json.error || `AI request failed (${res.status}).`);
        } else {
          setSalesPlan(json.data || json);
        }
      } catch (err) {
        setSalesError(err instanceof Error ? err.message : "Failed to reach AI Sales Optimizer API.");
      } finally {
        setSalesLoading(false);
      }
    };

    return (
      <div className="space-y-5 animate-tab-enter">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
              AI Sales &amp; Combo Optimizer
            </h1>
            <p className="text-sm text-[#574E42] mt-1">
              Analyzes live sales velocity to flag slow movers, design high-margin combos, recommend upsells, and suggest off-peak discounts.
            </p>
          </div>
          <button
            type="button"
            disabled={salesLoading}
            onClick={runSalesOptimizer}
            data-testid="ai-sales-run-btn"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1E1B18] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#FDE047] hover:bg-[#332E29] disabled:opacity-60 cursor-pointer shadow-xs"
          >
            {salesLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{salesLoading ? "Analyzing Sales with Gemini AI..." : "Generate AI Sales & Combo Strategy"}</span>
          </button>
        </div>

        {/* Deterministic Live Velocity Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-[#15803D]" />
              Top Performing Dishes (Live Orders)
            </h2>
            <div className="divide-y divide-[#F3EEE6] text-xs">
              {analytics.topSellers.slice(0, 5).map((item) => (
                <div key={item.menuItemId} className="py-2 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-[#1E1B18]">{item.name}</p>
                    <p className="text-[11px] text-[#6B6359]">
                      {item.unitsSold} sold · Margin {item.marginPct}%
                    </p>
                  </div>
                  <span className="font-mono font-bold text-[#15803D]">{formatPKR(item.revenuePkr)}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#1E1B18] flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 text-[#B45309]" />
              Slow-Moving Menu Candidates
            </h2>
            <div className="divide-y divide-[#F3EEE6] text-xs">
              {analytics.slowMovers.slice(0, 5).map((item) => (
                <div key={item.menuItemId} className="py-2 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-[#1E1B18]">{item.name}</p>
                    <p className="text-[11px] text-[#6B6359]">
                      Only {item.unitsSold} unit(s) sold · Price {formatPKR(item.pricePkr)}
                    </p>
                  </div>
                  <span className="rounded-lg bg-[#FEF9C3] px-2 py-0.5 text-[11px] font-bold text-[#B45309]">
                    Bundle Candidate
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {salesError && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs font-semibold text-[#B91C1C]">
            {salesError}
          </div>
        )}

        {salesPlan && (
          <div className="space-y-4 animate-tab-enter">
            <div className="rounded-2xl bg-[#FEF9C3]/75 border border-[#F59E0B]/40 p-4 text-xs text-[#1E1B18]">
              <strong className="font-bold text-[#B45309]">AI Executive Insight: </strong>
              {salesPlan.executiveInsight || salesPlan.executiveSummary}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(salesPlan.comboRecommendations || salesPlan.recommendedCombos || []).map((combo, idx) => (
                <div key={idx} className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded bg-[#1E1B18] px-2 py-0.5 text-[10px] font-bold text-[#FDE047]">
                        AI Combo · Est. {combo.estimatedMarginPct ?? 62}% Margin
                      </span>
                      <h3 className="font-display text-base font-bold text-[#1E1B18] mt-1">
                        {combo.comboName || combo.name}
                      </h3>
                    </div>
                    <span className="font-mono text-base font-extrabold text-[#B45309]">
                      {formatPKR(combo.recommendedPricePkr)}
                    </span>
                  </div>
                  <p className="text-xs text-[#574E42]">{combo.rationale}</p>
                  <p className="text-xs font-semibold text-[#1E1B18]">
                    Includes: {(combo.includedItems || []).join(" + ")}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onPublishComboToMenu({
                        ...combo,
                        name: combo.comboName || combo.name
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F59E0B] py-2 text-xs font-bold text-[#1E1B18] hover:bg-[#FDE047] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Publish Combo to Live Menu
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#1E1B18]">Cashier Upselling Prompts</h3>
                <ul className="space-y-1.5 text-xs text-[#574E42] list-disc pl-4">
                  {(salesPlan.upsellOpportunities || []).map((u, i) => (
                    <li key={i}>
                      {typeof u === "string"
                        ? u
                        : `${u.triggerItem}: ${u.upsellSuggestion} (+${formatPKR(u.expectedLiftPkr || 0)} lift)`}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#1E1B18]">Off-Peak Discount Strategy</h3>
                {salesPlan.offPeakPromo ? (
                  <div className="space-y-2 text-xs text-[#574E42]">
                    <p className="font-bold text-[#1E1B18]">
                      {salesPlan.offPeakPromo.windowLabel} · Code{" "}
                      <span className="font-mono bg-[#FEF9C3] px-1.5 py-0.5 rounded">
                        {salesPlan.offPeakPromo.promoCode}
                      </span>{" "}
                      ({salesPlan.offPeakPromo.discountPct}% OFF, Min {formatPKR(salesPlan.offPeakPromo.minOrderPkr)})
                    </p>
                    <p>{salesPlan.offPeakPromo.pitch}</p>
                    <button
                      type="button"
                      onClick={() =>
                        onActivateMarketingPromo({
                          code: salesPlan.offPeakPromo.promoCode,
                          discountType: "Percent",
                          value: salesPlan.offPeakPromo.discountPct || 15,
                          minOrderPkr: salesPlan.offPeakPromo.minOrderPkr || 800,
                          description: `${salesPlan.offPeakPromo.windowLabel}: ${salesPlan.offPeakPromo.pitch}`
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1EBE5D] cursor-pointer"
                    >
                      <Tag className="h-3 w-3" />
                      Activate Off-Peak Promo Code
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-1.5 text-xs text-[#574E42] list-disc pl-4">
                    {(salesPlan.offPeakDiscounts || []).map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== SCREEN 29: AI MARKETING CAMPAIGN STUDIO ====================
  if (screen === "ai-marketing") {
    const runMarketingStudio = async () => {
      setMktLoading(true);
      setMktError(null);
      try {
        const res = await fetch("/api/ai/marketing-studio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            segment: targetSegment,
            offerGoal: campaignGoal,
            customerCount: targetSegment === "Lapsed Customers" ? lapsedCustomers.length : topSpenders.length,
            topDishes: analytics.topSellers.slice(0, 4).map((m) => m.name)
          })
        });
        const json = await res.json();
        if (!res.ok || json.error) {
          setMktError(json.error || `AI Marketing request failed (${res.status}).`);
        } else {
          setMktResult(json.data || json);
        }
      } catch (err) {
        setMktError(err instanceof Error ? err.message : "Unable to reach AI Marketing Studio API.");
      } finally {
        setMktLoading(false);
      }
    };

    const campaigns = erp?.aiCampaigns || [];

    return (
      <div className="space-y-5 animate-tab-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
            AI Marketing Campaign Studio
          </h1>
          <p className="text-sm text-[#574E42] mt-1">
            Target lapsed regulars or top spenders with AI-crafted WhatsApp, SMS, and Social media campaigns plus 1-click live promo activation.
          </p>
        </div>

        {/* Audience Segments Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display text-sm font-bold text-[#1E1B18]">
                Lapsed Customers (&gt;21 days inactive)
              </h2>
              <span className="rounded-lg bg-[#FEF9C3] px-2 py-0.5 font-mono text-xs font-bold text-[#B45309]">
                {lapsedCustomers.length} guests
              </span>
            </div>
            <p className="text-xs text-[#6B6359]">
              {lapsedCustomers.map((c) => c.name).join(", ") || "All customers ordered recently!"}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#E7E0D5] p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-display text-sm font-bold text-[#1E1B18]">VIP Top Spenders</h2>
              <span className="rounded-lg bg-[#DCFCE7] px-2 py-0.5 font-mono text-xs font-bold text-[#15803D]">
                {topSpenders.length} VIPs
              </span>
            </div>
            <p className="text-xs text-[#6B6359]">
              {topSpenders.map((c) => `${c.name} (${formatPKR(c.totalSpentPkr)})`).join(", ")}
            </p>
          </div>
        </div>

        {/* Campaign Brief Builder */}
        <div className="rounded-2xl bg-white border border-[#E7E0D5] p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold text-[#574E42] mb-1">Target Audience</label>
              <SearchableSelect
                value={targetSegment}
                onChange={(e) => setTargetSegment(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2.5 font-semibold"
              >
                <option value="Lapsed Customers">Lapsed Customers ({lapsedCustomers.length})</option>
                <option value="Top Spenders">VIP Top Spenders ({topSpenders.length})</option>
                <option value="Weekend Family Buckets">Weekend Family Buckets</option>
                <option value="Off-Peak Lunch Crowd">Off-Peak Lunch Crowd (2 PM – 5 PM)</option>
              </SearchableSelect>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-[#574E42] mb-1">Campaign Objective / Offer Theme</label>
              <input
                type="text"
                value={campaignGoal}
                onChange={(e) => setCampaignGoal(e.target.value)}
                className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2.5"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={mktLoading}
            onClick={runMarketingStudio}
            data-testid="ai-marketing-run-btn"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1E1B18] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#FDE047] hover:bg-[#332E29] disabled:opacity-60 cursor-pointer"
          >
            {mktLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Megaphone className="h-4 w-4" />}
            <span>{mktLoading ? "Drafting Campaign with Gemini AI..." : "Generate WhatsApp, SMS & Social Campaign"}</span>
          </button>
        </div>

        {mktError && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs font-semibold text-[#B91C1C]">
            {mktError}
          </div>
        )}

        {mktResult && (
          <div className="rounded-2xl bg-white border border-[#F59E0B] p-5 space-y-4 animate-tab-enter">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE9DF] pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#1E1B18]">{mktResult.campaignTitle}</h3>
                <p className="text-xs text-[#6B6359]">
                  Recommended Promo:{" "}
                  <strong className="font-mono text-[#1E1B18] bg-[#FEF9C3] px-2 py-0.5 rounded">
                    {mktResult.recommendedPromoCode}
                  </strong>{" "}
                  (
                  {mktResult.discountType === "Fixed"
                    ? `${formatPKR(mktResult.discountValue || 150)} OFF`
                    : `${mktResult.discountValue ?? mktResult.discountPct ?? 15}% OFF`}{" "}
                  · Min {formatPKR(mktResult.minOrderPkr || 800)}
                  {mktResult.bestSendTime ? ` · Best time: ${mktResult.bestSendTime}` : ""})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onActivateMarketingPromo({
                    code: mktResult.recommendedPromoCode,
                    discountType: mktResult.discountType === "Fixed" ? "Fixed" : "Percent",
                    value: mktResult.discountValue ?? mktResult.discountPct ?? 15,
                    minOrderPkr: mktResult.minOrderPkr || 800,
                    description: mktResult.campaignTitle
                  });
                  onSaveAiCampaign({
                    title: mktResult.campaignTitle,
                    segment: targetSegment,
                    promoCode: mktResult.recommendedPromoCode,
                    whatsappCopy: mktResult.whatsappCopy
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-white hover:bg-[#1EBE5D] cursor-pointer"
              >
                <Tag className="h-3.5 w-3.5" />
                Activate Promo &amp; Save Campaign
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {[
                { key: "whatsapp", label: "WhatsApp Broadcast", text: mktResult.whatsappCopy },
                { key: "sms", label: "SMS Copy", text: mktResult.smsCopy },
                {
                  key: "social",
                  label: "Instagram / Social Post",
                  text: mktResult.socialPostCopy || mktResult.socialMediaCopy
                }
              ].map((ch) => (
                <div key={ch.key} className="rounded-xl bg-[#FAF6EC] border border-[#E7E0D5] p-3.5 flex flex-col justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#1E1B18] mb-1.5">{ch.label}</p>
                    <p className="text-[#4B4338] whitespace-pre-wrap leading-relaxed">{ch.text}</p>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-[#E7E0D5]">
                    <button
                      type="button"
                      onClick={() => handleCopy(ch.key, ch.text)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B45309] cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedField === ch.key ? "Copied!" : "Copy"}
                    </button>
                    {ch.key === "whatsapp" && (
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(ch.text || "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-[#15803D]"
                      >
                        <MessageCircle className="h-3 w-3" />
                        Open WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {campaigns.length > 0 && (
          <div className="rounded-2xl bg-white border border-[#E7E0D5] overflow-hidden">
            <div className="px-4 py-3 bg-[#FAF6EC] border-b border-[#EFE9DF] text-xs font-bold text-[#1E1B18]">
              Saved AI Campaigns ({campaigns.length})
            </div>
            <div className="divide-y divide-[#F3EEE6] text-xs">
              {campaigns.map((c) => (
                <div key={c.id} className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-[#1E1B18]">{c.title}</p>
                    <p className="text-[11px] text-[#6B6359]">
                      Segment: {c.segment} · Code: <strong className="font-mono">{c.promoCode}</strong>
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-[#786F63]">{c.createdAt?.slice(0, 10)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== SCREEN 30: AI SEASONAL & TREND MENU R&D ====================
  const runMenuRnd = async () => {
    setRndLoading(true);
    setRndError(null);
    try {
      const targetMarginPct = Math.max(40, Math.min(85, 100 - (Number(targetFoodCostPct) || 30)));
      const res = await fetch("/api/ai/menu-rnd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seasonTheme,
          targetMarginPct,
          inventoryCatalog: inventory.map((i) => ({
            inventoryItemId: i.id,
            name: i.name,
            unit: i.unit,
            unitCostPkr: erp?.planningMeta?.[i.id]?.avgUnitCostPkr ?? i.unitCostEstimatePkr
          }))
        })
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setRndError(json.error || `AI Menu R&D request failed (${res.status}).`);
      } else {
        const payload = json.data || json;
        const list = payload.concepts || payload.proposals || [];
        setRndProposals(
          list.map((c, idx) => ({
            ...c,
            id: c.id || `rnd-gen-${Date.now()}-${idx}`,
            ingredients: (c.recipe || c.ingredients || []).map((ing) => ({
              inventoryItemId: ing.inventoryItemId,
              name: ing.ingredientName || ing.name,
              quantity: ing.quantity,
              unit: ing.unit
            }))
          }))
        );
      }
    } catch (err) {
      setRndError(err instanceof Error ? err.message : "Failed to reach AI Menu R&D API.");
    } finally {
      setRndLoading(false);
    }
  };

  return (
    <div className="space-y-5 animate-tab-enter">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B18]">
          AI Seasonal &amp; Trend Menu R&amp;D
        </h1>
        <p className="text-sm text-[#574E42] mt-1">
          Generate seasonal menu concepts with exact BoM ingredient quantities, estimated food cost, recommended selling price, and 1-click conversion into live Recipes &amp; BoM.
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-[#E7E0D5] p-5 flex flex-wrap gap-3 items-end text-xs">
        <div className="flex-1 min-w-[220px]">
          <label className="block font-bold text-[#574E42] mb-1">Seasonal / Culinary Trend Theme</label>
          <input
            type="text"
            value={seasonTheme}
            onChange={(e) => setSeasonTheme(e.target.value)}
            placeholder="e.g. Monsoon Spicy Crunch, Cricket Night Buckets, Ramadan Iftar"
            className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2.5 text-sm"
          />
        </div>
        <div className="w-36">
          <label className="block font-bold text-[#574E42] mb-1">Target Food Cost %</label>
          <input
            type="number"
            min={15}
            max={50}
            value={targetFoodCostPct}
            onChange={(e) => setTargetFoodCostPct(e.target.value)}
            className="w-full rounded-xl border border-[#D8CFC2] bg-[#FAF6EC] px-3 py-2.5 text-sm font-mono font-bold"
          />
        </div>
        <button
          type="button"
          disabled={rndLoading}
          onClick={runMenuRnd}
          data-testid="ai-rnd-run-btn"
          className="inline-flex items-center gap-2 rounded-xl bg-[#1E1B18] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#FDE047] hover:bg-[#332E29] disabled:opacity-60 cursor-pointer"
        >
          {rndLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChefHat className="h-4 w-4" />}
          <span>{rndLoading ? "Designing Dishes..." : "Generate Menu R&D Concepts"}</span>
        </button>
      </div>

      {rndError && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs font-semibold text-[#B91C1C]">
          {rndError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {rndProposals.map((prop, idx) => {
          const alreadyPublished = menu.some(
            (m) => m.name.toLowerCase() === (prop.name || "").toLowerCase()
          );
          const estMarginPct =
            prop.recommendedPricePkr > 0
              ? Math.round(
                  ((prop.recommendedPricePkr - (prop.estimatedFoodCostPkr || 0)) /
                    prop.recommendedPricePkr) *
                    100
                )
              : 0;
          return (
            <article key={prop.id || idx} className="rounded-2xl bg-white border border-[#E7E0D5] p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded bg-[#FEF9C3] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                      {prop.category || "Signature Burgers"} · Seasonal R&amp;D
                    </span>
                    <h3 className="font-display text-lg font-bold text-[#1E1B18] mt-1">{prop.name}</h3>
                  </div>
                  <div className="text-right font-mono">
                    <p className="text-base font-extrabold text-[#B45309]">
                      {formatPKR(prop.recommendedPricePkr)}
                    </p>
                    <p className="text-[11px] text-[#15803D] font-bold">{estMarginPct}% gross margin</p>
                  </div>
                </div>
                <p className="text-xs text-[#574E42] mt-2 leading-relaxed">{prop.description}</p>
                <div className="mt-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9DF] p-3 text-xs space-y-1">
                  <p className="font-bold text-[#1E1B18] mb-1">
                    Estimated Food Cost: <span className="font-mono">{formatPKR(prop.estimatedFoodCostPkr || 0)}</span>
                  </p>
                  {(prop.ingredients || []).map((ing, i) => (
                    <div key={i} className="flex justify-between text-[#574E42]">
                      <span>{ing.name}</span>
                      <span className="font-mono font-semibold">
                        {ing.quantity} {ing.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={alreadyPublished}
                onClick={() => onConvertRndToRecipe(prop)}
                className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors ${
                  alreadyPublished
                    ? "bg-[#DCFCE7] border border-emerald-200 text-[#15803D] cursor-default"
                    : "bg-[#25D366] text-white hover:bg-[#1EBE5D] cursor-pointer"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {alreadyPublished
                    ? "Converted & Live in Recipes & BoM"
                    : "Approve & Convert to Live Recipe & BoM"}
                </span>
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export { AiGrowthModule };
