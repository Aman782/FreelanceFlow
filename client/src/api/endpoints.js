import { request } from './http.js';

/**
 * One small object per API resource. Components call these instead of
 * building URLs themselves, so every endpoint path lives in this one file.
 * Each call resolves to the API's JSON: { data } or { data, meta }.
 */

export const authApi = {
  me: (signal) => request('/auth/me', { signal }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  register: (body) => request('/auth/register', { method: 'POST', body }),
  logout: () => request('/auth/logout', { method: 'POST' }),
};

export const dashboardApi = {
  summary: (query, signal) => request('/dashboard/summary', { query, signal }),
};

export const clientsApi = {
  list: (query, signal) => request('/clients', { query, signal }),
  get: (id, signal) => request(`/clients/${id}`, { signal }),
  create: (body) => request('/clients', { method: 'POST', body }),
  update: (id, body) => request(`/clients/${id}`, { method: 'PATCH', body }),
  remove: (id) => request(`/clients/${id}`, { method: 'DELETE' }),
};

export const projectsApi = {
  list: (query, signal) => request('/projects', { query, signal }),
  get: (id, signal) => request(`/projects/${id}`, { signal }),
  create: (body) => request('/projects', { method: 'POST', body }),
  update: (id, body) => request(`/projects/${id}`, { method: 'PATCH', body }),
  remove: (id) => request(`/projects/${id}`, { method: 'DELETE' }),
  addPayment: (id, body) => request(`/projects/${id}/payments`, { method: 'POST', body }),
  removePayment: (id, paymentId) => request(`/projects/${id}/payments/${paymentId}`, { method: 'DELETE' }),
};

export const followUpsApi = {
  list: (query, signal) => request('/follow-ups', { query, signal }),
  create: (body) => request('/follow-ups', { method: 'POST', body }),
  update: (id, body) => request(`/follow-ups/${id}`, { method: 'PATCH', body }),
  remove: (id) => request(`/follow-ups/${id}`, { method: 'DELETE' }),
};
