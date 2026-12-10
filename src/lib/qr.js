import qrcode from 'qrcode-generator';

// Kode QR sebagai SVG yang skalanya mengikuti wadahnya.
export function svgQr(url) {
  const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
  return qr.createSvgTag({ cellSize: 1, margin: 2, scalable: true });
}
