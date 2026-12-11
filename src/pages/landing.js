// Halaman awal (landing): siswa langsung bisa memasukkan PIN, guru menemukan tombol Masuk, panduan, dan penjelasan fitur.
import '../styles/landing.css';
import { app, $ } from '../lib/dom.js';
import { navigate } from '../router.js';
import { state } from '../lib/session.js';

const FAQ = [
  ['Apakah Kuiskan gratis?', 'Ya. Guru dan siswa bisa memakai Kuiskan tanpa biaya.'],
  ['Apakah siswa perlu membuat akun?', 'Tidak. Siswa cukup memasukkan PIN dari layar guru, lalu menulis nama.'],
  ['Perangkat apa yang dibutuhkan?', 'HP, tablet, atau laptop dengan peramban (Chrome, Safari, dan lainnya) serta internet. Tidak perlu memasang aplikasi.'],
  ['Berapa banyak siswa yang bisa ikut?', 'Cocok untuk satu kelas atau lebih. Paket gratis server membatasi sekitar 100 koneksi bersamaan.'],
  ['Bagaimana cara mulai sebagai guru?', 'Klik <b>Buat kuis gratis</b>, daftar dengan email atau akun Google, lalu ikuti <a href="/panduan" data-link>panduan pemakaian</a> yang lengkap dengan gambar.']
];

