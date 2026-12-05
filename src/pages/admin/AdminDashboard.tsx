import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PRICING } from "@/config/pricing";
import { buildSubscriptionPresentation } from "@/lib/commercial/subscription-presentation";

const statCardStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 8,
  padding: "20px",
};

type GrowthMetric = { label: string; changeLabel: string | null; unavailable: boolean };

type PlanSlice = { label: string; count: number; pct: number | null };

type RecentUserRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  plan: string | null;
  created_at: string | null;
  accessTierLabel: string;
  entitlementNote: string;
};

function monthStartIso(monthsAgo: number): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCMonth(d.getUTCMonth() - monthsAgo);
  return d.toISOString();
}

function formatGrowth(current: number | null, prior: number | null): string | null {
  if (current == null || prior == null) return null;
  if (prior === 0 && current === 0) return "0%";
  if (prior === 0) return "—";
  const pct = ((current - prior) / prior) * 100;
  const sign = pct >= 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

export default function AdminDashboard() {
  const [totalUsers, setTotalUsers] = useState<number | null>(null);
  const [proMembers, setProMembers] = useState<number | null>(null);
  const [mrr, setMrr] = useState<number | null>(null);
  const [growth, setGrowth] = useState<GrowthMetric[]>([]);
  const [planSlices, setPlanSlices] = useState<PlanSlice[]>([]);
  const [planUnavailable, setPlanUnavailable] = useState(false);
  const [recentUsers, setRecentUsers] = useState<RecentUserRow[]>([]);

  useEffect(() => {
    (async () => {
      const thisMonth = monthStartIso(0);
      const lastMonth = monthStartIso(1);

      const [
        { count: total },
        { count: activeSubs },
        { count: signupsThis },
        { count: signupsLast },
        { count: proSignupsThis },
        { count: proSignupsLast },
        profilesRes,
        recentRes,
        subsRes,
      ] = await Promise.all([
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase.from("subscriptions").select("*", { count: "exact", head: true }).eq("status", "active"),
        supabase.from("profiles").select("*", { count: "exact", head: true }).gte("created_at", thisMonth),
        supabase.from("profiles").select("*", { count: "exact", head: true }).gte("created_at", lastMonth).lt("created_at", thisMonth),
        supabase
          .from("subscriptions")
          .select("*", { count: "exact", head: true })
          .eq("status", "active")
          .gte("created_at", thisMonth),
        supabase
          .from("subscriptions")
          .select("*", { count: "exact", head: true })
          .eq("status", "active")
          .gte("created_at", lastMonth)
          .lt("created_at", thisMonth),
        supabase.from("profiles").select("plan"),
        supabase
          .from("profiles")
          .select("id, full_name, email, plan, created_at")
          .order("created_at", { ascending: false })
          .limit(10),
        supabase
          .from("subscriptions")
          .select("user_id, status, stripe_subscription_id, current_period_end, plan"),
      ]);

      const totalN = total ?? 0;
      const activeN = activeSubs ?? 0;
      setTotalUsers(totalN);
      setProMembers(activeN);
      setMrr(activeN * PRICING.pro.monthly);

      setGrowth([
        {
          label: "Total Users",
          changeLabel: formatGrowth(signupsThis, signupsLast),
          unavailable: signupsThis == null || signupsLast == null,
        },
        {
          label: "Pro Members",
          changeLabel: formatGrowth(proSignupsThis, proSignupsLast),
          unavailable: proSignupsThis == null || proSignupsLast == null,
        },
        {
          label: "MRR",
          changeLabel: formatGrowth(
            (proSignupsThis ?? 0) * PRICING.pro.monthly,
            (proSignupsLast ?? 0) * PRICING.pro.monthly,
          ),
          unavailable: proSignupsThis == null || proSignupsLast == null,
        },
        {
          label: "Churn Rate",
          changeLabel: null,
          unavailable: true,
        },
      ]);

      const plans = profilesRes.data ?? [];
      if (profilesRes.error || plans.length === 0 && totalN > 0) {
        setPlanUnavailable(true);
        setPlanSlices([]);
      } else {
        const buckets = new Map<string, number>();
        for (const row of plans) {
          const key = (row.plan as string | null)?.trim().toLowerCase() || "free";
          buckets.set(key, (buckets.get(key) ?? 0) + 1);
        }
        const denom = [...buckets.values()].reduce((s, n) => s + n, 0);
        setPlanSlices(
          [...buckets.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([label, count]) => ({
              label: label === "pro" ? "Pro" : label.charAt(0).toUpperCase() + label.slice(1),
              count,
              pct: denom > 0 ? Math.round((count / denom) * 1000) / 10 : null,
            })),
        );
        setPlanUnavailable(false);
      }

      const subsByUser = new Map(
        (subsRes.data ?? []).map((s) => [s.user_id as string, s]),
      );

      setRecentUsers(
        (recentRes.data ?? []).map((u) => {
          const sub = subsByUser.get(u.id);
          const presentation = buildSubscriptionPresentation({
            plan: u.plan,
            subscription_status: (sub?.status as string | null) ?? null,
            stripe_subscription_id: (sub?.stripe_subscription_id as string | null) ?? null,
            current_period_end: (sub?.current_period_end as string | null) ?? null,
          });
          return {
            id: u.id,
            full_name: u.full_name,
            email: u.email,
            plan: u.plan,
            created_at: u.created_at,
            accessTierLabel: presentation.accessTierLabel,
            entitlementNote: presentation.entitlementSourceLabel,
          };
        }),
      );
    })();
  }, []);

  const cards = [
    { label: "Total Users", value: totalUsers ?? "—" },
    { label: "Pro Members", value: proMembers ?? "—" },
    { label: "MRR", value: mrr != null ? `$${mrr.toLocaleString()}` : "—" },
    { label: "Churn Rate", value: "Unavailable" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Overview</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c, i) => {
          const g = growth[i];
          const changeText = g?.unavailable
            ? "Comparison unavailable"
            : g?.changeLabel != null
              ? `${g.changeLabel} vs prior month (signups)`
              : c.label === "Churn Rate"
                ? "Not tracked in this build"
                : "—";
          return (
            <div key={c.label} style={statCardStyle}>
              <p className="text-xs" style={{ color: "#64748b" }}>{c.label}</p>
              <p className="text-2xl font-bold mt-1">{c.value}</p>
              <span className="text-xs" style={{ color: "#64748b" }}>{changeText}</span>
            </div>
          );
        })}
      </div>

      <div style={statCardStyle}>
        <p className="text-sm font-semibold mb-3">Plan Distribution</p>
        {planUnavailable ? (
          <p className="text-xs text-muted-foreground">Plan distribution unavailable.</p>
        ) : planSlices.length === 0 ? (
          <p className="text-xs text-muted-foreground">No profile plans recorded.</p>
        ) : (
          planSlices.map((p) => (
            <div key={p.label} className="mb-3">
              <div className="flex justify-between text-xs mb-1">
                <span>{p.label}</span>
                <span style={{ color: "#64748b" }}>
                  {p.count.toLocaleString()} {p.pct != null ? `(${p.pct}%)` : ""}
                </span>
              </div>
              <div className="h-2 rounded-full" style={{ background: "#f1f5f9" }}>
                <div
                  className="h-2 rounded-full"
                  style={{
                    width: `${p.pct ?? 0}%`,
                    background: p.label === "Pro" ? "#2563eb" : "#94a3b8",
                  }}
                />
              </div>
            </div>
          ))
        )}
      </div>

      <div style={statCardStyle}>
        <p className="text-sm font-semibold mb-3">Recent Signups</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                <th className="text-left py-2 font-medium" style={{ color: "#64748b" }}>User</th>
                <th className="text-left py-2 font-medium" style={{ color: "#64748b" }}>Email</th>
                <th className="text-left py-2 font-medium" style={{ color: "#64748b" }}>Access</th>
                <th className="text-left py-2 font-medium" style={{ color: "#64748b" }}>Joined</th>
              </tr>
            </thead>
            <tbody>
              {recentUsers.map((u) => (
                <tr key={u.id} style={{ borderBottom: "1px solid #e2e8f0" }}>
                  <td className="py-2 flex items-center gap-2">
                    <div className="h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: `hsl(${(u.full_name || "U").charCodeAt(0) * 5 % 360}, 60%, 50%)`, color: "#fff" }}>
                      {(u.full_name || "U")[0].toUpperCase()}
                    </div>
                    <span>{u.full_name || "—"}</span>
                  </td>
                  <td className="py-2" style={{ color: "#64748b" }}>{u.email}</td>
                  <td className="py-2">
                    <span className="text-xs px-2 py-0.5 rounded block w-fit" style={{ background: u.accessTierLabel === "Pro" ? "rgba(37,99,235,0.1)" : "rgba(100,116,139,0.1)", color: u.accessTierLabel === "Pro" ? "#2563eb" : "#64748b" }} title={u.entitlementNote}>
                      {u.accessTierLabel}
                    </span>
                    <span className="text-[10px] text-muted-foreground block mt-0.5 max-w-[14rem] truncate" title={u.entitlementNote}>
                      Stored plan: {u.plan || "free"}
                    </span>
                  </td>
                  <td className="py-2" style={{ color: "#64748b" }}>{u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}