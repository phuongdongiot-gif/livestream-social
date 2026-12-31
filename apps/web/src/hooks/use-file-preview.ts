'use client';

import { useCallback, useEffect, useState } from 'react';
import { validateProofImage } from '@/utils/file';

export function useFilePreview() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const selectFile = useCallback(
    (picked: File | null, customError?: string | null) => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);

      if (!picked) {
        setFile(null);
        setPreviewUrl(null);
        setError(customError ?? null);
        return;
      }

      const check = validateProofImage(picked);
      if (!check.valid) {
        setFile(null);
        setPreviewUrl(null);
        setError(check.error);
        return;
      }

      setFile(picked);
      setPreviewUrl(URL.createObjectURL(picked));
      setError(null);
    },
    [previewUrl],
  );

  const reset = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setError(null);
  }, [previewUrl]);

  return { file, previewUrl, error, setError, selectFile, reset };
}
