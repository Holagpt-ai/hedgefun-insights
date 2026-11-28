import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { PRICING } from "@/config/pricing";
import { BRAND } from "@/config/brand";
import {
  PRO_SUBSCRIPTION_FEATURE_BULLETS,
  SUBSCRIPTION_MARKET_DATA_FEATURE,
} from "@/lib/public/public-market-copy";
import { toast } from "@/hooks/use-toast";
import { CreditCard, Receipt } from "lucide-react";
import { buildSubscriptionPresentation } from "@/lib/commercial/subscription-presentation";
import { isSelfServiceBillingEnabled } from "@/lib/commercial/payment-activation";

const FREE_FEATURES = [
  SUBSCRIPTION_MARKET_DATA_FEATURE,
  "Watchlist up to 10 stocks",
  "Limited screener filters",
];

const PRO_FEATURES = [...PRO_SUBSCRIPTION_FEATURE_BULLETS];

const BillingPage = () => {
  const navigate = useNavigate();
  const { user, profile, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) navigate("/");
  }, [loading, user, navigate]);

  useEffect(() => {
    document.title = `Manage Billing | ${BRAND.name}`;
  }, []);

  if (loading || !user) return null;

  const view = buildSubscriptionPresentation(profile ?? undefined);
  const selfService = isSelfServiceBillingEnabled();

  const handleUpgrade = () => {
    if (selfService) {
      toast({
        title: "Checkout",
        description: "Payment provider integration is pending owner activation.",
      });
      return;
    }
    toast({
      title: "Self-service billing not live",
      description:
        "Payment processing is not enabled yet. Contact info@stocksist.com for early Pro access.",
    });
  };

  const planPriceLabel = view.hasProFeatureAccess
    ? view.showListedRecurringPrice && view.listedRecurringPriceLabel
      ? view.listedRecurringPriceLabel
      : `Listed Pro price: $${PRICING.pro.monthly}/mo (no active self-service charge)`
    : `$${PRICING.free.monthly} / month`;

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto">
      <h1
        className="font-bold text-foreground mb-6"
        style={{
          fontSize: "1.75rem",
          fontWeight: 700,
          borderBottom: "1px solid hsl(var(--border))",
          paddingBottom: 12,
        }}
      >
        Manage Billing
      </h1>

      <div className="fintech-card p-6 mb-4">
        <h2 className="font-bold text-foreground mb-4" style={{ fontSize: "1rem", fontWeight: 700 }}>
          Current Plan
        </h2>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <span
              className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                view.hasProFeatureAccess
                  ? "bg-accent-blue text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {view.accessTierLabel} Plan
            </span>
            <p className="mt-2 font-semibold text-foreground" style={{ fontSize: "1rem" }}>
              {planPriceLabel}
            </p>
            <p className="text-xs text-muted-foreground mt-2">{view.entitlementSourceLabel}</p>
            <p className="text-xs text-muted-foreground mt-1">{view.billingStatusLabel}</p>
            <ul className="mt-3 space-y-1">
              {(view.hasProFeatureAccess ? PRO_FEATURES : FREE_FEATURES).map((f) => (
                <li key={f} className="text-secondary-foreground" style={{ fontSize: "0.875rem" }}>
                  • {f}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
            {view.hasProFeatureAccess ? (
              <>
                {view.renewalDateLabel ? (
                  <span className="text-xs text-muted-foreground">
                    Period end on file: {view.renewalDateLabel}
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">No billing period on file</span>
                )}
                <Button variant="outline" size="sm" disabled={!selfService}>
                  {selfService ? "Manage subscription" : "Self-service billing coming soon"}
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                className="bg-accent-blue hover:bg-accent-blue-hover text-primary-foreground"
                onClick={handleUpgrade}
              >
                Upgrade to Pro
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="fintech-card p-6 mb-4">
        <h2 className="font-bold text-foreground mb-4" style={{ fontSize: "1rem", fontWeight: 700 }}>
          Payment Method
        </h2>
        <div className="flex items-start gap-3">
          <CreditCard className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
          <div className="space-y-1">
            <p className="text-secondary-foreground" style={{ fontSize: "0.875rem" }}>
              No payment method on file. Self-service checkout is{" "}
              {selfService ? "enabled in config but provider is not registered" : "not enabled"}.
            </p>
            <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
              Manual Pro access:{" "}
              <a href="mailto:info@stocksist.com" className="underline">
                info@stocksist.com
              </a>
              . Provider activation is tracked under{" "}
              <Link to="/pro" className="underline">
                Stocksist Pro
              </Link>
              .
            </p>
          </div>
        </div>
      </div>

      <div className="fintech-card p-6 mb-4">
        <h2 className="font-bold text-foreground mb-4" style={{ fontSize: "1rem", fontWeight: 700 }}>
          Billing History
        </h2>
        <div className="flex flex-col items-center text-center" style={{ padding: "24px 0" }}>
          <Receipt className="text-muted-foreground mb-2" style={{ width: 48, height: 48 }} />
          <span className="text-secondary-foreground" style={{ fontSize: "0.875rem" }}>
            No billing history yet.
          </span>
          <span className="text-muted-foreground mt-1" style={{ fontSize: "0.8125rem" }}>
            Receipts appear here after a payment provider is approved and connected (ISS-011 deferred).
          </span>
        </div>
      </div>

      <div className="fintech-card p-6">
        <h2 className="font-bold text-foreground mb-2" style={{ fontSize: "1rem", fontWeight: 700 }}>
          Invoices & Receipts
        </h2>
        <p className="text-secondary-foreground mb-4" style={{ fontSize: "0.875rem" }}>
          Billing portal unavailable until commercial go-live. Account settings:{" "}
          <Link to="/account" className="underline">
            /account
          </Link>
          .
        </p>
        <Button variant="outline" disabled>
          Billing portal not connected
        </Button>
      </div>
    </div>
  );
};

export default BillingPage;