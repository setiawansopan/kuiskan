// Cloudflare Web Analytics (gratis, tanpa cookie, tanpa sidik jari): kunjungan, wilayah, perangkat, lama kunjungan.
// Aktif hanya bila token disetel lewat variabel lingkungan VITE_CF_ANALYTICS_TOKEN (Netlify > Site configuration > Environment variables).
// Pengunjung yang mengaktifkan "Do Not Track" tidak dihitung.
const TOKEN = String((import.meta.env && import.meta.env.VITE_CF_ANALYTICS_TOKEN) || '').trim();
export const TOKEN_VALID = /^[0-9a-f]{16,64}$/i.test(TOKEN);
export const cfAktif = TOKEN_VALID;

export function pasangCfAnalytics(dokumen = document, nav = navigator) {
  if (!TOKEN_VALID || dokumen.getElementById('cf-beacon')) return false;
  if (nav && (nav.doNotTrack === '1' || window.doNotTrack === '1')) return false;
  const s = dokumen.createElement('script');
  s.id = 'cf-beacon'; s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: TOKEN }));
  dokumen.head.appendChild(s);
  return true;
}
