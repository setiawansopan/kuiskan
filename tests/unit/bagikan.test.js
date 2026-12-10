import { describe, it, expect } from 'vitest';
import { pesanBagikan, urlWhatsApp, tautanBagikan, urlPanduan } from '../../src/lib/bagikan.js';

describe('bagikan ke WhatsApp', () => {
  const situs = 'https://kuiskan.netlify.app/';
  it('pesan memuat kalimat ajakan dan alamat situs', () => {
    const m = pesanBagikan(situs);
    expect(m).toContain('Kuiskan');
    expect(m).toContain('Coba juga yuk');
    expect(m).toContain(`Coba juga yuk: ${situs}`);
  });
  it('pesan juga memuat tautan halaman panduan', () => {
    expect(urlPanduan(situs)).toBe('https://kuiskan.netlify.app/panduan');
    expect(pesanBagikan(situs)).toContain('Panduan lengkap pemakaian');
    expect(pesanBagikan(situs).endsWith('https://kuiskan.netlify.app/panduan')).toBe(true);
    expect(urlPanduan('https://x.id/?a=1&b=2')).toBe('https://x.id/panduan');
    expect(urlPanduan('bukan alamat')).toBe('bukan alamat/panduan');
  });
  it('tautan wa.me berisi pesan yang ter-encode dan bisa dibaca kembali utuh', () => {
    const u = new URL(urlWhatsApp(situs));
    expect(u.origin).toBe('https://wa.me');
    expect(u.searchParams.get('text')).toBe(pesanBagikan(situs));
  });
  it('alamat berparameter tidak merusak tautan', () => {
    const alamat = 'https://x.id/?a=1&b=2';
    expect(new URL(urlWhatsApp(alamat)).searchParams.get('text')).toContain(alamat);
  });
  it('tautan membuka tab baru secara aman; tanpa alamat tidak ada tautan', () => {
    const h = tautanBagikan(situs);
    expect(h).toContain('target="_blank"');
    expect(h).toContain('rel="noopener noreferrer"');
    expect(h).toContain('Bagikan via WhatsApp');
    expect(tautanBagikan('')).toBe('');
  });
});
