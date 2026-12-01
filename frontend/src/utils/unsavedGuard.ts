export function attachUnsavedGuard(
  form: HTMLFormElement | null,
): { markClean: () => void; cleanup: () => void } {
  if (!form) {
    return { markClean: () => {}, cleanup: () => {} };
  }

  let isDirty = false;

  const markDirty = () => {
    isDirty = true;
  };

  const markClean = () => {
    isDirty = false;
  };

  const onBeforeUnload = (e: BeforeUnloadEvent) => {
    if (!isDirty) return;
    e.preventDefault();
  };

  form.addEventListener('input', markDirty);
  form.addEventListener('change', markDirty);
  window.addEventListener('beforeunload', onBeforeUnload);

  return {
    markClean,
    cleanup: () => {
      form.removeEventListener('input', markDirty);
      form.removeEventListener('change', markDirty);
      window.removeEventListener('beforeunload', onBeforeUnload);
    },
  };
}
