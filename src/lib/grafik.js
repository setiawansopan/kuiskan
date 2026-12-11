// Diagram SVG sederhana untuk halaman Analisis (murni: hanya membuat teks HTML, mudah diuji).
import { esc } from './dom.js';
import { tanggalPendek, formatAngka } from './analitik.js';

// Batas atas sumbu yang "bulat": 1, 2, 5, 10, 20, 50, ...
export function batasAtas(maks) {
  if (maks <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(maks)));
  for (const f of [1, 2, 2.5, 5, 10]) if (f * p >= maks) return f * p;
  return 10 * p;
}

// Diagram batang satu seri (satu warna), batang tipis berujung bulat, garis bantu samar, tooltip saat disorot.
export function grafikBatang(id, judul, data, satuan, W = 640) {
  W = Math.max(260, Math.round(W));
  const H = 170, kiri = 40, kanan = 8, atas = 10, bawah = 24;
  const lebar = W - kiri - kanan, tinggi = H - atas - bawah;
  const maks = batasAtas(Math.max(0, ...data.map(d => d.v)));
  const slot = lebar / data.length, bw = Math.max(2, Math.min(14, slot * 0.6));
  const y = v => atas + tinggi - (v / maks) * tinggi;
  const garis = [0, 0.5, 1].map(f => {
    const v = maks * f, yy = y(v);
    return `<line x1="${kiri}" x2="${W - kanan}" y1="${yy}" y2="${yy}" class="gf-grid"/><text x="${kiri - 6}" y="${yy + 4}" text-anchor="end" class="gf-sumbu">${formatAngka(v)}</text>`;
  }).join('');
  const batang = data.map((d, i) => {
    const h = (d.v / maks) * tinggi;
    if (h <= 0) return '';
    const x = kiri + slot * i + (slot - bw) / 2, r = Math.min(4, bw / 2, h);
    // sudut atas membulat, dasar rata di garis dasar
    return `<path class="gf-batang" d="M${x},${atas + tinggi} V${atas + tinggi - h + r} Q${x},${atas + tinggi - h} ${x + r},${atas + tinggi - h} H${x + bw - r} Q${x + bw},${atas + tinggi - h} ${x + bw},${atas + tinggi - h + r} V${atas + tinggi} Z" data-i="${i}"/>`;
  }).join('');
  const label = [0, Math.floor((data.length - 1) / 2), data.length - 1].filter((v, i, a) => a.indexOf(v) === i)
    .map((i, n, a) => `<text x="${kiri + slot * i + slot / 2}" y="${H - 6}" text-anchor="${n === 0 ? 'start' : n === a.length - 1 ? 'end' : 'middle'}" class="gf-sumbu">${tanggalPendek(data[i].k)}</text>`).join('');
  const total = data.reduce((a, d) => a + d.v, 0);
  return `<figure class="gf" id="${id}" data-n="${data.length}">
    <figcaption><b>${esc(judul)}</b> <span class="muted">· total ${formatAngka(total)} ${esc(satuan)}</span></figcaption>
    <div class="gf-kotak"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(judul)} per hari, ${data.length} hari terakhir. Tabel tersedia di bawah.">
      ${garis}${batang}${label}
      <g class="gf-sorot">${data.map((d, i) => `<rect x="${kiri + slot * i}" y="${atas}" width="${slot}" height="${tinggi}" fill="transparent" data-i="${i}" data-teks="${esc(tanggalPendek(d.k))}: ${formatAngka(d.v)} ${esc(satuan)}"/>`).join('')}</g>
    </svg><div class="gf-tip" role="status" hidden></div></div></figure>`;
}
