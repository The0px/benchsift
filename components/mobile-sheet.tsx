import { type ReactNode, type RefObject } from "react";
import { Dialog } from "radix-ui";
import { X } from "./icons";
import { useI18n } from "@/lib/i18n";

/** Radix owns focus trapping, Escape, scroll locking and focus restoration. */
export function MobileSheet({ open, onOpenChange, title, children, returnFocus }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; children: ReactNode; returnFocus: RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useI18n();
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal>
      <Dialog.Overlay className="catalog-sheet-overlay fixed inset-0 z-50 bg-black/45" />
      <Dialog.Content aria-describedby={undefined} onEscapeKeyDown={(event) => { if (document.querySelector("[data-combobox-open]")) event.preventDefault(); }} onCloseAutoFocus={(event) => { event.preventDefault(); returnFocus.current?.focus({ preventScroll: true }); }} className="catalog-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-2xl border bg-card text-foreground shadow-xl focus:outline-none sm:inset-x-auto sm:right-4 sm:top-20 sm:bottom-auto sm:max-h-[calc(100dvh-6rem)] sm:w-96 sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between border-b px-4 py-2">
          <Dialog.Title className="text-base font-semibold">{title}</Dialog.Title>
          <Dialog.Close className="flex size-11 items-center justify-center rounded-lg hover:bg-muted" aria-label={t.mobile.close}><X className="size-5" /></Dialog.Close>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain">{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
