"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/** What the confirm modal says: a title, what will happen as short points, and the two buttons. */
export type ConfirmOptions = {
  title: string;
  points: ReactNode[];
  confirmLabel: string;
  cancelLabel?: string;
  /** Red confirm button for actions that sell, close or cannot be undone. */
  tone?: "primary" | "danger";
};

/**
 * Zolva's own confirm modal, in place of the browser's window.confirm pop-up (owner's rule: no browser pop-ups).
 * `confirm(options)` opens it and resolves true on confirm, false on cancel, Escape or a click outside;
 * render `dialog` once in the component. Same .modal styles as the agent page dialogs.
 *
 *   const { confirm, dialog } = useConfirm();
 *   if (!(await confirm({ title: "Archive this agent?", points: [...], confirmLabel: "Archive", tone: "danger" }))) return;
 */
export function useConfirm(): { confirm: (options: ConfirmOptions) => Promise<boolean>; dialog: ReactNode } {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((answer: boolean) => void) | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const confirm = useCallback((next: ConfirmOptions) => {
    // A second ask while one is open answers the first with "no".
    resolver.current?.(false);
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  // Every way out goes through here and unmounts the dialog. Nothing waits for the dialog's own "close" event:
  // it fires a task later, after a quick next ask could already have opened, and would answer that one instead.
  const answer = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (options && dialog && !dialog.open) dialog.showModal();
  }, [options]);

  // An unmount with the modal open counts as "no", so no caller waits forever.
  useEffect(() => () => resolver.current?.(false), []);

  const dialog = options ? (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-label={options.title}
      onCancel={(event) => {
        // Escape: answer "no" here rather than letting the browser close it on its own.
        event.preventDefault();
        answer(false);
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) answer(false);
      }}
    >
      <div className="modal__body">
        <h2 className="modal__title">{options.title}</h2>
        <ul className="modal__list">
          {options.points.map((point, index) => (
            <li key={index}>{point}</li>
          ))}
        </ul>
        <div className="modal__actions">
          <button className="button button--ghost" type="button" onClick={() => answer(false)}>
            {options.cancelLabel ?? "Cancel"}
          </button>
          <button className={`button ${options.tone === "danger" ? "button--danger" : "button--primary"}`} type="button" onClick={() => answer(true)}>
            {options.confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  ) : null;

  return { confirm, dialog };
}
