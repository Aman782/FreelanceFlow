import { clientsApi } from '../api/endpoints.js';
import { useApi } from './useApi.js';

/** All the user's clients, sorted by name, for <select> menus in forms and filters (max 100). */
export function useClientOptions() {
  return useApi((signal) => clientsApi.list({ limit: 100, sort: 'name' }, signal), []);
}
