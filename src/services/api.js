/**
 * src/services/api.js
 * Capa de servicio — todas las llamadas al backend FCPN en un solo lugar.
 *
 * Variables de entorno (.env):
 *   VITE_API_URL=http://localhost:8000
 */

const BASE = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

// ── Base fetch ────────────────────────────────────────────────────────────────
async function request(path, options = {}) {
  const url = `${BASE}${path}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });

  if (!res.ok) {
    let detail = `Error ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail ?? detail;
    } catch (_) {}
    throw new Error(detail);
  }

  return res.json();
}

// ── Agents ────────────────────────────────────────────────────────────────────
export const agentsApi = {
  /** Retorna { total, agents[] } */
  list: (onlineOnly = false) =>
    request(`/agents${onlineOnly ? "?online_only=true" : ""}`),

  /** Retorna un Agent con onboarding completo */
  get: (agentId) => request(`/agents/${agentId}`),
};

// ── Chat ──────────────────────────────────────────────────────────────────────
/**
 * @param {object} payload
 * @param {string} payload.agent_id
 * @param {string} payload.message
 * @param {Array}  payload.history      — [{ role, content, timestamp }]
 * @param {string} [payload.session_id]
 * @returns {Promise<ChatResponse>}
 */
export const chatApi = {
  send: (payload) =>
    request("/chat", { method: "POST", body: JSON.stringify(payload) }),
};

// ── Resources ─────────────────────────────────────────────────────────────────
export const resourcesApi = {
  /** Retorna { total, featured[], all_files[] } */
  list: (category = null) =>
    request(`/resources${category ? `?category=${encodeURIComponent(category)}` : ""}`),
};

// ── Health ────────────────────────────────────────────────────────────────────
export const healthApi = {
  check: () => request("/health"),
};