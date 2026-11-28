import { NEWSLETTER_CONSENT_COPY } from "@/lib/newsletter/consent";
import { cn } from "@/lib/utils";

type Props = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
  id?: string;
};

export function NewsletterConsentField({
  checked,
  onCheckedChange,
  className,
  id = "newsletter-consent",
}: Props) {
  return (
    <label
      htmlFor={id}
      className={cn("flex items-start gap-2 text-xs text-muted-foreground cursor-pointer", className)}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onCheckedChange(e.target.checked)}
        className="mt-0.5 shrink-0"
        aria-label={NEWSLETTER_CONSENT_COPY}
      />
      <span>{NEWSLETTER_CONSENT_COPY}</span>
    </label>
  );
}