// Bunyi alarm timer, dibuat langsung dengan Web Audio (tanpa berkas suara).
// Pola tiap bunyi berupa data murni (bisa diuji); bagian yang memakai AudioContext hanya di mainkanPola.

// Satu not: t = detik sejak awal, d = lama, f = frekuensi (Hz), j = bentuk gelombang, v = kekerasan relatif (0..1),
// h = bagian nada tambahan (harmonik) bila ada, rel = lama peluruhan.
const not = (t, f, d, j = 'sine', v = 1, h = null) => ({ t, f, d, j, v, ...(h ? { h } : {}) });

export const SUARA_ALARM = {
  bel: {
    nama: 'Bel sekolah', panjang: 2.6,
    pola: () => Array.from({ length: 10 }, (_, i) => not(i * 0.25, i % 2 ? 1320 : 1760, 0.2, 'square', 0.55))
  },
  lonceng: {
    nama: 'Lonceng', panjang: 3.4,
    pola: () => [523.25, 659.25, 783.99].map((f, i) => not(i * 0.7, f, 1.4, 'sine', 0.9, 2.76))
  },
  bip: {
    nama: 'Bip-bip digital', panjang: 2.2,
    pola: () => Array.from({ length: 5 }, (_, i) => not(i * 0.4, 1000, 0.18, 'square', 0.5))
  },
  fanfare: {
    nama: 'Fanfare', panjang: 2.4,
    pola: () => [523.25, 659.25, 783.99, 1046.5].map((f, i) => not(i * 0.2, f, i === 3 ? 1.1 : 0.28, 'triangle', 0.9))
  },
  senyap: { nama: 'Tanpa suara (hanya layar)', panjang: 0, pola: () => [] }
};
export const DAFTAR_SUARA = Object.entries(SUARA_ALARM).map(([id, s]) => ({ id, nama: s.nama }));
export const suaraValid = id => (SUARA_ALARM[id] ? id : 'bel');

// Memutar satu putaran pola pada AudioContext `ctx` mulai dari ctx.currentTime + jeda. Mengembalikan fungsi penghenti.
export function mainkanPola(ctx, id, volume = 0.7, jeda = 0.02) {
  const s = SUARA_ALARM[suaraValid(id)], v = Math.min(1, Math.max(0, Number(volume) || 0)), node = [];
  const awal = ctx.currentTime + jeda;
  for (const n of s.pola()) {
    const a = awal + n.t, selesai = a + n.d;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v * n.v * 0.5), a + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, selesai);
    g.connect(ctx.destination);
    for (const [frek, skala] of [[n.f, 1], ...(n.h ? [[n.f * n.h, 0.35]] : [])]) {
      const o = ctx.createOscillator(); o.type = n.j; o.frequency.value = frek;
      if (skala !== 1) { const g2 = ctx.createGain(); g2.gain.value = skala; o.connect(g2); g2.connect(g); node.push(g2); } else o.connect(g);
      o.start(a); o.stop(selesai + 0.05); node.push(o);
    }
    node.push(g);
  }
  return () => { for (const x of node) { try { if (x.stop) x.stop(); x.disconnect(); } catch (e) { /* sudah berhenti */ } } };
}

// Pemutar dengan pengulangan. ulang=true: putaran berikutnya dimulai tiap panjang+jeda detik, otomatis berhenti setelah `maksDetik`.
export function pemutarAlarm(buatCtx) {
  let ctx = null, henti = null, tick = null, batas = null;
  const siapkan = () => { if (!ctx) ctx = buatCtx(); if (ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(() => {}); return ctx; };
  const berhenti = () => { clearInterval(tick); clearTimeout(batas); tick = batas = null; if (henti) { henti(); henti = null; } };
  return {
    // Dipanggil dari klik pengguna agar browser mengizinkan suara nanti.
    buka: () => { try { siapkan(); } catch (e) { /* audio tidak tersedia */ } },
    main(id, volume, { ulang = false, maksDetik = 60 } = {}) {
      berhenti();
      const s = SUARA_ALARM[suaraValid(id)];
      if (!s.panjang) return;
      let c; try { c = siapkan(); } catch (e) { return; }
      const putar = () => { if (henti) henti(); henti = mainkanPola(c, id, volume); };
      putar();
      if (ulang) {
        tick = setInterval(putar, (s.panjang + 0.8) * 1000);
        batas = setTimeout(berhenti, maksDetik * 1000);
      }
    },
    henti: berhenti
  };
}

// Satu pemutar dipakai bersama tab pengaturan di dasbor dan layar timer, supaya izin bunyi dari klik "Mulai timer"
// ikut terbawa ke layar timer (peramban seperti Safari hanya mengizinkan suara setelah disentuh).
let bersama = null;
export const alarmBersama = () => bersama || (bersama = pemutarAlarm(() => new (window.AudioContext || window.webkitAudioContext)()));
