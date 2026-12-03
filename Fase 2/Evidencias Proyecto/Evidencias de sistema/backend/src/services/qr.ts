import * as QRCode from 'qrcode';

// Genera un código QR como SVG (texto), listo para ponerlo dentro de una página HTML.
// Usamos SVG y no PNG porque se ve nítido al imprimir el afiche en cualquier tamaño.
export async function qrSvg(texto: string): Promise<string> {
  return QRCode.toString(texto, {
    type: 'svg',
    errorCorrectionLevel: 'M', // se sigue leyendo aunque ~15 % del código esté sucio o dañado
    margin: 1,
    color: { dark: '#000000', light: '#ffffff' },
  });
}