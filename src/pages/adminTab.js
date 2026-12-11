// Tab di bagian atas halaman admin: Pengguna dan Analisis (dua alamat: /admin dan /admin/analisis).
export function tabAdmin(aktif) {
  const t = (k, href, teks) => `<a class="tab" href="${href}" data-link ${aktif === k ? 'aria-current="page"' : ''}>${teks}</a>`;
  return `<div class="tabs tabs-admin" role="navigation" aria-label="Bagian admin">${t('pengguna', '/admin', 'Pengguna')}${t('analisis', '/admin/analisis', 'Analisis')}</div>`;
}
