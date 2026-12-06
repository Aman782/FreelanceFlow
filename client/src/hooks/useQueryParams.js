import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDebouncedValue } from './useDebouncedValue.js';

/**
 * List filters live in the URL (?q=acme&status=active&page=2), not in
 * component state. That way the back button works, a refresh keeps your
 * filters, and a filtered view can be bookmarked or shared.
 */
export function useQueryParams() {
  const [searchParams, setSearchParams] = useSearchParams();

  const get = useCallback((key, fallback = '') => searchParams.get(key) ?? fallback, [searchParams]);

  /** update({ status: 'active' }) sets params; '' or null removes them. Changing a filter resets to page 1. */
  const update = useCallback(
    (changes) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(changes)) {
            if (value === '' || value === null || value === undefined) next.delete(key);
            else next.set(key, String(value));
          }
          if (!('page' in changes)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return { get, update };
}

/**
 * A search box bound to a URL param. Typing updates the box immediately; the
 * URL (and so the API request) updates 300 ms after the user stops typing.
 * Returns [text, setText, appliedSearch].
 */
export function useSearchParamInput(key = 'q') {
  const { get, update } = useQueryParams();
  const applied = get(key);
  const [text, setText] = useState(applied);
  const debounced = useDebouncedValue(text, 300);

  useEffect(() => {
    if (debounced !== applied) update({ [key]: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  // Back/forward navigation changed the URL: show that search in the box.
  useEffect(() => {
    if (applied !== debounced) setText(applied);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applied]);

  return [text, setText, applied];
}

/**
 * Runs `open` once when ?new=1 is in the URL, then removes the param.
 * Lets other pages link straight to "add a client" (/clients?new=1).
 */
export function useOpenFromQuery(open) {
  const { get, update } = useQueryParams();
  const requested = get('new') === '1';

  useEffect(() => {
    if (!requested) return;
    open();
    update({ new: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested]);
}
