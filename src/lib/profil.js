// Profil guru: nama (wajib) serta asal sekolah dan asal daerah (tidak wajib). Fungsi murni supaya mudah diuji.
export const BATAS_PROFIL = { nama: 60, sekolah: 80, daerah: 60 };

const rapikan = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

// Isian formulir menjadi data yang rapi dan dipotong sesuai batas; isian opsional yang kosong menjadi ''.
// Mengembalikan { data, galat }: galat berisi pesan bila nama kosong, selain itu ''.
export function normalProfil({ nama, sekolah, daerah } = {}) {
  const data = {
    nama: rapikan(nama).slice(0, BATAS_PROFIL.nama),
    sekolah: rapikan(sekolah).slice(0, BATAS_PROFIL.sekolah),
    daerah: rapikan(daerah).slice(0, BATAS_PROFIL.daerah)
  };
  return { data, galat: data.nama ? '' : 'Nama tidak boleh kosong.' };
}

// Ringkasan satu baris untuk admin, mis. "SMPN 1 Contoh · IPA"; kosong bila keduanya tidak diisi.
export const ringkasProfil = p => [p && p.sekolah, p && p.daerah].map(rapikan).filter(Boolean).join(' · ');
