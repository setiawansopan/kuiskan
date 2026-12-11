// Pilihan timer (lama waktu, suara alarm) yang disimpan di browser guru, dipakai tab Timer di dasbor dan layar timer.
import { suaraValid } from './alarm.js';
import { hitungDetik } from './timer.js';

const KUNCI = 'kuiskan-timer';
export const TOTAL_BAWAAN = 300;

export function bacaPilihan() {
  let a = {};
  try { a = JSON.parse(localStorage.getItem(KUNCI) || '{}') || {}; } catch (e) { a = {}; }
  return {
    suara: suaraValid(a.suara), ulang: a.ulang === true,
    volume: typeof a.volume === 'number' ? Math.min(1, Math.max(0, a.volume)) : 0.7,
    total: Number.isInteger(a.total) && hitungDetik(0, a.total) ? a.total : TOTAL_BAWAAN
  };
}
export const simpanPilihan = p => { try { localStorage.setItem(KUNCI, JSON.stringify(p)); } catch (e) { /* abaikan */ } };

// Penanda sekali pakai: layar timer langsung berjalan bila dibuka dari tombol "Mulai timer" di dasbor.
export const permintaan = { mulai: false };
