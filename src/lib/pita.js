// Animasi pita (confetti) untuk perayaan. Fungsi murni diuji di tests/unit/pita.test.js;
// jalankanPita() hanya menggambar hasilnya ke kanvas dan mengembalikan fungsi untuk menghentikannya.

export const WARNA_PITA = ['#f5b82e', '#e5484d', '#2fa36b', '#3b82f6', '#a855f7', '#f97316'];
export const JUMLAH_PITA = 140;
export const DURASI_PITA_MS = 4500;

/** Membuat n pita di sisi atas kanvas lebar × tinggi. `rnd` boleh diganti agar hasilnya bisa diuji. */
export function buatPita(n, lebar, tinggi, rnd = Math.random, warna = WARNA_PITA) {
  const hasil = [];
  for (let i = 0; i < n; i++) {
    hasil.push({
      x: rnd() * lebar,
      y: -20 - rnd() * tinggi * 0.4,          // mulai di atas layar, bertahap supaya tidak jatuh serempak
      vx: (rnd() - 0.5) * 220,                // px/detik, menyebar kiri-kanan
      vy: 120 + rnd() * 220,                  // px/detik, jatuh ke bawah
      sudut: rnd() * Math.PI * 2,
      putar: (rnd() - 0.5) * 12,              // rad/detik
      lebar: 6 + rnd() * 6,
      panjang: 12 + rnd() * 14,
      warna: warna[Math.floor(rnd() * warna.length) % warna.length],
      fase: rnd() * Math.PI * 2,              // untuk goyangan kiri-kanan
    });
  }
  return hasil;
}

/** Memajukan satu pita sebesar dt detik (hasil baru, objek lama tidak diubah). */
export function langkahPita(p, dt) {
  const fase = p.fase + dt * 3;
  return {
    ...p,
    fase,
    x: p.x + (p.vx + Math.sin(fase) * 40) * dt,
    y: p.y + p.vy * dt,
    vx: p.vx * (1 - Math.min(1, 0.6 * dt)),   // hambatan udara: pelan-pelan melambat ke samping
    sudut: p.sudut + p.putar * dt,
  };
}

/** Pita masih perlu digambar selama belum jatuh melewati dasar kanvas. */
export const masihTampil = (p, tinggi) => p.y < tinggi + 40;

/**
 * Menjalankan animasi pada kanvas dan mengembalikan fungsi penghenti.
 * Bila gerak dikurangi (prefers-reduced-motion) tidak ada yang digambar sama sekali.
 */
export function jalankanPita(kanvas, { kurangGerak = false, jumlah = JUMLAH_PITA, durasi = DURASI_PITA_MS } = {}) {
  if (kurangGerak || !kanvas || !kanvas.getContext) return () => {};
  const ctx = kanvas.getContext('2d');
  if (!ctx) return () => {};
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const lebar = kanvas.clientWidth || window.innerWidth, tinggi = kanvas.clientHeight || window.innerHeight;
  kanvas.width = Math.round(lebar * dpr); kanvas.height = Math.round(tinggi * dpr);
  let pita = buatPita(jumlah, lebar, tinggi);
  let berhenti = false, raf = 0, terakhir = 0;
  const mulai = performance.now();
  const bersihkan = () => ctx.clearRect(0, 0, kanvas.width, kanvas.height);

  const langkah = now => {
    if (berhenti) return;
    const dt = Math.min(0.05, terakhir ? (now - terakhir) / 1000 : 0.016);
    terakhir = now;
    bersihkan();
    pita = pita.map(p => langkahPita(p, dt)).filter(p => masihTampil(p, tinggi));
    ctx.save(); ctx.scale(dpr, dpr);
    for (const p of pita) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.sudut);
      ctx.scale(1, Math.cos(p.fase * 2));      // pipih-membulat seolah pita berputar tiga dimensi
      ctx.fillStyle = p.warna; ctx.fillRect(-p.lebar / 2, -p.panjang / 2, p.lebar, p.panjang);
      ctx.restore();
    }
    ctx.restore();
    if (pita.length && now - mulai < durasi + 4000) raf = requestAnimationFrame(langkah);
    else { berhenti = true; bersihkan(); }
  };
  raf = requestAnimationFrame(langkah);
  return () => { berhenti = true; cancelAnimationFrame(raf); bersihkan(); };
}