export function halamanLanding() {
  const masuk = !!(state && state.user);
  const ke = masuk ? '/dasbor' : '/login';
  app().innerHTML = `<div class="ld">
  <header class="ld-top"><div class="ld-wrap ld-top-in">
    <a class="ld-logo" href="/" data-link aria-label="Kuiskan, halaman awal"><span class="mark" aria-hidden="true">K</span><span>Kuiskan</span></a>
    <nav class="ld-nav" aria-label="Menu utama">
      <a href="#fitur" data-gulir>Fitur</a>
      <a href="#cara" data-gulir>Cara main</a>
      <a href="/panduan" data-link>Panduan</a>
      <a class="ld-masuk" href="${ke}" data-link id="ldMasuk">${masuk ? 'Dasbor' : 'Masuk'}</a>
    </nav>
  </div></header>

  <main>
  <section class="ld-hero" aria-labelledby="ldJudul">
    <div class="ld-doodle" aria-hidden="true">
      <svg class="dd d1" viewBox="0 0 40 40"><path d="M20 3l4.7 10.6L36 15l-8.5 7.6L30 34l-10-6-10 6 2.5-11.4L4 15l11.3-1.4z"/></svg>
      <svg class="dd d2" viewBox="0 0 40 40"><path d="M20 6v28M6 20h28"/></svg>
      <svg class="dd d3" viewBox="0 0 80 24"><path d="M2 12c8-10 14 10 22 0s14 10 22 0 14 10 22 0"/></svg>
      <svg class="dd d5" viewBox="0 0 40 40"><path d="M20 3l4.7 10.6L36 15l-8.5 7.6L30 34l-10-6-10 6 2.5-11.4L4 15l11.3-1.4z"/></svg>
      <svg class="dd d6" viewBox="0 0 40 40"><path d="M8 32L32 8M8 8l24 24"/></svg>
    </div>
    <div class="ld-wrap ld-hero-in">
      <div class="ld-hero-teks">
        <p class="ld-pil">✏️ Gratis untuk semuaaa!</p>
        <h1 id="ldJudul">Belajar jadi seru, <span class="ld-stabilo">main bareng</span> sekelas!</h1>
        <p class="ld-lead">Kuis berwaktu, polling, roda putar, dan tanya jawab anonim. Guru menampilkan PIN di layar, siswa ikut bermain dari HP masing-masing. Tanpa instal, tanpa akun untuk siswa.</p>
        <div class="ld-cta">
          <a class="ld-btn sun" href="${ke}" data-link id="ldGuru">${masuk ? 'Buka dasbor →' : 'Buat kuis gratis →'}</a>
          <a class="ld-btn terang" href="/panduan" data-link>Lihat panduan</a>
        </div>
      </div>

      <div class="ld-gabung">
        <span class="ld-tempel t1" aria-hidden="true">A</span>
        <span class="ld-tempel t2" aria-hidden="true">B</span>
        <span class="ld-tempel t3" aria-hidden="true">⭐ +950</span>
        <span class="ld-tempel t4" aria-hidden="true">🏆 #1</span>
        <form id="f" class="ld-kartu-pin" novalidate>
          <div class="ld-pelangi" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <h2>Gabung permainan</h2>
          <p class="ld-kecil">Masukkan PIN dari layar gurumu</p>
          <label class="sr-only" for="pin">PIN permainan (6 angka)</label>
          <input id="pin" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="123456" required aria-describedby="er">
          <button class="ld-btn hijau" type="submit">Ayo main! 🚀</button>
          <p class="err" id="er" role="alert"></p>
          <p class="ld-kecil">Punya kode QR? Pindai saja dengan kamera HP.</p>
        </form>
      </div>
    </div>
  </section>

  <section class="ld-sek" id="fitur" aria-labelledby="hFitur">
    <div class="ld-wrap">
      <p class="ld-sub">Fitur</p>
      <h2 id="hFitur" class="ld-h2">Enam cara bikin kelas makin hidup</h2>
      <div class="ld-fitur">
        <article class="ld-f f-kuis">
          <div class="ld-ilus il-kuis" aria-hidden="true"><span>A</span><span>B</span><span>C</span><span>D</span><b class="detik">20</b></div>
          <h3>Kuis seru</h3>
          <p>Pilihan ganda atau benar/salah dengan timer, poin, dan papan peringkat. Siapa paling cepat dan tepat?</p>
        </article>
        <article class="ld-f f-poll">
          <div class="ld-ilus il-poll" aria-hidden="true"><i style="--w:86%"></i><i style="--w:54%"></i><i style="--w:30%"></i><em>kata</em><em>awan</em></div>
          <h3>Polling & awan kata</h3>
          <p>Tanya pendapat seisi kelas: pilihan ganda, awan kata, atau skala. Hasilnya bergerak langsung di layar.</p>
        </article>
        <article class="ld-f f-roda">
          <div class="ld-ilus il-roda" aria-hidden="true"><span class="roda"></span><span class="penunjuk"></span></div>
          <h3>Roda putar nama</h3>
          <p>Undi siapa yang maju berikutnya, bagi tugas piket, atau tentukan urutan presentasi. Di Roda Langsung, HP siswa yang terpilih berkedip dan bergetar!</p>
        </article>
        <article class="ld-f f-kel">
          <div class="ld-ilus il-kel" aria-hidden="true"><div><i></i><u></u><u></u><u></u></div><div><i></i><u></u><u></u></div><div><i></i><u></u><u></u><u></u></div></div>
          <h3>Bagi kelompok acak</h3>
          <p>Bagi kelas jadi kelompok yang adil dalam sekali klik. Ketik nama, atau siswa masuk sendiri lewat PIN dan melihat kelompoknya di HP masing-masing.</p>
        </article>
        <article class="ld-f f-tanya">
          <div class="ld-ilus il-tanya" aria-hidden="true"><p><span>Kenapa begitu, Bu?</span><b>▲ 12</b></p><p><span>Boleh diulang?</span><b>▲ 7</b></p><p><span>Keluar di ulangan?</span><b>▲ 3</b></p></div>
          <h3>Tanya jawab anonim</h3>
          <p>Siswa yang malu bertanya bisa kirim pertanyaan tanpa nama. Teman memberi suara, dan yang paling dicari naik ke atas.</p>
        </article>
        <article class="ld-f f-timer">
          <div class="ld-ilus il-timer" aria-hidden="true"><strong>05:00</strong><span class="bar"><i></i></span></div>
          <h3>Timer kelas</h3>
          <p>Hitung mundur besar untuk diskusi atau latihan soal, dengan pilihan suara alarm dan tampilan layar penuh.</p>
        </article>
      </div>
    </div>
  </section>

  <section class="ld-sek ld-cara" id="cara" aria-labelledby="hCara">
    <div class="ld-wrap">
      <p class="ld-sub">Untuk siswa</p>
      <h2 id="hCara" class="ld-h2">Cara main, cuma 3 langkah</h2>
      <ol class="ld-langkah">
        <li><span class="no n1">1</span><h3>Lihat PIN di layar</h3><p>Gurumu menampilkan PIN 6 angka dan kode QR di proyektor atau TV.</p></li>
        <li><span class="no n2">2</span><h3>Masukkan PIN di HP</h3><p>Ketik PIN di kotak <b>Gabung permainan</b> atau pindai kode QR, lalu tulis namamu.</p></li>
        <li><span class="no n3">3</span><h3>Jawab & rebut peringkat</h3><p>Pilih jawaban secepatnya. Skor dan peringkatmu langsung muncul!</p></li>
      </ol>
    </div>
  </section>

  <section class="ld-sek ld-guru" aria-labelledby="hGuru">
    <div class="ld-wrap ld-guru-in">
      <div>
        <p class="ld-sub">Untuk guru</p>
        <h2 id="hGuru" class="ld-h2">Siap dipakai dalam 5 menit</h2>
        <ul class="ld-cek">
          <li>Buat soal sendiri atau impor dari Excel</li>
          <li>Siswa ikut tanpa akun dan tanpa memasang aplikasi</li>
          <li>Hasil tersimpan di Riwayat dan bisa diunduh ke Excel</li>
          <li>Daftar kelas: siswa tinggal memilih namanya</li>
          <li>PIN dan QR bisa diperbesar untuk proyektor</li>
        </ul>
        <div class="ld-cta">
          <a class="ld-btn hijau" href="${ke}" data-link>${masuk ? 'Buka dasbor' : 'Daftar gratis'}</a>
          <a class="ld-btn garis" href="/panduan" data-link>Baca panduan lengkap</a>
        </div>
      </div>
      <div class="ld-podium" aria-hidden="true">
        <div class="pd p2"><span class="ava">🦊</span><b>Budi</b><i>2</i></div>
        <div class="pd p1"><span class="mahkota">👑</span><span class="ava">🐼</span><b>Sari</b><i>1</i></div>
        <div class="pd p3"><span class="ava">🐯</span><b>Citra</b><i>3</i></div>
      </div>
    </div>
  </section>

  <section class="ld-sek" aria-labelledby="hFaq">
    <div class="ld-wrap ld-sempit">
      <p class="ld-sub">Tanya jawab</p>
      <h2 id="hFaq" class="ld-h2">Pertanyaan yang sering muncul</h2>
      <div class="ld-faq">${FAQ.map(([t, j]) => `<details><summary>${t}</summary><p>${j}</p></details>`).join('')}</div>
    </div>
  </section>

  <section class="ld-ajak" aria-labelledby="hAjak">
    <div class="ld-wrap">
      <h2 id="hAjak">Siap bikin kelas makin seru? 🎉</h2>
      <div class="ld-cta tengah">
        <a class="ld-btn hijau" href="${ke}" data-link>${masuk ? 'Buka dasbor' : 'Buat kuis gratis'}</a>
        <a class="ld-btn garis" href="#atas" data-gulir>Saya siswa: masukkan PIN</a>
      </div>
    </div>
  </section>
  </main>

  <footer class="ld-kaki"><div class="ld-wrap ld-kaki-in">
    <span class="ld-logo kecil"><span class="mark" aria-hidden="true">K</span><span>Kuiskan</span></span>
    <nav aria-label="Tautan bawah"><a href="/panduan" data-link>Panduan</a><a href="/privasi" data-link>Privasi</a><a href="${ke}" data-link>${masuk ? 'Dasbor' : 'Masuk guru'}</a><a href="#atas" data-gulir>Gabung permainan</a></nav>
    <span class="ld-hak">Kuis interaktif gratis untuk kelas.</span>
  </div></footer>
  </div>`;

  // PIN: hanya angka, lalu menuju halaman peserta.
  const pinEl = $('#pin');
  pinEl.oninput = () => { const v = pinEl.value.replace(/\D/g, '').slice(0, 6); if (v !== pinEl.value) pinEl.value = v; };
  $('#f').onsubmit = e => {
    e.preventDefault();
    const pin = pinEl.value.trim();
    if (!/^\d{6}$/.test(pin)) { $('#er').textContent = 'PIN harus 6 angka.'; pinEl.focus(); return; }
    navigate('/join/' + pin);
  };

  // Tautan di halaman ini menggulir tanpa memicu router (replaceState tidak memicu popstate).
  document.querySelectorAll('a[data-gulir]').forEach(a => {
    a.onclick = e => {
      e.preventDefault();
      const id = a.getAttribute('href').slice(1);
      if (id === 'atas') { window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => pinEl.focus({ preventScroll: true }), 350); return; }
      const el = document.getElementById(id);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); history.replaceState(null, '', '#' + id); }
    };
  });
  const tujuan = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (tujuan) tujuan.scrollIntoView(); else window.scrollTo(0, 0);
}
