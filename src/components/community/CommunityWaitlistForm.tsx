import { useState } from "react";
import { Mail, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { COMMUNITY_COPY, isCommunityWaitlistBackendEnabled } from "@/config/community.config";
import { cn } from "@/lib/utils";
import {
  communityWaitlistAcknowledged,
  enrollInCommunityWaitlist,
} from "@/lib/community/waitlist-enrollment";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function CommunityWaitlistForm() {
  const backendReady = isCommunityWaitlistBackendEnabled();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = email.trim();
    if (!trimmed) return setError("Email is required.");
    if (!EMAIL_RE.test(trimmed)) return setError("Please enter a valid email.");

    setSubmitting(true);
    const res = await enrollInCommunityWaitlist(trimmed, { consent });
    setSubmitting(false);

    if (communityWaitlistAcknowledged(res.status)) {
      setJoined(true);
      toast({
        title: "You're on the Community waitlist.",
        description:
          res.status === "duplicate"
            ? "We already have your Community launch notification preference for this email."
            : "We'll let you know when Community launches.",
      });
    } else if (res.status === "invalid") {
      setError("Please enter a valid email.");
    } else if (res.status === "consent_required") {
      setError("Consent is required to join the Community waitlist.");
    } else if (res.status === "unauthorized") {
      setError("Sign in with the account that owns this email to join the waitlist.");
    } else {
      toast({
        title: "Something went wrong",
        description: "We couldn't save your Community waitlist preference. Please try again.",
        variant: "destructive",
      });
    }
  };

  if (!backendReady) {
    return (
      <div className="rounded-lg border border-border bg-muted/30 p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-2">
          <Mail className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">Community waitlist</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Community enrollment will open after the next coordinated backend release. Your interest
          is not recorded yet. {COMMUNITY_COPY.waitlistNote}
        </p>
      </div>
    );
  }

  if (joined) {
    return (
      <div className="rounded-lg border border-accent-blue/30 bg-accent-blue-light/50 p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-1">
          <Check className="h-4 w-4 text-accent-blue" />
          <h2 className="text-sm font-semibold text-foreground">
            You're on the Community waitlist.
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">
          We'll notify you when Community launches. {COMMUNITY_COPY.waitlistNote}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-border bg-surface-card p-4 sm:p-5"
    >
      <div className="flex items-center gap-2 mb-2">
        <Mail className="h-4 w-4 text-accent-blue" />
        <h2 className="text-sm font-semibold text-foreground">Join the Community waitlist</h2>
      </div>
      <p className="text-xs text-muted-foreground mb-3">
        Be first to know when Community launches. Use your account email. {COMMUNITY_COPY.waitlistNote}
      </p>
      <label
        htmlFor="community-waitlist-consent"
        className={cn("flex items-start gap-2 text-xs text-muted-foreground cursor-pointer mb-3")}
      >
        <input
          id="community-waitlist-consent"
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 shrink-0"
          aria-label="Community waitlist consent"
        />
        <span>
          I agree to receive Community launch updates for this email. This is separate from the
          marketing newsletter.
        </span>
      </label>
      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError(null);
          }}
          className="flex-1"
          disabled={submitting}
          aria-label="Email address"
          required
        />
        <Button
          type="submit"
          disabled={submitting || !consent}
          className="bg-accent-blue hover:bg-accent-blue-hover text-primary-foreground shrink-0"
        >
          {submitting ? "Joining…" : "Join Community Waitlist"}
        </Button>
      </div>
      {error && (
        <p className="text-xs text-red-600 mt-2">{error}</p>
      )}
    </form>
  );
}