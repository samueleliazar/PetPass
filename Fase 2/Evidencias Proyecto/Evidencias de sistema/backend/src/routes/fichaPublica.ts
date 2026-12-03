import { Types } from 'mongoose';
import { Router } from 'express';
import { Mascota } from '../models/Mascota';
import { Tutor } from '../models/Tutor';
import { Raza } from '../models/Raza';
import { AlertaExtravio } from '../models/AlertaExtravio';
import { registrarLectura, guardarUbicacion } from '../services/lecturas';
import { fotoTemporal } from '../services/gcp';
import { qrSvg } from '../services/qr';

export const fichaPublicaRouter = Router();

// Seguridad: todo texto escrito por usuarios se "escapa" antes de ponerlo en el HTML.
// Así, si alguien escribe <script> en un mensaje, se muestra como texto y no se ejecuta.
function esc(valor: unknown): string {
  return String(valor ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
  );
}

function fecha(d?: Date | null): string {
  if (!d) return '';
  return new Date(d).toISOString().slice(0, 10).split('-').reverse().join('-');
}

function edad(nacimiento: Date): string {
  const n = new Date(nacimiento);
  const hoy = new Date();
  let meses = (hoy.getFullYear() - n.getFullYear()) * 12 + (hoy.getMonth() - n.getMonth());
  if (hoy.getDate() < n.getDate()) meses--;
  const anios = Math.floor(meses / 12);
  if (anios === 0) return `${meses} ${meses === 1 ? 'mes' : 'meses'}`;
  return `${anios} ${anios === 1 ? 'año' : 'años'}`;
}

