// API client. Auth headers come from auth-context (real Firebase token in prod, dev header in dev).
import { authHeaders } from './auth-context';
const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

export async function apiGet<T>(path: string, tenantId?: string | null): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { headers: await authHeaders(tenantId), cache: 'no-store' });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json();
}
export async function apiPost<T>(path: string, body: unknown, tenantId?: string | null): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { method: 'POST', headers: await authHeaders(tenantId), body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json();
}
