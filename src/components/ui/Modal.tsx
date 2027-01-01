import { useCopy } from "../../app/providers";
import { useRef, useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
export function Modal({
  blocked,
  closeLabel,
  lang,
  title,
  onClose,
  children,
}: {
  blocked?: ReactNode;
  closeLabel?: string;
  lang?: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const L = useCopy();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const trigger = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      lang={lang}
      aria-label={title}
      onKeyDown={(e) => {
        if (
          e.key === "Escape" &&
          !e.defaultPrevented &&
          !e.nativeEvent.isComposing
        ) {
          e.preventDefault();
          if (!e.repeat) onClose();
        }
      }}
      onClose={(e) => {
        // Some platform dismissals cannot be cancelled. A mounted editor
        // still owns its draft until its parent accepts the close request.
        const dialog = e.currentTarget;
        if (dialog.isConnected && !dialog.open) dialog.showModal();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <section>
        <div className="row spread">
          <h2>{title}</h2>
          <button
            className="icon"
            aria-label={closeLabel ?? L("close")}
            onClick={onClose}
          >
            <X />
          </button>
        </div>
        {blocked}
        <fieldset disabled={!!blocked}>{children}</fieldset>
      </section>
    </dialog>
  );
}
