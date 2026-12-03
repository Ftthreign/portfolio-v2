export function createTechStackPicker(
  checkboxes: HTMLInputElement[],
  customInput: HTMLInputElement | null,
  countEl: HTMLElement | null,
) {
  const getSelected = (): string[] => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const cb of checkboxes) {
      if (cb.checked) {
        const val = cb.value.trim();
        const key = val.toLowerCase();
        if (val && !seen.has(key)) {
          seen.add(key);
          result.push(val);
        }
      }
    }
    for (const raw of (customInput?.value || "").split(",")) {
      const val = raw.trim();
      const key = val.toLowerCase();
      if (val && !seen.has(key)) {
        seen.add(key);
        result.push(val);
      }
    }
    return result;
  };

  const updateCount = () => {
    if (countEl) {
      countEl.textContent = `${getSelected().length} selected`;
    }
  };

  const setSelection = (stackList: string[]) => {
    const matchedLower = new Set<string>();
    checkboxes.forEach((cb) => {
      const cbLower = cb.value.trim().toLowerCase();
      const isMatch = stackList.some((t) => t.trim().toLowerCase() === cbLower);
      cb.checked = isMatch;
      if (isMatch) matchedLower.add(cbLower);
    });
    if (customInput) {
      const unmatched = stackList.filter(
        (t) => !matchedLower.has(t.trim().toLowerCase()),
      );
      customInput.value = unmatched.join(", ");
    }
    updateCount();
  };

  const reset = () => {
    checkboxes.forEach((cb) => {
      cb.checked = false;
    });
    if (customInput) customInput.value = "";
    updateCount();
  };

  checkboxes.forEach((cb) => cb.addEventListener("change", updateCount));
  customInput?.addEventListener("input", updateCount);

  return { getSelected, setSelection, reset, updateCount };
}
