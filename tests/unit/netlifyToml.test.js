import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// netlify.toml mengatur biaya hosting (kredit bandwidth, request, dan deploy). Tes ini menjaga aturan pentingnya agar tidak terhapus tanpa sengaja.
const toml = readFileSync(new URL('../../netlify.toml', import.meta.url), 'utf8');
const blok = nama => toml.split(`[[${nama}]]`).slice(1).map(b => b.split(/\n\[/)[0]);
const nilai = (b, kunci) => (b.match(new RegExp(`^\\s*${kunci}\\s*=\\s*"([^"]*)"`, 'm')) || [])[1];

describe('netlify.toml', () => {
  it('berkas ber-hash di /assets/ disimpan setahun dan immutable', () => {
    const h = blok('headers').find(b => nilai(b, 'for') === '/assets/*');
    expect(h).toBeTruthy();
    expect(nilai(h, 'Cache-Control')).toBe('public, max-age=31536000, immutable');
  });

  it('halaman SPA (index.html) tidak diberi cache lama: tidak ada aturan header untuk /* atau /', () => {
    const untuk = blok('headers').map(b => nilai(b, 'for'));
    expect(untuk).not.toContain('/*');
    expect(untuk).not.toContain('/');
    expect(untuk).not.toContain('/index.html');
  });

  it('berkas tanpa hash tidak boleh immutable', () => {
    for (const b of blok('headers')) {
      if (nilai(b, 'for') !== '/assets/*') expect(nilai(b, 'Cache-Control')).not.toMatch(/immutable|31536000/);
    }
  });

  it('urutan pengalihan: domain lama (301), lalu /assets/* 404, lalu SPA terakhir', () => {
    const r = blok('redirects').map(b => [nilai(b, 'from'), (b.match(/status\s*=\s*(\d+)/) || [])[1]]);
    const idx = f => r.findIndex(x => x[0] === f);
    expect(r[idx('https://kuiskan.netlify.app/*')][1]).toBe('301');
    expect(r[idx('http://kuiskan.netlify.app/*')][1]).toBe('301');
    expect(r[idx('/assets/*')][1]).toBe('404');
    expect(r[idx('/*')][1]).toBe('200');
    expect(idx('/*')).toBe(r.length - 1);
    expect(idx('/assets/*')).toBeLessThan(idx('/*'));
    expect(idx('https://kuiskan.netlify.app/*')).toBeLessThan(idx('/assets/*'));
  });

  it('build dilewati bila hanya tes, dokumen, atau aturan database yang berubah', () => {
    const perintah = nilai(toml.split('[build.environment]')[0], 'ignore');
    expect(perintah).toMatch(/^git diff --quiet \$CACHED_COMMIT_REF \$COMMIT_REF -- /);
    for (const jalur of ['src', 'public', 'index.html', 'package.json', 'package-lock.json', 'vite.config.js', 'netlify.toml']) expect(perintah).toContain(` ${jalur}`);
    for (const jalur of ['tests', 'database.rules.json', '.md', '.github']) expect(perintah).not.toContain(jalur);
  });
});
