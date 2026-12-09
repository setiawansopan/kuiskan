// Baca dan tulis berkas Excel (.xlsx). Versi "universal" tanpa web worker, jalan di browser dan Node.
import writeExcelFile from 'write-excel-file/universal';
import { readSheet } from 'read-excel-file/universal';

export const TIPE_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const LEBAR = [48, 14, 22, 22, 22, 22, 22, 22, 10, 8, 8];

// Baris pertama dijadikan tebal. Hasilnya Blob siap diunduh.
export function tulisExcel(baris) {
  const data = baris.map((r, i) => (i === 0 ? r.map(v => ({ value: v, fontWeight: 'bold' })) : r.map(v => (v === '' ? null : v))));
  return writeExcelFile(data, { columns: LEBAR.map(width => ({ width })) }).toBlob();
}

// Membaca sheet pertama dari File atau Blob .xlsx menjadi larik baris.
export async function bacaExcel(berkas) {
  try { return await readSheet(berkas); } catch (e) {
    throw new Error('File Excel tidak bisa dibaca. Pastikan formatnya .xlsx (bukan .xls atau .csv).');
  }
}
