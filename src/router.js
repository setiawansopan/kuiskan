// Router kecil berbasis History API. Pola: '/kuis/:id/edit'
const routes = [];
let current = null;
let lastPath = null;
// Penjaga navigasi: fungsi yang mengembalikan false untuk membatalkan perpindahan halaman
// (mis. editor dengan perubahan yang belum disimpan). Hanya berlaku untuk perpindahan oleh pengguna
// (klik tautan, tombol kembali/maju); pengalihan otomatis (replace = true) tidak diblokir.
let penjaga = null;
export const setPenjaga = fn => { penjaga = fn; };

export function route(pattern, handler) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:([^/]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  routes.push({ re, keys, handler });
}

export function navigate(path, replace = false) {
  if (!replace && penjaga && !penjaga(path)) return false;
  history[replace ? 'replaceState' : 'pushState']({}, '', path);
  render();
  return true;
}

export async function render() {
  const path = location.pathname;
  lastPath = path;
  for (const r of routes) {
    const m = path.match(r.re);
    if (!m) continue;
    const params = {};
    r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    setPenjaga(null);
    if (current && current.cleanup) { try { current.cleanup(); } catch (e) { /* abaikan */ } }
    current = (await r.handler(params)) || null;
    return;
  }
  navigate('/', true);
}

export function startRouter() {
  window.addEventListener('popstate', () => {
    // Tombol kembali/maju sudah mengubah alamat; bila dibatalkan, kembalikan alamat halaman yang sedang tampil.
    if (penjaga && lastPath && location.pathname !== lastPath && !penjaga(location.pathname)) {
      history.pushState({}, '', lastPath);
      return;
    }
    render();
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-link]');
    if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    navigate(a.getAttribute('href'));
  });
  render();
}
