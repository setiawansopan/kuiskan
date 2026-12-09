// Bentuk data sesi langsung (tanpa Firebase, agar bisa dipakai bersama oleh aplikasi dan tes).
//
//   sessions/<pin>
//     host, quizId, createdAt
//     quiz      salinan data publik kuis (tanpa kunci jawaban); dibaca peserta
//     kunci     kunci jawaban; hanya guru pemilik sesi yang bisa membaca
//     state     {status: 'lobi' | 'soal' | 'kunci' | 'selesai', index}
//     jadwal/i  {mulai, batas, aktif}  waktu server; aktif = true selama soal i menerima jawaban
//     reveal/i  {kunci, jumlah, total}  hasil soal i, ditulis guru saat soal ditutup
//     players/uid  {nama, skor, benar, terakhir}  nama ditulis peserta; sisanya hanya oleh guru
//     answers/i/uid  {p, t}  jawaban peserta; t = waktu server; hanya bisa ditulis sekali
import { normalKuis, pisahKunci, gabungKunci } from './quiz.js';

export const STATUS = { LOBI: 'lobi', SOAL: 'soal', KUNCI: 'kunci', SELESAI: 'selesai' };

// PIN 6 angka, tidak berawalan 0.
export const buatPin = () => String(100000 + Math.floor(Math.random() * 900000));

export function dataSesi(uid, quizId, kuis, sekarang = Date.now()) {
  const { pub, keys } = pisahKunci(normalKuis(kuis));
  const data = { host: uid, createdAt: sekarang, quiz: pub, state: { status: STATUS.LOBI, index: 0 } };
  if (quizId) data.quizId = quizId;
  if (keys) data.kunci = keys;
  return data;
}

// Ubah data sesi dari database (array bisa berupa objek) menjadi kuis biasa; kunci opsional (hanya guru yang punya).
export function kuisDariSesi(quiz, kunci) {
  const questions = Array.isArray(quiz.questions) ? quiz.questions : Object.values(quiz.questions || {});
  const keys = kunci ? (Array.isArray(kunci) ? kunci : Object.values(kunci)) : null;
  return normalKuis(gabungKunci({ ...quiz, questions }, keys));
}

// Objek berindeks angka dari database (jadwal, jawaban, reveal) menjadi peta biasa.
export const peta = v => (v && typeof v === 'object' ? v : {});
