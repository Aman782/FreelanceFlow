import { CloudOff, LoaderCircle } from 'lucide-react';
import { useServerWaking } from '../../hooks/useServerWaking.js';
import Button from '../ui/Button.jsx';

const WAKING_MESSAGE = 'Waking up the server… On the free hosting plan this can take up to a minute.';

/** Thin banner under the top bar while a request waits for a sleeping server. */
export function ServerWakingBanner() {
  const waking = useServerWaking();
  if (!waking) return null;
  return (
    <div role="status" className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 sm:px-6 lg:px-8">
      <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" />
      {WAKING_MESSAGE}
    </div>
  );
}

/** Whole-screen loader while the session is checked on first load. */
export function FullPageLoader() {
  const waking = useServerWaking();
  return (
    <div role="status" className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <LoaderCircle className="size-8 animate-spin text-indigo-600" aria-hidden="true" />
      <p className="text-sm text-slate-600">{waking ? WAKING_MESSAGE : 'Loading FreelanceFlow…'}</p>
    </div>
  );
}

/** Shown when the API can't be reached at all during the session check. */
export function ConnectionError({ error, onRetry }) {
  return (
    <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
        <CloudOff className="size-6" aria-hidden="true" />
      </div>
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Can't reach FreelanceFlow</h1>
        <p className="mt-1 max-w-sm text-sm text-slate-600">{error?.message ?? 'Please check your connection.'}</p>
      </div>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  );
}
