// Timer kelas: fungsi murni (tanpa DOM dan audio) supaya mudah diuji.
export const PRESET_MENIT = [1, 2, 3, 5, 10, 15, 20, 30];
export const BATAS_TIMER = { minDetik: 1, maksDetik: 3 * 60 * 60 };

const dua = n => String(n).padStart(2, '0');

// 300 -> "05:00"; 3725 -> "1:02:05".
export function formatWaktu(detik) {
  const d = Math.max(0, Math.floor(Number(detik) || 0)), j = Math.floor(d / 3600), m = Math.floor((d % 3600) / 60), s = d % 60;
  return j ? `${j}:${dua(m)}:${dua(s)}` : `${dua(m)}:${dua(s)}`;
}

// Menit dan detik dari kolom isian menjadi jumlah detik, atau null bila tidak sah (kosong, negatif, pecahan, di luar batas).
export function hitungDetik(menit, detik = 0) {
  const t = v => (v === '' || v == null ? 0 : Number(v));
  const m = t(menit), s = t(detik);
  if (![m, s].every(x => Number.isInteger(x) && x >= 0)) return null;
  const total = m * 60 + s;
  return total >= BATAS_TIMER.minDetik && total <= BATAS_TIMER.maksDetik ? total : null;
}

// Sisa detik (dibulatkan ke atas, jadi 0 hanya saat benar-benar habis) untuk timer yang berakhir pada `akhirMs`.
export const sisaDetik = (akhirMs, sekarangMs) => Math.max(0, Math.ceil((akhirMs - sekarangMs) / 1000));

// Tahap tampilan: normal, hampir (seperempat terakhir, paling banyak satu menit), kritis (10 detik terakhir), habis.
export function tahapTimer(sisa, total) {
  if (sisa <= 0) return 'habis';
  if (sisa <= 10) return 'kritis';
  if (sisa <= Math.min(60, Math.ceil(total * 0.25))) return 'hampir';
  return 'normal';
}

// Bagian waktu yang sudah berjalan (0..1) untuk batang kemajuan.
export const kemajuan = (sisa, total) => (total > 0 ? Math.min(1, Math.max(0, 1 - sisa / total)) : 0);
