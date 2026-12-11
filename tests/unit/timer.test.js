import { describe, it, expect } from 'vitest';
import { formatWaktu, hitungDetik, sisaDetik, tahapTimer, kemajuan, PRESET_MENIT, BATAS_TIMER } from '../../src/lib/timer.js';
import { SUARA_ALARM, DAFTAR_SUARA, suaraValid, mainkanPola, pemutarAlarm } from '../../src/lib/alarm.js';

describe('formatWaktu', () => {
  it('menit:detik, dan jam bila lebih dari satu jam', () => {
    expect(formatWaktu(0)).toBe('00:00');
    expect(formatWaktu(5)).toBe('00:05');
    expect(formatWaktu(300)).toBe('05:00');
    expect(formatWaktu(3599)).toBe('59:59');
    expect(formatWaktu(3725)).toBe('1:02:05');
  });
  it('masukan aneh tidak merusak tampilan', () => {
    expect(formatWaktu(-4)).toBe('00:00');
    expect(formatWaktu('x')).toBe('00:00');
    expect(formatWaktu(61.9)).toBe('01:01');
  });
});

describe('hitungDetik', () => {
  it('menit dan detik digabung', () => {
    expect(hitungDetik(5, 0)).toBe(300);
    expect(hitungDetik('2', '30')).toBe(150);
    expect(hitungDetik('', '45')).toBe(45);
    expect(hitungDetik(1)).toBe(60);
  });
  it('menolak nol, negatif, pecahan, bukan angka, dan lebih dari 3 jam', () => {
    expect(hitungDetik(0, 0)).toBeNull();
    expect(hitungDetik('', '')).toBeNull();
    expect(hitungDetik(-1, 0)).toBeNull();
    expect(hitungDetik(1.5, 0)).toBeNull();
    expect(hitungDetik('abc', 0)).toBeNull();
    expect(hitungDetik(181, 0)).toBeNull();
    expect(hitungDetik(180, 0)).toBe(BATAS_TIMER.maksDetik);
    expect(hitungDetik(0, 1)).toBe(1);
  });
  it('preset semuanya sah', () => { for (const m of PRESET_MENIT) expect(hitungDetik(m, 0)).toBe(m * 60); });
});

describe('sisaDetik, tahap, kemajuan', () => {
  it('dibulatkan ke atas: tepat 0 hanya saat habis', () => {
    expect(sisaDetik(10_000, 0)).toBe(10);
    expect(sisaDetik(10_000, 9_001)).toBe(1);
    expect(sisaDetik(10_000, 10_000)).toBe(0);
    expect(sisaDetik(10_000, 99_000)).toBe(0);
  });
  it('tahap berubah mendekati akhir', () => {
    expect(tahapTimer(300, 300)).toBe('normal');
    expect(tahapTimer(60, 300)).toBe('hampir');
    expect(tahapTimer(61, 300)).toBe('normal');       // seperempat dari 300 = 75, tetapi dibatasi satu menit
    expect(tahapTimer(40, 120)).toBe('normal');       // seperempat dari 120 = 30
    expect(tahapTimer(10, 300)).toBe('kritis');
    expect(tahapTimer(0, 300)).toBe('habis');
    expect(tahapTimer(30, 120)).toBe('hampir');
    expect(tahapTimer(8, 30)).toBe('kritis');        // timer pendek: 10 detik terakhir langsung kritis
    expect(tahapTimer(3600, 7200)).toBe('normal');    // batas "hampir" paling banyak satu menit
  });
  it('kemajuan 0..1', () => {
    expect(kemajuan(300, 300)).toBe(0);
    expect(kemajuan(150, 300)).toBe(0.5);
    expect(kemajuan(0, 300)).toBe(1);
    expect(kemajuan(5, 0)).toBe(0);
    expect(kemajuan(999, 300)).toBe(0);
  });
});

describe('pola alarm', () => {
  it('tiap suara punya nama dan pola yang masuk akal; senyap tidak berbunyi', () => {
    for (const [id, s] of Object.entries(SUARA_ALARM)) {
      expect(s.nama).toBeTruthy();
      const pola = s.pola();
      if (id === 'senyap') { expect(pola).toEqual([]); continue; }
      expect(pola.length).toBeGreaterThan(2);
      const akhir = Math.max(...pola.map(n => n.t + n.d));
      expect(akhir).toBeLessThanOrEqual(s.panjang + 0.01);
      for (const n of pola) { expect(n.f).toBeGreaterThan(100); expect(n.d).toBeGreaterThan(0); expect(n.v).toBeGreaterThan(0); expect(n.v).toBeLessThanOrEqual(1); }
    }
    expect(DAFTAR_SUARA.map(d => d.id)).toEqual(Object.keys(SUARA_ALARM));
  });
  it('suaraValid menolak id asing dan kembali ke bel', () => {
    expect(suaraValid('lonceng')).toBe('lonceng');
    expect(suaraValid('aneh')).toBe('bel');
    expect(suaraValid(undefined)).toBe('bel');
  });
});

// AudioContext tiruan yang hanya mencatat apa yang dibuat.
function ctxTiruan() {
  const c = { currentTime: 10, state: 'running', destination: {}, osilator: [], gain: [], resume: () => Promise.resolve() };
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  c.createGain = () => { const g = { gain: param(), connect() {}, disconnect() {} }; c.gain.push(g); return g; };
  c.createOscillator = () => { const o = { type: '', frequency: { value: 0 }, mulai: null, henti: null, connect() {}, disconnect() {}, start(t) { this.mulai = t; }, stop(t) { this.henti = t; } }; c.osilator.push(o); return o; };
  return c;
}

describe('mainkanPola dan pemutarAlarm', () => {
  it('menjadwalkan satu osilator per not (dua bila ada harmonik) mulai dari waktu ctx', () => {
    const c = ctxTiruan();
    mainkanPola(c, 'bel', 0.8);
    expect(c.osilator).toHaveLength(SUARA_ALARM.bel.pola().length);
    expect(Math.min(...c.osilator.map(o => o.mulai))).toBeGreaterThanOrEqual(10);
    expect(c.osilator.every(o => o.henti > o.mulai)).toBe(true);
    const d = ctxTiruan();
    mainkanPola(d, 'lonceng', 0.8);
    expect(d.osilator).toHaveLength(SUARA_ALARM.lonceng.pola().length * 2);
  });
  it('fungsi penghenti menghentikan semua osilator', () => {
    const c = ctxTiruan(); let berhenti = 0;
    const asli = c.createOscillator; c.createOscillator = () => { const o = asli(); const s = o.stop; o.stop = t => { berhenti++; s.call(o, t); }; return o; };
    const stop = mainkanPola(c, 'bip', 0.5);
    const n = c.osilator.length; berhenti = 0;
    stop();
    expect(berhenti).toBe(n);
  });
  it('suara senyap tidak membuat audio sama sekali', () => {
    let dibuat = 0;
    const p = pemutarAlarm(() => { dibuat++; return ctxTiruan(); });
    p.main('senyap', 0.7);
    expect(dibuat).toBe(0);
  });
  it('tanpa dukungan audio, main tidak melempar galat', () => {
    const p = pemutarAlarm(() => { throw new Error('tidak ada audio'); });
    expect(() => { p.buka(); p.main('bel', 0.7); p.henti(); }).not.toThrow();
  });
});
