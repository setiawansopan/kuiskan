import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const rules = JSON.parse(readFileSync('database.rules.json', 'utf8')).rules;

// Salinan data publik kuis di dalam sesi harus memakai aturan yang sama dengan kuis aslinya, kecuali
// pemeriksaan kunci jawaban (sesi tidak membawa kunci di node yang sama) dan aturan baca/tulis.
describe('aturan data kuis di sesi sama dengan di quizzes', () => {
  const klausaKunci = / && \(newData\.parent\(\)\.parent\(\)\.child\('mode'\)\.val\(\) !== 'kompetisi' \|\| .*?\.child\(\$i\)\.exists\(\)\)/;
  const bersihkan = node => JSON.parse(JSON.stringify(node, (k, v) => (k === '.validate' && typeof v === 'string' ? v.replace(klausaKunci, '') : v)));

  it('subtree validasi kuis identik', () => {
    const asli = bersihkan(rules.quizzes.$uid.$qid);
    const salinan = bersihkan(rules.sessions.$pin.quiz);
    delete asli['.write']; delete salinan['.read'];
    expect(salinan).toEqual(asli);
  });
  it('klausa kunci memang ada di quizzes dan tidak ada di sesi (agar pemeriksaan di atas bermakna)', () => {
    expect(JSON.stringify(rules.quizzes.$uid.$qid)).toMatch(klausaKunci);
    expect(JSON.stringify(rules.sessions.$pin.quiz)).not.toMatch(/quizKeys/);
  });
});

describe('aturan sesi: jaring pengaman bentuk', () => {
  it('peserta tidak diberi akses baca ke kunci dan jawaban pada tingkat mana pun', () => {
    const s = rules.sessions.$pin;
    expect(s.kunci['.read']).toBeUndefined();
    expect(s['.read']).toMatch(/host/);
    expect(s.answers['.read']).toMatch(/host/);
    expect(s.answers.$i.$uid['.read']).toMatch(/auth\.uid === \$uid/);
  });
  it('semua bidang yang ditulis guru dijaga: skor, benar, dan terakhir memeriksa host', () => {
    const p = rules.sessions.$pin.players.$uid;
    for (const f of ['skor', 'benar', 'terakhir']) expect(p[f]['.validate']).toMatch(/host/);
  });
});
