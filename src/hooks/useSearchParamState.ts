import { useCallback, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import type { DashboardSearchParams } from "@/config/searchParams";

/**
 * React state backed by a TanStack Router URL search param.
 * Updates both local state and the URL (using `replace: true`), and syncs when
 * the URL changes externally (e.g. back/forward navigation).
 */
export function useSearchParamState<K extends keyof DashboardSearchParams>(
  key: K,
  defaultValue: string,
): [string, React.Dispatch<React.SetStateAction<string>>] {
  const search = useSearch({ strict: false }) as DashboardSearchParams | undefined;
  const navigate = useNavigate();

  const urlValue = search?.[key];
  const [value, setLocalValue] = useState<string>(urlValue ?? defaultValue);
  const [prevUrlValue, setPrevUrlValue] = useState<string | undefined>(urlValue);

  if (urlValue !== prevUrlValue) {
    setPrevUrlValue(urlValue);
    setLocalValue(urlValue ?? defaultValue);
  }

  const setValue: React.Dispatch<React.SetStateAction<string>> = useCallback(
    (updater) => {
      const next = typeof updater === "function" ? updater(value) : updater;
      setLocalValue(next);

      const nextUrlValue = next === defaultValue ? undefined : next;
      void navigate({
        search: ((prev: DashboardSearchParams | undefined) => ({
          ...(prev ?? {}),
          [key]: nextUrlValue,
        })) as never,
        replace: true,
      });
    },
    [defaultValue, key, navigate, value],
  );

  return [value, setValue];
}
