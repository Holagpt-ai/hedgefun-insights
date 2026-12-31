import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import "./mobile.css";

/**
 * Mobile bottom sheet (or full screen). Radix Dialog underneath supplies focus
 * trap, focus restore, Escape, backdrop dismissal and scroll lock.
 */
export function MobileSheet({ open, onOpenChange, title, children, full = false, closeLabel = "Close" }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string;
  children: ReactNode; full?: boolean; closeLabel?: string;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        hideCloseButton
        aria-describedby={undefined}
        className={cn("m-scope m-sheet", full && "m-sheet-full")}
      >
        <div className="m-sheet-head">
          <SheetTitle className="m-sheet-title">{title}</SheetTitle>
          <button type="button" className="m-icon-button" aria-label={closeLabel} onClick={() => onOpenChange(false)}>
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <div className="m-sheet-body">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