function pagina(titulo: string, cuerpo: string): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(titulo)} · PetPass</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, system-ui, Roboto, sans-serif; background: #f5f5f5; color: #222; }
  main { max-width: 480px; margin: 0 auto; padding: 16px; }
  .tarjeta { background: #fff; border-radius: 14px; padding: 16px; margin-bottom: 14px; }
  .cabecera { text-align: center; }
  .foto { width: 120px; height: 120px; border-radius: 50%; object-fit: cover; background: #e8f5e9;
          display: flex; align-items: center; justify-content: center; font-size: 56px; margin: 0 auto 8px; }
  h1 { margin: 4px 0; font-size: 28px; }
  .sub { color: #666; margin: 2px 0; }
  .perdido { background: #c62828; color: #fff; }
  .perdido h2 { margin: 0 0 8px; }
  .perdido .detalle { color: #ffebee; font-size: 14px; margin-top: 8px; }
  .aviso { background: #e8f5e9; color: #1b5e20; text-align: center; }
  .boton { display: block; text-align: center; text-decoration: none; background: #2e7d32; color: #fff;
           font-size: 18px; font-weight: 600; padding: 16px; border-radius: 12px; margin-top: 10px; }
  .boton.secundario { background: #fff; color: #2e7d32; border: 2px solid #2e7d32; }
  button.boton { width: 100%; border: none; cursor: pointer; font-family: inherit; }
  button.boton:disabled { opacity: 0.6; }
  .estado { text-align: center; color: #555; font-size: 14px; margin: 10px 0 0; }
  .critica { background: #fff3e0; border-left: 6px solid #e65100; }
  .critica h2 { color: #e65100; }
  h2 { font-size: 18px; margin: 0 0 8px; }
  ul { margin: 0; padding-left: 20px; }
  li { margin: 4px 0; }
  .pie { text-align: center; color: #999; font-size: 12px; margin: 20px 0; }
</style>
</head>
<body><main>${cuerpo}<p class="pie">Ficha de emergencia · PetPass</p></main></body>
</html>`;
}

// "+56912345678" → "+56 9 1234 5678" (más fácil de leer en un afiche)
function formatearTelefono(telefono: string): string {
  const m = /^\+569(\d{4})(\d{4})$/.exec(telefono);
  return m ? `+56 9 ${m[1]} ${m[2]}` : telefono;
}

// Página del afiche "SE BUSCA": hoja tamaño carta/A4 lista para imprimir o guardar como PDF
function paginaAfiche(nombre: string, cuerpo: string): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>SE BUSCA: ${esc(nombre)} · PetPass</title>
<style>
  * { box-sizing: border-box; }
  @page { size: A4 portrait; margin: 10mm; }
  body { margin: 0; font-family: -apple-system, system-ui, Roboto, Arial, sans-serif; background: #eee; color: #111; }
  .acciones { max-width: 720px; margin: 0 auto; padding: 12px 16px; display: flex; gap: 10px; }
  .acciones button { flex: 1; font: inherit; font-size: 16px; font-weight: 600; padding: 14px;
                     border-radius: 12px; border: 2px solid #2e7d32; cursor: pointer; }
  .imprimir { background: #2e7d32; color: #fff; }
  .compartir { background: #fff; color: #2e7d32; }
  .hoja { max-width: 720px; margin: 0 auto 24px; background: #fff; padding: 24px; text-align: center;
          border-top: 18px solid #c62828; }
  .titulo { margin: 0; font-size: 64px; line-height: 1; font-weight: 900; letter-spacing: 4px; color: #c62828; }
  .foto { display: block; width: 100%; max-width: 440px; aspect-ratio: 1; object-fit: cover;
          margin: 16px auto; border-radius: 12px; background: #e8f5e9; }
  .sinfoto { display: flex; align-items: center; justify-content: center; font-size: 120px; }
  .nombre { margin: 8px 0 0; font-size: 48px; font-weight: 800; }
  .sub { margin: 4px 0; font-size: 20px; color: #444; }
  .mensaje { font-size: 22px; margin: 16px 0; line-height: 1.35; }
  .detalle { font-size: 18px; color: #333; margin: 4px 0; }
  .critica { display: inline-block; background: #fff3e0; color: #e65100; font-weight: 700;
             padding: 6px 12px; border-radius: 8px; margin-top: 10px; font-size: 17px; }
  .telefono { margin: 18px 0 6px; font-size: 20px; }
  .telefono strong { display: block; font-size: 40px; letter-spacing: 1px; }
  .qr { display: flex; align-items: center; justify-content: center; gap: 16px; margin-top: 18px;
        padding-top: 16px; border-top: 2px dashed #bbb; text-align: left; }
  .qr svg { width: 150px; height: 150px; flex: none; }
  .qr p { margin: 0; font-size: 18px; max-width: 280px; }
  .pie { margin-top: 14px; font-size: 13px; color: #888; }
  @media (max-width: 480px) {
    .titulo { font-size: 48px; } .nombre { font-size: 36px; } .telefono strong { font-size: 30px; }
    .qr { flex-direction: column; text-align: center; }
  }
  @media print {
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { background: #fff; }
    .acciones { display: none; }
    .hoja { max-width: none; margin: 0; padding: 0; border-top-width: 14px; }
    .foto { max-width: 95mm; }
  }
</style>
</head>
<body>
<div class="acciones">
  <button class="imprimir" type="button" onclick="window.print()">🖨️ Imprimir o guardar PDF</button>
  <button class="compartir" type="button" id="btnCompartir">📤 Compartir</button>
</div>
<div class="hoja">${cuerpo}</div>
<script>
(function () {
  var btn = document.getElementById('btnCompartir');
  if (!navigator.share) { btn.style.display = 'none'; return; }
  btn.addEventListener('click', function () {
    navigator.share({ title: document.title, url: location.href }).catch(function () {});
  });
})();
</script>
</body>
</html>`;
}

// GET /e/:token → ficha pública de emergencia (HU21, HU22, HU24). Sin login.
fichaPublicaRouter.get('/e/:token', async (req, res) => {
  res.set('Cache-Control', 'no-store'); // los datos pueden cambiar (por ejemplo, un extravío nuevo)

  const { token } = req.params;
  const noEncontrada = () =>
    res
      .status(404)
      .send(
        pagina(
          'Medalla no encontrada',
          `<div class="tarjeta cabecera"><div class="foto">🐾</div>
           <h1>Medalla no encontrada</h1>
           <p class="sub">Esta medalla no existe o fue desactivada por su dueño.</p></div>`
        )
      );

  if (!/^[A-Za-z0-9_-]{10,64}$/.test(token)) return noEncontrada();

  // Solo medallas ACTIVAS muestran datos (HU19: una medalla desvinculada deja de mostrar datos)
  const mascota = await Mascota.findOne({
    'medalla.token_publico': token,
    'medalla.estado_vinculacion': 'Activa',
  }).lean();
  if (!mascota) return noEncontrada();

  // Las demás consultas van en paralelo, para responder rápido (HU21: menos de 2 s)
  const [tutor, raza, alerta, foto] = await Promise.all([
    Tutor.findById(mascota.id_tutor).select('telefono contacto_alterno').lean(),
    Raza.findById(mascota.id_raza).select('nombre').lean(),
    mascota.estado_extraviado && mascota.id_alerta_activa
      ? AlertaExtravio.findOne({ _id: mascota.id_alerta_activa, estado: 'Activa' }).lean()
      : null,
    fotoTemporal(mascota.foto_perfil_url), // HU21: la foto (enlace temporal, el bucket es privado)
  ]);
    // HU25: registrar el escaneo. NO se espera (sin await), para no hacer más lenta la ficha.
  const canal = req.query.c === 'qr' ? 'QR' : 'NFC';
  const idLectura = new Types.ObjectId(); // se genera aquí para asociarle la ubicación después
  registrarLectura({
    id: idLectura,
    idMascota: mascota._id,
    idTutor: mascota.id_tutor,
    nombreMascota: mascota.nombre,
    uuidPlaca: canal === 'NFC' ? (mascota.medalla?.uuid_placa ?? null) : null,
    idAlerta: alerta?._id ?? null,
    canal,
    userAgent: req.get('user-agent'),
  }).catch((e) => console.error('No se pudo registrar la lectura:', e));

  const vis = mascota.visibilidad_publica ?? {
  telefono: true,
  alergias: true,
  tratamientos: false,
  vacunas: false,
};
  const eventos = mascota.eventos_clinicos ?? [];
  const recientes = (tipos: string[]) =>
    eventos
      .filter((e) => tipos.includes(e.tipo_registro))
      .sort((a, b) => new Date(b.fecha_evento).getTime() - new Date(a.fecha_evento).getTime())
      .slice(0, 5);

  let cuerpo = '';

  // Cabecera: foto, nombre, especie y raza, edad
  cuerpo += `<div class="tarjeta cabecera">
        ${foto
      ? `<img class="foto" src="${esc(foto)}" alt="Foto de ${esc(mascota.nombre)}">`
      : `<div class="foto">🐾</div>`}
    <h1>${esc(mascota.nombre)}</h1>
    <p class="sub">${esc(mascota.especie)}${raza ? ` · ${esc(raza.nombre)}` : ''}</p>
    <p class="sub">${esc(edad(mascota.fecha_nacimiento))}</p>
  </div>`;

  // HU21 y HU34: si está extraviada, el mensaje de la alerta ACTIVA
  if (alerta) {
    cuerpo += `<div class="tarjeta perdido">
      <h2>🚨 ¡Estoy perdido/a!</h2>
      <p>${esc(alerta.mensaje)}</p>
      ${alerta.ultima_ubicacion ? `<p class="detalle">Última vez visto/a: ${esc(alerta.ultima_ubicacion)}</p>` : ''}
      <p class="detalle">Reportado el ${fecha(alerta.fecha_inicio)}</p>
    </div>`;
  } else {
    cuerpo += `<div class="tarjeta aviso">Si me encontraste, por favor contacta a mi familia. ¡Gracias!</div>`;
  }

  // HU21 y HU04: botón de llamar (ambos números, solo si el teléfono es visible)
  if (vis.telefono && tutor?.telefono) {
    cuerpo += `<div class="tarjeta">
      <a class="boton" href="tel:${esc(tutor.telefono)}">📞 Llamar a mi familia</a>
      ${tutor.contacto_alterno
        ? `<a class="boton secundario" href="tel:${esc(tutor.contacto_alterno)}">📞 Contacto alterno</a>`
        : ''}
    </div>`;
  }

  // Recta final: compartir la ubicación con el tutor (solo si la persona toca el botón y da permiso)
  cuerpo += `<div class="tarjeta">
    <button class="boton" id="btnUbicacion" type="button">📍 Compartir mi ubicación con su familia</button>
    <p class="estado" id="estadoUbicacion">Solo se envía si tocas el botón y das permiso.</p>
  </div>
  <script>
  (function () {
    var btn = document.getElementById('btnUbicacion');
    var estado = document.getElementById('estadoUbicacion');
    btn.addEventListener('click', function () {
      if (!navigator.geolocation) {
        estado.textContent = 'Tu navegador no permite compartir la ubicación.';
        return;
      }
      btn.disabled = true;
      estado.textContent = 'Obteniendo tu ubicación…';
      navigator.geolocation.getCurrentPosition(function (pos) {
        fetch('/e/${esc(token)}/ubicacion', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lectura: '${idLectura}',
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            precision: pos.coords.accuracy
          })
        }).then(function (r) {
          if (r.ok) {
            estado.textContent = '✅ ¡Gracias! Su familia recibió tu ubicación.';
          } else {
            estado.textContent = 'No se pudo enviar. Por favor llama a su familia.';
            btn.disabled = false;
          }
        }).catch(function () {
          estado.textContent = 'Sin conexión. Intenta de nuevo.';
          btn.disabled = false;
        });
      }, function () {
        estado.textContent = 'No diste permiso para usar tu ubicación.';
        btn.disabled = false;
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
  })();
  </script>`;

  // HU24 y HU23: condiciones críticas, SIEMPRE visibles
  if (mascota.condiciones_criticas?.length) {
    cuerpo += `<div class="tarjeta critica"><h2>⚠️ Condiciones importantes</h2><ul>
      ${mascota.condiciones_criticas.map((c) => `<li>${esc(c)}</li>`).join('')}
    </ul></div>`;
  }

  // HU24: lo demás, solo si el tutor lo marcó como público
  if (vis.alergias && mascota.alergias?.length) {
    cuerpo += `<div class="tarjeta critica"><h2>Alergias</h2><ul>
      ${mascota.alergias.map((a) => `<li>${esc(a)}</li>`).join('')}
    </ul></div>`;
  }

  const tratamientos = recientes(['Tratamiento', 'Receta']);
  if (vis.tratamientos && tratamientos.length) {
    cuerpo += `<div class="tarjeta"><h2>💊 Tratamientos recientes</h2><ul>
      ${tratamientos
        .map((t) => `<li>${esc(t.nombre)}${t.dosis ? ` · ${esc(t.dosis)}` : ''} (${fecha(t.fecha_evento)})</li>`)
        .join('')}
    </ul></div>`;
  }

  const vacunas = recientes(['Vacuna']);
  if (vis.vacunas && vacunas.length) {
    cuerpo += `<div class="tarjeta"><h2>💉 Vacunas</h2><ul>
      ${vacunas.map((v) => `<li>${esc(v.nombre)} (${fecha(v.fecha_evento)})</li>`).join('')}
    </ul></div>`;
  }

  // HU24 y HU23: nunca se muestran el correo ni los documentos escaneados (simplemente no se consultan)
  res.send(pagina(mascota.nombre, cuerpo));
});

// Recta final: quien escaneó la medalla comparte su ubicación con el tutor (botón de la ficha). Sin login.
fichaPublicaRouter.post('/e/:token/ubicacion', async (req, res) => {
  const { token } = req.params;
  const { lectura, lat, lng, precision } = req.body ?? {};

  const valido =
    /^[A-Za-z0-9_-]{10,64}$/.test(token) &&
    typeof lectura === 'string' &&
    Types.ObjectId.isValid(lectura) &&
    typeof lat === 'number' && lat >= -90 && lat <= 90 &&
    typeof lng === 'number' && lng >= -180 && lng <= 180;
  if (!valido) {
    res.status(400).json({ error: 'Datos de ubicación inválidos' });
    return;
  }

  const mascota = await Mascota.findOne({
    'medalla.token_publico': token,
    'medalla.estado_vinculacion': 'Activa',
  })
    .select('_id id_tutor nombre')
    .lean();
  if (!mascota) {
    res.status(404).json({ error: 'Medalla no encontrada' });
    return;
  }

  const ok = await guardarUbicacion({
    idLectura: lectura,
    idMascota: mascota._id,
    idTutor: mascota.id_tutor,
    nombreMascota: mascota.nombre,
    lat,
    lng,
    precision: typeof precision === 'number' && precision >= 0 ? Math.round(precision) : null,
  });
  if (!ok) {
    res.status(409).json({ error: 'La ubicación ya se envió o el escaneo expiró' });
    return;
  }
  res.json({ ok: true });
});

// Recta final: GET /e/:token/afiche → afiche "SE BUSCA" para imprimir o compartir. Sin login.
// Solo existe mientras la mascota está reportada como extraviada (con la alerta ACTIVA).
fichaPublicaRouter.get('/e/:token/afiche', async (req, res) => {
  res.set('Cache-Control', 'no-store');

  const { token } = req.params;
  const noDisponible = (titulo: string, texto: string) =>
    res
      .status(404)
      .send(
        pagina(
          titulo,
          `<div class="tarjeta cabecera"><div class="foto">🐾</div>
           <h1>${esc(titulo)}</h1><p class="sub">${texto}</p></div>`
        )
      );

  if (!/^[A-Za-z0-9_-]{10,64}$/.test(token)) {
    return noDisponible('Afiche no encontrado', 'Esta medalla no existe o fue desactivada por su dueño.');
  }

  const mascota = await Mascota.findOne({
    'medalla.token_publico': token,
    'medalla.estado_vinculacion': 'Activa',
  }).lean();
  if (!mascota) {
    return noDisponible('Afiche no encontrado', 'Esta medalla no existe o fue desactivada por su dueño.');
  }

  const alerta =
    mascota.estado_extraviado && mascota.id_alerta_activa
      ? await AlertaExtravio.findOne({ _id: mascota.id_alerta_activa, estado: 'Activa' }).lean()
      : null;
  if (!alerta) {
    return noDisponible(
      'Afiche no disponible',
      `${esc(mascota.nombre)} no está reportada como extraviada, así que el afiche ya no se muestra.`
    );
  }

  // El QR lleva a la ficha de emergencia; "?c=qr" hace que el escaneo quede registrado como QR
  const base = (process.env.PUBLIC_URL ?? `https://${req.get('host')}`).replace(/\/$/, '');
  const urlFicha = `${base}/e/${token}?c=qr`;

  const [tutor, raza, foto, qr] = await Promise.all([
    Tutor.findById(mascota.id_tutor).select('telefono').lean(),
    Raza.findById(mascota.id_raza).select('nombre').lean(),
    fotoTemporal(mascota.foto_perfil_url),
    qrSvg(urlFicha),
  ]);

  // El teléfono solo aparece si el tutor lo tiene visible en su privacidad (igual que en la ficha)
  const verTelefono = mascota.visibilidad_publica?.telefono ?? true;
  const telefono = verTelefono ? tutor?.telefono : null;
  const criticas = mascota.condiciones_criticas ?? [];

  const cuerpo = `
    <h1 class="titulo">SE BUSCA</h1>
    ${foto
      ? `<img class="foto" src="${esc(foto)}" alt="Foto de ${esc(mascota.nombre)}">`
      : `<div class="foto sinfoto">🐾</div>`}
    <h2 class="nombre">${esc(mascota.nombre)}</h2>
    <p class="sub">${esc(mascota.especie)}${raza ? ` · ${esc(raza.nombre)}` : ''} · ${esc(edad(mascota.fecha_nacimiento))}</p>
    <p class="mensaje">${esc(alerta.mensaje)}</p>
    ${alerta.ultima_ubicacion
      ? `<p class="detalle">📍 Última vez visto/a: <strong>${esc(alerta.ultima_ubicacion)}</strong></p>`
      : ''}
    <p class="detalle">Perdido/a desde el ${fecha(alerta.fecha_inicio)}</p>
    ${criticas.length
      ? `<p class="critica">⚠️ Importante: ${criticas.map((c) => esc(c)).join(' · ')}</p>`
      : ''}
    ${telefono
      ? `<p class="telefono">Si lo/la ves, llama a su familia:<strong>${esc(formatearTelefono(telefono))}</strong></p>`
      : ''}
    <div class="qr">${qr}
      <p><strong>Escanea este código</strong> con la cámara del celular para ver su ficha de emergencia y avisar a su familia.</p>
    </div>
    <p class="pie">Afiche generado con PetPass</p>`;

  res.send(paginaAfiche(mascota.nombre, cuerpo));
});