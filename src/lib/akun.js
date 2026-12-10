// Username guru: huruf kecil, angka, garis bawah, strip; 3-20 karakter.
export const POLA_USERNAME = /^[a-z0-9_-]{3,20}$/;
export const normalUsername = s => String(s == null ? '' : s).trim().toLowerCase();
export const usernameValid = s => POLA_USERNAME.test(s);
export const adalahEmail = s => String(s || '').includes('@');
