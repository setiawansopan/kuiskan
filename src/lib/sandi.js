// Kolom kata sandi dengan ikon mata untuk menampilkan atau menyembunyikan isinya.
const MATA = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
const MATA_CORET = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

// HTML: isian kata sandi + tombol mata. `atribut` ditambahkan ke <input> (mis. autocomplete, minlength).
export function medanSandi(id, atribut = '') {
  return `<div class="pw-wrap"><input id="${id}" type="password" ${atribut}>
    <button class="pw-mata" id="${id}Mata" type="button" aria-label="Tampilkan kata sandi" aria-pressed="false">${MATA}</button></div>`;
}

// Memasang perilaku tombol mata untuk isian `id` (panggil setelah HTML-nya dipasang).
export function pasangMataSandi(id) {
  const input = document.getElementById(id), tombol = document.getElementById(`${id}Mata`);
  if (!input || !tombol) return;
  tombol.onclick = () => {
    const tampil = input.type === 'password';
    input.type = tampil ? 'text' : 'password';
    tombol.innerHTML = tampil ? MATA_CORET : MATA;
    tombol.setAttribute('aria-pressed', String(tampil));
    tombol.setAttribute('aria-label', tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    input.focus();
  };
}
