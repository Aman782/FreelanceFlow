import { useSyncExternalStore } from 'react';
import { isServerWaking, subscribeToServerWaking } from '../api/http.js';

/** true while any request is waiting for a sleeping server to wake up (see api/http.js). */
export function useServerWaking() {
  return useSyncExternalStore(subscribeToServerWaking, isServerWaking);
}
