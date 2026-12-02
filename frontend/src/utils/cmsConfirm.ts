export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
}

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  const modal = document.getElementById("cms-confirm-modal");
  const titleEl = document.getElementById("cms-confirm-title");
  const descEl = document.getElementById("cms-confirm-desc");
  const cancelBtn = document.getElementById(
    "cms-confirm-cancel",
  ) as HTMLButtonElement | null;
  const confirmBtn = document.getElementById(
    "cms-confirm-ok",
  ) as HTMLButtonElement | null;
  const backdrop = document.getElementById("cms-confirm-backdrop");

  if (!modal || !titleEl || !descEl || !cancelBtn || !confirmBtn) {
    return Promise.resolve(false);
  }

  const prevFocused = document.activeElement as HTMLElement | null;
  titleEl.textContent = options.title || "Confirm Action";
  descEl.textContent = options.message;
  confirmBtn.textContent = options.confirmText || "Delete";
  cancelBtn.textContent = options.cancelText || "Cancel";

  modal.classList.remove("hidden");
  modal.classList.add("flex");
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => cancelBtn.focus());

  return new Promise<boolean>((resolve) => {
    let settled = false;

    const cleanup = () => {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
      document.body.style.overflow = "";
      cancelBtn.removeEventListener("click", onCancel);
      confirmBtn.removeEventListener("click", onConfirm);
      backdrop?.removeEventListener("click", onCancel);
      document.removeEventListener("keydown", onKeyDown);
      prevFocused?.focus();
    };

    const finish = (result: boolean) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onCancel = () => finish(false);
    const onConfirm = () => finish(true);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish(false);
      }
    };

    cancelBtn.addEventListener("click", onCancel);
    confirmBtn.addEventListener("click", onConfirm);
    backdrop?.addEventListener("click", onCancel);
    document.addEventListener("keydown", onKeyDown);
  });
}
