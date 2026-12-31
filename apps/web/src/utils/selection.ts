/**
 * Pure immutable helpers for multi-row checkbox selection (tables, card grids).
 */
export function toggleSelection(selectedIds: string[], id: string): string[] {
  return selectedIds.includes(id)
    ? selectedIds.filter((item) => item !== id)
    : [...selectedIds, id];
}

export function areAllVisibleSelected(
  selectedIds: string[],
  visibleIds: string[],
): boolean {
  if (visibleIds.length === 0) return false;
  const selectedSet = new Set(selectedIds);
  return visibleIds.every((id) => selectedSet.has(id));
}

export function areSomeVisibleSelected(
  selectedIds: string[],
  visibleIds: string[],
): boolean {
  if (visibleIds.length === 0) return false;
  const selectedSet = new Set(selectedIds);
  const count = visibleIds.filter((id) => selectedSet.has(id)).length;
  return count > 0 && count < visibleIds.length;
}

export function toggleSelectAll(
  selectedIds: string[],
  visibleIds: string[],
): string[] {
  if (visibleIds.length === 0) return selectedIds;
  const visibleSet = new Set(visibleIds);
  if (areAllVisibleSelected(selectedIds, visibleIds)) {
    return selectedIds.filter((id) => !visibleSet.has(id));
  }
  return Array.from(new Set([...selectedIds, ...visibleIds]));
}

export function pruneStaleSelections(
  selectedIds: string[],
  validIds: string[],
): string[] {
  if (selectedIds.length === 0) return selectedIds;
  const validSet = new Set(validIds);
  const next = selectedIds.filter((id) => validSet.has(id));
  return next.length === selectedIds.length ? selectedIds : next;
}
