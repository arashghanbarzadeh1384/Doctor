"use client";

import { useCallback, useState } from "react";
import { getUserFriendlyErrorMessage } from "@/lib/error-messages";
import { showErrorToast } from "@/lib/toasts";

export function useSafeErrorState(): [string | null, (error: unknown) => void] {
  const [error, setError] = useState<string | null>(null);

  const setSafeError = useCallback((value: unknown) => {
    if (value === null || value === undefined || value === "") {
      setError(null);
      return;
    }
    const message = getUserFriendlyErrorMessage(value);
    setError(message);
    showErrorToast(message);
  }, []);

  return [error, setSafeError];
}
