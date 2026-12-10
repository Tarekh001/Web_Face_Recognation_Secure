// src/config/api.js
// Satu tempat untuk konfigurasi URL API.
// Default '/api' agar otomatis mengikuti domain/host yang dibuka (via Vite proxy / Nginx).
// Jika web dibuka dari domain publik (mis. https://asng-lintas.tangerangkab.my.id)
// tetapi VITE_API_BASE masih menunjuk ke 127.0.0.1/localhost, otomatis fallback ke '/api'
// agar tidak diblokir browser (CORS loopback / Mixed Content).

const rawApiBase = (import.meta.env.VITE_API_BASE || '').trim();
const isBrowserRemote =
  typeof window !== 'undefined' &&
  !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
const pointsToLoopback = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(rawApiBase);

const API_BASE =
  !rawApiBase || (isBrowserRemote && pointsToLoopback)
    ? '/api'
    : rawApiBase.replace(/\/+$/, '');

export default API_BASE;
