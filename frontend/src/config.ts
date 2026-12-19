// Backend address. Override per environment with VITE_API_URL (e.g. in .env.local: VITE_API_URL=http://localhost:8080).
const DEFAULT_API = 'https://xmas-village-api.onrender.com';
export const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) || DEFAULT_API).replace(/\/+$/, '');
/** WebSocket endpoint; VITE_WS_URL overrides, otherwise derived from the API address. */
export const WS_URL = ((import.meta.env.VITE_WS_URL as string | undefined) || API_URL.replace(/^http/, 'ws') + '/ws').replace(/\/+$/, '');
