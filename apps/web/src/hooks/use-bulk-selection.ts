'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  areAllVisibleSelected,
  areSomeVisibleSelected,
  pruneStaleSelections,
  toggleSelectAll,
  toggleSelection,
} from '@/utils/selection';

export function useBulkSelection(visibleIds: string[]) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    setSelectedIds((prev) => pruneStaleSelections(prev, visibleIds));
  }, [visibleIds]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allSelected = useMemo(
    () => areAllVisibleSelected(selectedIds, visibleIds),
    [selectedIds, visibleIds],
  );
  const someSelected = useMemo(
    () => areSomeVisibleSelected(selectedIds, visibleIds),
    [selectedIds, visibleIds],
  );

  const isSelected = useCallback(
    (id: string) => selectedSet.has(id),
    [selectedSet],
  );

  const toggleOne = useCallback((id: string) => {
    setSelectedIds((prev) => toggleSelection(prev, id));
  }, []);

  const toggleAll = useCallback(() => {
    setSelectedIds((prev) => toggleSelectAll(prev, visibleIds));
  }, [visibleIds]);

  const clear = useCallback(() => {
    setSelectedIds([]);
  }, []);

  return {
    selectedIds,
    selectedCount: selectedIds.length,
    allSelected,
    someSelected,
    isSelected,
    toggleOne,
    toggleAll,
    clear,
  };
}
