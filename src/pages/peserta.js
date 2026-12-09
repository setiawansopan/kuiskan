// Layar peserta (di HP): gabung dengan PIN, isi nama, jawab soal, lihat hasil dan peringkat.
import { app, $, esc } from '../lib/dom.js';
import { HURUF } from '../lib/quiz.js';
import { kuisDariSesi, peta, namaKelas, STATUS } from '../lib/sesi.js';
import { peringkat, kodeJawaban } from '../lib/skor.js';
import { pastikanMasuk, sesiAda, daftarPeserta, klaimKursi, pantauBagian, kirimJawaban, sinkronWaktu, waktuServer } from '../lib/sesiStore.js';

const KUNCI_NAMA = 'kuiskan-nama';
const bacaNama = () => { try { return localStorage.getItem(KUNCI_NAMA) || ''; } catch (e) { return ''; } };
const simpanNama = n => { try { localStorage.setItem(KUNCI_NAMA, n); } catch (e) { /* abaikan */ } };
const petunjuk = s => (s.type === 'multi' ? 'Pilih semua jawaban yang benar, lalu kirim.' : s.type === 'tf' ? 'Benar atau salah?' : 'Pilih satu jawaban.');

export function halamanPeserta(pin) {
  sinkronWaktu();
  let mati = false, uid = null, kuis = null, data = { state: null, jadwal: null, reveal: null, players: null, kelas: null, kursi: null };
  let kelasMuat = false, kursiMuat = false;
  let jawabanku = null, pilihan = new Set(), indexJawab = -1, tampilan = '', waktuHabis = false, ditutup = false, playersMuat = false;
  const offs = [];
  const layar = (isi, kelas = '') => { app().innerHTML = `<div class="hp ${kelas}"><header class="hp-kepala"><b>Kuiskan</b><span class="sp"></span><span class="hp-pin">PIN ${esc(pin)}</span></header><main class="hp-isi">${isi}</main></div>`; };
  const pesan = (judul, isi, tombol = true) => layar(`<div class="hp-tengah"><h1>${esc(judul)}</h1><p>${esc(isi)}</p>${tombol ? '<a class="btn" href="/" data-link>Kembali</a>' : ''}</div>`);
  const setTeks = (sel, t) => { const el = $(sel); if (el && el.textContent !== t) el.textContent = t; };

  const saya = () => peta(data.players)[uid] || null;
  const urutanSaya = () => { const r = peringkat(data.players), me = r.find(x => x.uid === uid); return { me, jumlah: r.length }; };

  /* ---------- tampilan per keadaan ---------- */
  function formNama() {
    layar(`<h1>Siapa namamu?</h1>
      <form id="f"><label for="nama">Nama yang tampil di layar</label>
        <input id="nama" maxlength="30" autocomplete="nickname" value="${esc(bacaNama())}" required>
        <button class="btn sun" type="submit">Masuk</button><p class="err" id="er" role="alert"></p></form>`);
    const input = $('#nama'); input.focus();
    $('#f').onsubmit = async e => {
      e.preventDefault();
      const nama = input.value.trim().slice(0, 30);
      if (!nama) { $('#er').textContent = 'Nama wajib diisi.'; return; }
      $('#er').textContent = '';
      try { await daftarPeserta(pin, uid, nama); simpanNama(nama); } catch (x) {
        $('#er').textContent = data.state && data.state.status === STATUS.SELESAI ? 'Permainan sudah selesai.' : 'Tidak bisa masuk. Periksa PIN atau coba lagi.';
      }
    };
  }

  // Sesi dengan daftar kelas: peserta memilih namanya, nama yang sudah dipakai orang lain tidak bisa dipilih.
  const kursiOrang = no => { const k = peta(data.kursi)[no]; return k && k !== uid; };
  function isiDaftarKelas() {
    const el = $('#kelasDaftar'); if (!el) return;
    const q = ($('#cari') ? $('#cari').value : '').trim().toLowerCase();
    const nama = namaKelas(data.kelas);
    const html = nama.map((n, i) => [n, i]).filter(([n]) => !q || n.toLowerCase().includes(q)).map(([n, i]) =>
      `<button type="button" class="kelas-nama" data-no="${i}" ${kursiOrang(i) ? 'disabled' : ''}>${esc(n)}${kursiOrang(i) ? '<small>sudah masuk</small>' : ''}</button>`).join('');
    const isi = html || '<p class="muted">Tidak ada nama yang cocok.</p>';
    if (el.dataset.isi !== isi) { el.innerHTML = isi; el.dataset.isi = isi; }
  }
  function formKelas() {
    layar(`<h1>Pilih namamu</h1>
      <label for="cari">Cari nama</label><input id="cari" autocomplete="off" placeholder="Ketik untuk mencari">
      <div class="kelas-daftar" id="kelasDaftar" role="list"></div><p class="err" id="er" role="alert"></p>`);
    isiDaftarKelas();
    $('#cari').oninput = isiDaftarKelas;
    $('#kelasDaftar').onclick = async e => {
      const b = e.target.closest('.kelas-nama'); if (!b || b.disabled) return;
      const no = Number(b.dataset.no), nama = namaKelas(data.kelas)[no];
      if (!confirm(`Masuk sebagai ${nama}?`)) return;
      document.querySelectorAll('.kelas-nama').forEach(x => { x.disabled = true; });
      $('#er').textContent = '';
      try { await klaimKursi(pin, no, uid); await daftarPeserta(pin, uid, nama, no); } catch (x) {
        $('#er').textContent = data.state && data.state.status === STATUS.SELESAI ? 'Permainan sudah selesai.' : 'Nama itu tidak bisa dipilih. Mungkin sudah dipakai orang lain.';
        const el = $('#kelasDaftar'); if (el) el.dataset.isi = ''; // paksa gambar ulang agar nama yang terpakai tetap terkunci
        isiDaftarKelas();
      }
    };
  }

  function lobi() {
    layar(`<div class="hp-tengah"><h1>Kamu sudah masuk 🎉</h1><p class="besar">${esc(saya().nama)}</p>
      <p id="jml" role="status"></p><p class="muted">Menunggu pemandu memulai permainan…</p></div>`);
  }
  const segarkanLobi = () => setTeks('#jml', `${Object.keys(peta(data.players)).length} peserta sudah masuk`);

  function soal(i) {
    const s = kuis.questions[i], sudah = !!jawabanku, pilih = sudah ? new Set(String(jawabanku.p).split(',')) : pilihan;
    const kunciPilih = s.type === 'multi';
    layar(`
      <div class="hp-atas"><span>Soal ${i + 1} dari ${kuis.questions.length}</span><span class="sp"></span><span class="detik-kecil" id="detik" aria-label="Sisa waktu (detik)">${s.time}</span></div>
      <div class="bar" aria-hidden="true"><i id="bar"></i></div>
      <h1 class="hp-soal">${esc(s.t)}</h1>
      ${s.img ? `<img class="soal-img" src="${esc(s.img)}" alt="">` : ''}
      <p class="petunjuk">${sudah ? 'Jawabanmu sudah terkirim ✓ Menunggu soal ditutup…' : petunjuk(s)}</p>
      <div class="hp-opsi">${s.o.map((t, j) => `<button class="opsi c${j} ${pilih.has(HURUF[j]) ? 'dipilih' : ''}" type="button" data-h="${HURUF[j]}" aria-pressed="${pilih.has(HURUF[j])}" ${sudah || waktuHabis ? 'disabled' : ''}>
        <span class="huruf">${HURUF[j]}</span><span class="teks">${esc(t)}</span></button>`).join('')}</div>
      ${kunciPilih && !sudah ? '<button class="btn sun" id="kirim" type="button" disabled>Kirim jawaban</button>' : ''}
      <p class="err" id="er" role="alert">${waktuHabis && !sudah ? 'Waktu habis.' : ''}</p>`);
    const kirim = async huruf => {
      if (jawabanku) return;
      $('#er').textContent = '';
      document.querySelectorAll('.opsi,#kirim').forEach(b => { b.disabled = true; });
      try {
        await kirimJawaban(pin, i, uid, huruf);
        jawabanku = { p: kodeJawaban(huruf) };
        tampilan = ''; gambar();
      } catch (e) {
        document.querySelectorAll('.opsi').forEach(b => { b.disabled = false; });
        $('#er').textContent = 'Jawaban tidak diterima. Waktu mungkin sudah habis.';
      }
    };
    document.querySelectorAll('.opsi').forEach(b => {
      b.onclick = () => {
        const h = b.dataset.h;
        if (!kunciPilih) return kirim([h]);
        if (pilihan.has(h)) pilihan.delete(h); else pilihan.add(h);
        b.classList.toggle('dipilih', pilihan.has(h)); b.setAttribute('aria-pressed', String(pilihan.has(h)));
        $('#kirim').disabled = pilihan.size === 0;
      };
    });
    const k = $('#kirim'); if (k) { k.disabled = pilihan.size === 0; k.onclick = () => kirim([...pilihan]); }
  }
  function segarkanSoal(i) {
    const jd = peta(data.jadwal)[i]; if (!jd) return;
    const sisa = jd.batas - waktuServer(), total = jd.batas - jd.mulai;
    setTeks('#detik', String(Math.max(0, Math.ceil(sisa / 1000))));
    const bar = $('#bar'); if (bar) bar.style.width = Math.max(0, Math.min(100, (sisa / total) * 100)) + '%';
    if (sisa <= 0 && !waktuHabis && !jawabanku) { waktuHabis = true; tampilan = ''; gambar(); }
  }

  function kunci(i) {
    const s = kuis.questions[i], me = saya() || {}, t = me.terakhir, rev = peta(data.reveal)[i] || {};
    const kompetisi = kuis.mode === 'kompetisi', { me: rk, jumlah } = urutanSaya();
    const teksOpsi = huruf => String(huruf).split(',').filter(Boolean).map(h => `${h}. ${esc(s.o[HURUF.indexOf(h)] || '')}`).join('<br>');
    let isi;
    if (!kompetisi) {
      isi = jawabanku
        ? `<p class="status ok">Jawabanmu tercatat ✓</p><p class="muted">Pilihanmu:</p><p class="besar">${teksOpsi(jawabanku.p)}</p>`
        : '<p class="status">Kamu tidak menjawab soal ini.</p>';
    } else if (!t) {
      isi = '<p class="status">Menghitung hasil…</p>';
    } else {
      const ket = !t.jawab ? 'Kamu tidak menjawab' : t.benar ? 'Benar! 🎉' : 'Kurang tepat';
      isi = `<p class="status ${t.benar ? 'ok' : 'salah'}">${ket}</p>
        ${t.benar ? `<p class="poin">+${t.poin}</p>` : ''}
        ${rev.kunci ? `<p class="muted">Jawaban yang benar:</p><p class="besar">${teksOpsi(rev.kunci)}</p>` : ''}
        <p class="skor-saya">${rk ? `Peringkat ${rk.urut} dari ${jumlah} · ` : ''}${me.skor || 0} poin</p>`;
    }
    layar(`<div class="hp-tengah"><p class="muted">Soal ${i + 1} dari ${kuis.questions.length}</p>${isi}<p class="muted">Tunggu soal berikutnya…</p></div>`, kompetisi && t ? (t.benar ? 'hp-benar' : 'hp-salah') : '');
  }

  function selesai() {
    const { me, jumlah } = urutanSaya(), kompetisi = kuis.mode === 'kompetisi';
    const top = peringkat(data.players).slice(0, 3);
    layar(`<div class="hp-tengah"><h1>Permainan selesai</h1>
      ${kompetisi && me ? `<p class="besar">Peringkat ${me.urut} dari ${jumlah}</p><p class="poin">${me.skor} poin</p>
        <ol class="papan terang">${top.map(x => `<li><span class="urut">${x.urut}</span><span class="nm">${esc(x.nama)}</span><b>${x.skor}</b></li>`).join('')}</ol>` : '<p class="besar">Terima kasih sudah berpartisipasi!</p>'}
      <a class="btn ghost" href="/" data-link>Selesai</a></div>`);
  }

  /* ---------- pemilih tampilan ---------- */
  function gambar() {
    if (mati) return;
    if (ditutup) return pesan('Sesi sudah ditutup', 'Pemandu sudah menutup sesi ini.');
    if (!kuis || !data.state || !playersMuat || !kelasMuat || !kursiMuat) return;
    const st = data.state, me = saya(), { me: rk } = urutanSaya();
    let kunciTampil;
    if (!me) kunciTampil = st.status === STATUS.SELESAI ? 'terlambat' : namaKelas(data.kelas).length ? 'nama-kelas' : 'nama';
    else if (st.status === STATUS.LOBI) kunciTampil = 'lobi';
    else if (st.status === STATUS.SOAL) kunciTampil = `soal:${st.index}:${jawabanku ? 1 : 0}:${waktuHabis ? 1 : 0}`;
    else if (st.status === STATUS.KUNCI) kunciTampil = `kunci:${st.index}:${JSON.stringify(me.terakhir || null)}:${me.skor}:${rk ? rk.urut : ''}:${peta(data.reveal)[st.index] ? 1 : 0}:${jawabanku ? jawabanku.p : ''}`;
    else kunciTampil = `selesai:${me.skor || 0}:${rk ? rk.urut : ''}`;
    if (kunciTampil !== tampilan) {
      tampilan = kunciTampil;
      if (kunciTampil === 'terlambat') pesan('Permainan sudah selesai', 'Kamu tidak bisa bergabung lagi.');
      else if (kunciTampil === 'nama') formNama();
      else if (kunciTampil === 'nama-kelas') formKelas();
      else if (kunciTampil === 'lobi') lobi();
      else if (st.status === STATUS.SOAL) soal(st.index);
      else if (st.status === STATUS.KUNCI) kunci(st.index);
      else selesai();
    }
    if (kunciTampil === 'lobi') segarkanLobi();
    if (kunciTampil === 'nama-kelas') isiDaftarKelas();
  }

  // jawaban saya untuk soal ke-i diambil dari database (supaya tetap benar setelah halaman dimuat ulang)
  function pantauJawaban(i) {
    if (i === indexJawab) return;
    indexJawab = i; jawabanku = null; pilihan = new Set(); waktuHabis = false;
    if (offJawab) offJawab();
    offJawab = pantauBagian(pin, ['answers', String(i), uid], v => { jawabanku = v ? { p: v.p } : null; gambar(); }, () => {});
  }
  let offJawab = null;

  /* ---------- mulai ---------- */
  if (!/^\d{6}$/.test(pin)) { pesan('PIN tidak valid', 'PIN terdiri dari 6 angka.'); return { cleanup: () => { mati = true; } }; }
  (async () => {
    layar('<div class="hp-tengah"><p>Menghubungkan…</p></div>');
    try { uid = (await pastikanMasuk()).uid; } catch (e) {
      return pesan('Tidak bisa terhubung', 'Periksa koneksi internet, lalu coba lagi.');
    }
    if (mati) return;
    try { if (!(await sesiAda(pin))) return pesan('PIN tidak ditemukan', 'Periksa lagi PIN yang tampil di layar pemandu.'); } catch (e) {
      return pesan('Tidak bisa terhubung', 'Periksa koneksi internet, lalu coba lagi.');
    }
    const galat = () => { if (!mati) pesan('Tidak bisa membaca sesi', 'Koneksi bermasalah atau sesi sudah ditutup.'); };
    offs.push(pantauBagian(pin, ['host'], v => { if (v === null && kuis) { ditutup = true; gambar(); } }, galat));
    offs.push(pantauBagian(pin, ['quiz'], v => { if (v && !kuis) { kuis = kuisDariSesi(v, null); gambar(); } }, galat));
    offs.push(pantauBagian(pin, ['state'], v => { data.state = v; if (v && (v.status === STATUS.SOAL || v.status === STATUS.KUNCI)) pantauJawaban(v.index); gambar(); }, galat));
    offs.push(pantauBagian(pin, ['jadwal'], v => { data.jadwal = v; gambar(); }, galat));
    offs.push(pantauBagian(pin, ['reveal'], v => { data.reveal = v; gambar(); }, galat));
    offs.push(pantauBagian(pin, ['kelas'], v => { data.kelas = v; kelasMuat = true; gambar(); }, galat));
    offs.push(pantauBagian(pin, ['kursi'], v => { data.kursi = v; kursiMuat = true; gambar(); }, galat));
    offs.push(pantauBagian(pin, ['players'], v => { data.players = v; playersMuat = true; gambar(); }, galat));
  })();

  const jam = setInterval(() => {
    if (kuis && data.state && data.state.status === STATUS.SOAL) segarkanSoal(data.state.index);
  }, 250);

  return { cleanup: () => { mati = true; clearInterval(jam); offs.forEach(o => o()); if (offJawab) offJawab(); } };
}
