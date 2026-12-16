// Cliente HTTP único para el backend. Todas las rutas son relativas (/api/...):
// en desarrollo Vite las redirige al backend y en producción Flask sirve este frontend.
const SESSION_KEY = 'espe_session';
const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export function writeSession(session) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function request(path, { method = 'GET', body, query } = {}) {
  const headers = {};
  const session = readSession();
  if (session?.token) headers.Authorization = `Bearer ${session.token}`;

  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let url = BASE_URL + path;
  if (query) {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') params.set(key, String(value).trim());
    });
    const text = params.toString();
    if (text) url += `?${text}`;
  }

  let response;
  try {
    response = await fetch(url, { method, headers, body: payload });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.', 0);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && session) window.dispatchEvent(new Event('espe:unauthorized'));
    throw new ApiError(data.error || data.message || `Error ${response.status}`, response.status);
  }
  return data;
}
