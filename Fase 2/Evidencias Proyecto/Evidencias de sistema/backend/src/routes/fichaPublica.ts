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

// Íconos de trazo (sin emojis), del mismo estilo que la app
const TRAZO =
  'width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const ICONO = {
  telefono: `<svg ${TRAZO}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>`,
  ubicacion: `<svg ${TRAZO}><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>`,
  hospital: `<svg ${TRAZO}><path d="M3 21h18M5 21V8l7-5 7 5v13M12 10v6M9 13h6"/></svg>`,
  alerta: `<svg ${TRAZO}><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>`,
  huella: (tamano: number, color: string) =>
    `<svg width="${tamano}" height="${tamano}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 13.5c-3 0-5 2.6-5 4.6c0 1.5 1.2 2 2.5 2c1 0 1.6-.5 2.5-.5s1.5.5 2.5.5c1.3 0 2.5-.5 2.5-2c0-2-2-4.6-5-4.6z"/><circle cx="5.5" cy="10.5" r="1.8"/><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="18.5" cy="10.5" r="1.8"/></svg>`,
};

// "30 de noviembre" (hora de Chile)
function fechaEnPalabras(d: Date): string {
  return new Date(d).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', timeZone: 'America/Santiago' });
}

// Página base (diseño Pasaporte). "banda" es la franja de color de arriba (opcional).
function pagina(titulo: string, cuerpo: string, banda = ''): string {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(titulo)} · PetScope</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@500;600;700;800;900&display=swap" rel="stylesheet">
<style>
  :root { --marca:#2E7D32; --marca-suave:#E8F5E9; --alerta:#C2410C; --alerta-suave:#FFE9D6; --alerta-fondo:#FFF4EC;
          --alerta-texto:#8A3B00; --papel:#FAF6EE; --tinta:#1F2A24; --medio:#4A4943; --suave:#6B6A60;
          --borde:#E8E1D3; --separador:#EFEAE0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Nunito', system-ui, -apple-system, Roboto, sans-serif; color: var(--tinta); background: #fff; }
  .banda { background: var(--alerta); color: #fff; text-align: center; padding: 28px 20px 18px; }
  .banda.verde { background: var(--marca); }
  .banda h1 { margin: 0; font-size: 28px; font-weight: 900; }
  .banda p { margin: 4px 0 0; font-size: 14px; font-weight: 600; color: var(--alerta-suave); }
  .banda.verde p { color: var(--marca-suave); }
  main { max-width: 480px; margin: 0 auto; padding: 16px 20px 0; }
  .perfil { display: flex; gap: 14px; align-items: center; }
  .perfil .foto { width: 110px; height: 110px; border-radius: 24px; object-fit: cover; background: #E3E8DE;
                  display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .perfil h2 { margin: 0; font-size: 30px; font-weight: 900; line-height: 1.05; }
  .perfil p { margin: 4px 0 0; font-size: 15px; color: var(--medio); line-height: 1.35; }
  .alerta { display: flex; gap: 10px; margin-top: 14px; background: var(--alerta-fondo); border: 2px solid var(--alerta);
            border-radius: 16px; padding: 12px 14px; color: var(--alerta-texto); font-size: 15px; line-height: 1.4; }
  .alerta strong { display: block; font-weight: 800; }
  .alerta ul { margin: 2px 0 0; padding-left: 18px; }
  .cita { margin: 12px 0 0; background: var(--papel); border-radius: 14px; padding: 12px 14px; font-size: 15px;
          color: var(--medio); line-height: 1.4; }
  .cita .quien { color: var(--suave); }
  .cita .detalle { display: block; margin-top: 6px; font-size: 13px; color: var(--suave); }
  .acciones { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
  .btn { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; height: 56px;
         border-radius: 999px; font-family: inherit; font-weight: 800; font-size: 17px; text-decoration: none; cursor: pointer; }
  .btn-principal { background: var(--marca); color: #fff; border: none; }
  .btn-contorno { background: #fff; color: var(--marca); border: 2px solid var(--marca); height: 52px; font-size: 16px; }
  .btn-enlace { height: 44px; background: none; border: none; color: var(--tinta); font-size: 15px; text-decoration: underline; }
  .btn:disabled { opacity: 0.6; }
  .estado { text-align: center; color: var(--suave); font-size: 14px; margin: 0; }
  .seccion { margin-top: 18px; }
  .seccion h3 { margin: 0 0 8px; font-size: 13px; font-weight: 800; letter-spacing: 1px; color: var(--suave); text-transform: uppercase; }
  .seccion ul { margin: 0; padding: 0; list-style: none; border: 1px solid var(--borde); border-radius: 16px; }
  .seccion li { padding: 10px 14px; font-size: 15px; border-top: 1px solid var(--separador); }
  .seccion li:first-child { border-top: none; }
  .seccion li span { color: var(--suave); font-size: 13px; }
  .pie { display: flex; gap: 10px; align-items: center; margin-top: 24px; padding: 14px 0 28px;
         border-top: 1px solid var(--separador); font-size: 12px; color: var(--suave); line-height: 1.35; }
  .pie .logo { width: 30px; height: 30px; border-radius: 50%; background: var(--marca); display: flex;
               align-items: center; justify-content: center; flex-shrink: 0; }
  .pie b { color: var(--marca); }
  /* Páginas simples: "Medalla no encontrada" y "Afiche no disponible" */
  .tarjeta { background: var(--papel); border-radius: 18px; padding: 20px; margin-top: 24px; }
  .cabecera { text-align: center; }
  .cabecera .foto { width: 96px; height: 96px; border-radius: 50%; background: var(--marca-suave); display: flex;
                    align-items: center; justify-content: center; font-size: 48px; margin: 0 auto 8px; }
  .cabecera h1 { margin: 4px 0; font-size: 24px; font-weight: 900; }
  .sub { color: var(--suave); margin: 2px 0; }
</style>
</head>
<body>${banda}<main>${cuerpo}
<footer class="pie"><span class="logo">${ICONO.huella(16, '#fff')}</span>
<span><b>PetScope</b> · Solo se muestran los datos que su familia eligió compartir.</span></footer>
</main></body>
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
<title>SE BUSCA: ${esc(nombre)} · PetScope</title>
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

const descripcion = [mascota.especie, raza?.nombre, edad(mascota.fecha_nacimiento)].filter(Boolean).join(' · ');

  // Franja de arriba: naranja si está perdida (HU21 y HU34), verde si no
  const banda = alerta
    ? `<header class="banda"><h1>¡Hola! Me perdí</h1>
       <p>Mi familia me busca desde el ${esc(fechaEnPalabras(alerta.fecha_inicio))}</p></header>`
    : `<header class="banda verde"><h1>¿Me encontraste?</h1><p>Por favor avisa a mi familia. ¡Gracias!</p></header>`;

  // Foto, nombre, especie, raza y edad (HU21)
  let cuerpo = `<section class="perfil">
    ${foto
      ? `<img class="foto" src="${esc(foto)}" alt="Foto de ${esc(mascota.nombre)}">`
      : `<div class="foto">${ICONO.huella(52, '#4E6B50')}</div>`}
    <div><h2>Soy ${esc(mascota.nombre)}</h2><p>${esc(descripcion)}</p></div>
  </section>`;

  // HU24 y HU23: condiciones críticas SIEMPRE; alergias solo si el tutor las dejó visibles
  const criticas = mascota.condiciones_criticas ?? [];
  const alergiasVisibles = vis.alergias ? (mascota.alergias ?? []) : [];
  if (criticas.length || alergiasVisibles.length) {
    cuerpo += `<div class="alerta" role="note">${ICONO.alerta}<div>
      <strong>Importante para mi salud</strong><ul>
      ${criticas.map((c) => `<li>${esc(c)}</li>`).join('')}
      ${alergiasVisibles.map((a) => `<li>Alergia: ${esc(a)}</li>`).join('')}
      </ul></div></div>`;
  }

  // HU34: el mensaje de la familia (solo con la alerta ACTIVA)
  if (alerta) {
    cuerpo += `<blockquote class="cita">“${esc(alerta.mensaje)}” <span class="quien">— su familia</span>
      ${alerta.ultima_ubicacion ? `<span class="detalle">Última vez visto/a: ${esc(alerta.ultima_ubicacion)}</span>` : ''}
    </blockquote>`;
  }

  // Botones: llamar (HU21 y HU04, solo si el teléfono es visible), compartir ubicación y veterinaria cercana
  cuerpo += `<div class="acciones">`;
  if (vis.telefono && tutor?.telefono) {
    cuerpo += `<a class="btn btn-principal" href="tel:${esc(tutor.telefono)}">${ICONO.telefono}Llamar a mi familia</a>`;
    if (tutor.contacto_alterno) {
      cuerpo += `<a class="btn btn-contorno" href="tel:${esc(tutor.contacto_alterno)}">${ICONO.telefono}Contacto alterno</a>`;
    }
  }
  cuerpo += `<button class="btn btn-contorno" id="btnUbicacion" type="button">${ICONO.ubicacion}Compartir mi ubicación</button>
    <p class="estado" id="estadoUbicacion">Solo se envía si tocas el botón y das permiso.</p>
    <a class="btn btn-enlace" href="https://www.google.com/maps/search/veterinaria+de+urgencia" target="_blank" rel="noopener">${ICONO.hospital}Veterinaria de urgencia cercana</a>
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

  // HU24: tratamientos y vacunas, solo si el tutor los marcó como públicos
  const tratamientos = recientes(['Tratamiento', 'Receta']);
  if (vis.tratamientos && tratamientos.length) {
    cuerpo += `<section class="seccion"><h3>Tratamientos recientes</h3><ul>
      ${tratamientos
        .map((t) => `<li>${esc(t.nombre)}${t.dosis ? ` · ${esc(t.dosis)}` : ''} <span>· ${fecha(t.fecha_evento)}</span></li>`)
        .join('')}
    </ul></section>`;
  }

  const vacunas = recientes(['Vacuna']);
  if (vis.vacunas && vacunas.length) {
    cuerpo += `<section class="seccion"><h3>Vacunas</h3><ul>
      ${vacunas.map((v) => `<li>${esc(v.nombre)} <span>· ${fecha(v.fecha_evento)}</span></li>`).join('')}
    </ul></section>`;
  }

  // HU24 y HU23: nunca se muestran el correo ni los documentos escaneados (simplemente no se consultan)
  res.send(pagina(mascota.nombre, cuerpo, banda));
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
    <p class="pie">Afiche generado con PetScope</p>`;

  res.send(paginaAfiche(mascota.nombre, cuerpo));
});