import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { BRAND } from "@/config/brand";
import { LOCALE_V1_POLICY } from "@/config/locale-v1.policy";
import { buildSubscriptionPresentation } from "@/lib/commercial/subscription-presentation";
import { validateDisplayName } from "@/lib/account/profile-settings";
import {
  fetchAuthenticatedNewsletterStatus,
  subscribeAuthenticatedNewsletter,
  unsubscribeAuthenticatedNewsletter,
} from "@/lib/newsletter/authenticated-newsletter";
import { NewsletterConsentField } from "@/components/newsletter/NewsletterConsentField";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ACCOUNT_DELETION_CONFIRM_PHRASE } from "@/lib/account/deletion-policy";
import { requestAccountDeletion } from "@/lib/account/account-deletion";
import {
  downloadPersonalDataJson,
  fetchPersonalDataExport,
} from "@/lib/account/personal-data-export";

type NewsletterUiState =
  | { phase: "loading" }
  | { phase: "ready"; subscribed: boolean }
  | { phase: "error" };

const AccountPage = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) navigate("/");
  }, [loading, user, navigate]);

  if (loading || !user) return null;

  return <AccountSettingsContent key={user.id} />;
};

function AccountSettingsContent() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const ownerUserId = user?.id ?? "";
  const { language, setLanguage } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [newsletterState, setNewsletterState] = useState<NewsletterUiState>({ phase: "loading" });
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [newsletterConsent, setNewsletterConsent] = useState(false);
  const newsletterMutationRef = useRef(false);
  const ownerAliveRef = useRef(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);

  const subscriptionView = buildSubscriptionPresentation(profile ?? undefined);

  useEffect(() => {
    ownerAliveRef.current = true;
    return () => {
      ownerAliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    setNameDraft(profile?.full_name ?? "");
  }, [profile?.full_name]);

  useEffect(() => {
    setNewsletterState({ phase: "loading" });
    setNewsletterConsent(false);

    void (async () => {
      const result = await fetchAuthenticatedNewsletterStatus(ownerUserId);
      if (!ownerAliveRef.current) return;
      if (result.kind === "ok") {
        setNewsletterState({ phase: "ready", subscribed: result.subscribed });
      } else {
        setNewsletterState({ phase: "error" });
      }
    })();
  }, []);

  useEffect(() => {
    if (
      searchParams.get("success") === "true" &&
      subscriptionView.allowCheckoutSuccessCelebration
    ) {
      toast({ title: `You're now on ${BRAND.name} Pro. Welcome!` });
      searchParams.delete("success");
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, subscriptionView.allowCheckoutSuccessCelebration]);

  if (!user) return null;

  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : user.email?.[0]?.toUpperCase() ?? "U";

  const handleSaveName = async () => {
    const userId = user.id;
    const parsed = validateDisplayName(nameDraft);
    if (!parsed.ok) {
      toast({
        title: "Could not save",
        description: "reason" in parsed ? parsed.reason : "Invalid name.",
        variant: "destructive",
      });
      return;
    }
    setSavingName(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: parsed.value })
        .eq("id", userId);
      if (!ownerAliveRef.current) return;
      if (error) {
        toast({ title: "Could not save", description: error.message, variant: "destructive" });
        return;
      }
      await refreshProfile();
      if (!ownerAliveRef.current) return;
      toast({ title: "Profile updated" });
    } finally {
      if (ownerAliveRef.current) setSavingName(false);
    }
  };

  const handleLanguageChange = async (lang: "en" | "es") => {
    const userId = user.id;
    setLanguage(lang);
    const { error } = await supabase
      .from("profiles")
      .update({ preferred_language: lang })
      .eq("id", userId);
    if (!ownerAliveRef.current) return;
    if (error) {
      toast({ title: "Could not save language", description: error.message, variant: "destructive" });
      return;
    }
    await refreshProfile();
  };

  const handleThemeChange = async () => {
    const userId = user.id;
    const newTheme = theme === "light" ? "dark" : "light";
    toggleTheme();
    const { error } = await supabase
      .from("profiles")
      .update({ preferred_theme: newTheme })
      .eq("id", userId);
    if (!ownerAliveRef.current) return;
    if (error) {
      toast({ title: "Could not save theme", description: error.message, variant: "destructive" });
      return;
    }
    await refreshProfile();
  };

  const handleExportData = async () => {
    setExportBusy(true);
    try {
      const result = await fetchPersonalDataExport();
      if (!ownerAliveRef.current) return;
      if (result.kind === "ok") {
        downloadPersonalDataJson(result.bundle, result.exported_at);
        toast({ title: "Export ready", description: "Your download should start shortly." });
      } else if (result.kind === "unauthorized") {
        toast({ title: "Session expired", description: "Sign in again to export data.", variant: "destructive" });
      } else {
        toast({ title: "Export failed", description: result.message, variant: "destructive" });
      }
    } finally {
      if (ownerAliveRef.current) setExportBusy(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (deleteBusy) return;
    setDeleteBusy(true);
    try {
      const result = await requestAccountDeletion({
        confirmation: deletePhrase,
        password: deletePassword || undefined,
      });
      if (!ownerAliveRef.current) return;
      if (result.kind === "completed") {
        setDeleteOpen(false);
        toast({ title: "Account deleted", description: "Your Stocksist account has been removed." });
        navigate("/");
        return;
      }
      if (result.kind === "invalid_confirmation") {
        toast({
          title: "Confirmation required",
          description: `Type ${ACCOUNT_DELETION_CONFIRM_PHRASE} to confirm.`,
          variant: "destructive",
        });
        return;
      }
      if (result.kind === "reauth_required") {
        toast({ title: "Confirm your identity", description: result.message, variant: "destructive" });
        return;
      }
      if (result.kind === "pending") {
        toast({ title: "Deletion in progress", description: result.message });
        return;
      }
      if (result.kind === "unauthorized") {
        toast({ title: "Session expired", description: "Sign in again.", variant: "destructive" });
        return;
      }
      toast({ title: "Deletion failed", description: result.message, variant: "destructive" });
    } finally {
      if (ownerAliveRef.current) setDeleteBusy(false);
    }
  };

  const reloadNewsletterStatus = async () => {
    const result = await fetchAuthenticatedNewsletterStatus(ownerUserId);
    if (!ownerAliveRef.current) return;
    if (result.kind === "ok") {
      setNewsletterState({ phase: "ready", subscribed: result.subscribed });
    } else {
      setNewsletterState({ phase: "error" });
    }
  };

  const toggleNewsletter = async () => {
    if (newsletterMutationRef.current || newsletterState.phase !== "ready") return;
    const wasSubscribed = newsletterState.subscribed;
    if (!wasSubscribed && !newsletterConsent) {
      toast({
        title: "Consent required",
        description: "Confirm email consent before subscribing.",
        variant: "destructive",
      });
      return;
    }

    newsletterMutationRef.current = true;
    setNewsletterBusy(true);
    try {
      const result = wasSubscribed
        ? await unsubscribeAuthenticatedNewsletter(ownerUserId)
        : await subscribeAuthenticatedNewsletter(ownerUserId, {
            consent: newsletterConsent,
          });
      if (!ownerAliveRef.current) return;
      if (result.kind === "ok") {
        await reloadNewsletterStatus();
        if (!ownerAliveRef.current) return;
        setNewsletterConsent(false);
        toast({
          title: wasSubscribed
            ? "Unsubscribed from Market Bullets"
            : "Subscribed to Market Bullets",
        });
      } else {
        if (!ownerAliveRef.current) return;
        toast({
          title: "Newsletter update failed",
          description:
            result.kind === "unauthorized"
              ? "Session expired — sign in again."
              : "Try again or use the link in your welcome email.",
          variant: "destructive",
        });
      }
    } finally {
      if (ownerAliveRef.current) {
        newsletterMutationRef.current = false;
        setNewsletterBusy(false);
      }
    }
  };

  return (
    <div className="p-4 max-w-2xl mx-auto space-y-6">
      <h1 className="text-lg font-bold text-foreground">Account Settings</h1>

      <div className="fintech-card p-4">
        <h2 className="text-sm font-semibold text-foreground mb-3">Profile</h2>
        <div className="flex items-center gap-3 mb-4">
          <div className="h-12 w-12 rounded-full bg-gradient-to-br from-accent-blue to-accent-blue-hover flex items-center justify-center text-lg font-bold text-primary-foreground">
            {initials}
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{profile?.email ?? user.email}</p>
          </div>
        </div>
        <label className="text-xs text-muted-foreground" htmlFor="display-name">
          Display name
        </label>
        <div className="flex gap-2 mt-1">
          <Input
            id="display-name"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            className="flex-1"
          />
          <Button size="sm" onClick={handleSaveName} disabled={savingName}>
            {savingName ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      <div className="fintech-card p-4">
        <h2 className="text-sm font-semibold text-foreground mb-3">Subscription</h2>
        <span
          className={cn(
            "text-xs px-2 py-0.5 rounded-full font-medium inline-block mb-2",
            subscriptionView.hasProFeatureAccess
              ? "bg-accent-blue text-primary-foreground"
              : "bg-muted text-muted-foreground",
          )}
        >
          {subscriptionView.accessTierLabel}
        </span>
        <p className="text-xs text-muted-foreground mb-2">{subscriptionView.entitlementSourceLabel}</p>
        <p className="text-xs text-muted-foreground mb-3">{subscriptionView.billingStatusLabel}</p>
        {subscriptionView.renewalDateLabel ? (
          <p className="text-xs text-muted-foreground mb-3">
            Verified period end: {subscriptionView.renewalDateLabel}
          </p>
        ) : null}
        <Button variant="outline" size="sm" onClick={() => navigate("/account/billing")}>
          Manage Billing
        </Button>
      </div>

      <div className="fintech-card p-4">
        <h2 className="text-sm font-semibold text-foreground mb-3">Market Bullets newsletter</h2>
        <p className="text-xs text-muted-foreground mb-3">
          Free weekday email before the open. Managed for{" "}
          <span className="font-medium text-foreground">{profile?.email ?? user.email}</span>.
        </p>
        {newsletterState.phase === "loading" ? (
          <p className="text-xs text-muted-foreground">Loading newsletter status…</p>
        ) : null}
        {newsletterState.phase === "error" ? (
          <p className="text-xs text-destructive">
            Could not load newsletter status. Try again in a moment.
          </p>
        ) : null}
        {newsletterState.phase === "ready" ? (
          <div className="space-y-3">
            <span className="text-xs text-foreground block">
              {newsletterState.subscribed
                ? "You are subscribed."
                : "You are not subscribed."}
            </span>
            {!newsletterState.subscribed ? (
              <NewsletterConsentField
                checked={newsletterConsent}
                onCheckedChange={setNewsletterConsent}
                id="account-newsletter-consent"
              />
            ) : null}
            <div className="flex items-center gap-3 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleNewsletter}
                disabled={
                  newsletterBusy ||
                  (!newsletterState.subscribed && !newsletterConsent)
                }
              >
                {newsletterState.subscribed ? "Unsubscribe" : "Subscribe"}
              </Button>
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => navigate("/newsletter")}
              >
                About the newsletter
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="fintech-card p-4">
        <h2 className="text-sm font-semibold text-foreground mb-3">Preferences</h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-sm text-foreground">Site language</span>
              {LOCALE_V1_POLICY.tradingSurfacesEnglishOnly ? (
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Public site only. The trading dashboard is English in this release.
                </p>
              ) : null}
            </div>
            <div className="flex gap-1 shrink-0">
              <button
                type="button"
                onClick={() => handleLanguageChange("en")}
                className={cn(
                  "text-xs px-3 py-1 rounded-full",
                  language === "en"
                    ? "bg-accent-blue text-primary-foreground"
                    : "bg-muted text-muted-foreground",
                )}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange("es")}
                className={cn(
                  "text-xs px-3 py-1 rounded-full",
                  language === "es"
                    ? "bg-accent-blue text-primary-foreground"
                    : "bg-muted text-muted-foreground",
                )}
              >
                ES
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-foreground">Theme</span>
            <button
              type="button"
              onClick={handleThemeChange}
              className="text-xs px-3 py-1 rounded-full bg-muted text-muted-foreground"
            >
              {theme === "light" ? "☀ Light" : "☾ Dark"}
            </button>
          </div>
        </div>
      </div>

      <div className="fintech-card p-4">
        <h2 className="text-sm font-semibold text-foreground mb-2">Privacy & data</h2>
        <p className="text-xs text-muted-foreground mb-3">
          Download a machine-readable export of selected account categories (profile, watchlists, price
          alerts, newsletter status). This is not a complete dump of journal, chat, or market datasets.
        </p>
        <Button variant="outline" size="sm" onClick={handleExportData} disabled={exportBusy}>
          {exportBusy ? "Preparing export…" : "Download my data"}
        </Button>
      </div>

      <div className="fintech-card p-4 border-red/30">
        <h2 className="text-sm font-semibold text-red mb-2">Danger zone</h2>
        <p className="text-xs text-muted-foreground mb-3">
          Permanently delete your Stocksist account, profile, watchlists, and journal data linked to
          this sign-in. You may need your password or a recent sign-in. Newsletter rows are
          unsubscribed and anonymized; some billing or security records may be retained where
          required.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="border-red/50 text-red"
          onClick={() => {
            setDeletePhrase("");
            setDeletePassword("");
            setDeleteOpen(true);
          }}
        >
          Delete account
        </Button>
        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account permanently?</AlertDialogTitle>
              <AlertDialogDescription>
                This removes your personal account data from Stocksist. Type{" "}
                <strong>{ACCOUNT_DELETION_CONFIRM_PHRASE}</strong> below and confirm your password if
                prompted.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-3 py-2">
              <Input
                aria-label="Deletion confirmation phrase"
                placeholder={ACCOUNT_DELETION_CONFIRM_PHRASE}
                value={deletePhrase}
                onChange={(e) => setDeletePhrase(e.target.value)}
                autoComplete="off"
              />
              <Input
                aria-label="Account password for confirmation"
                type="password"
                placeholder="Password (if you use email sign-in)"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleteBusy}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-red hover:bg-red/90"
                disabled={deleteBusy || deletePhrase.trim() !== ACCOUNT_DELETION_CONFIRM_PHRASE}
                onClick={(e) => {
                  e.preventDefault();
                  void handleConfirmDeleteAccount();
                }}
              >
                {deleteBusy ? "Deleting…" : "Delete account"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}

export default AccountPage;