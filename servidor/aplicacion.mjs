import { readFileSync } from 'node:fs';
import {
  abrirSesion, cerrarSesion, cuentaActual, hashClave, normalizarUsuario,
  validarClave, validarCredenciales,
} from './cuentas.mjs';
import { reporteCsv, resumen } from './reportes.mjs';

const idValido = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const cabeceras = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};
const json = (body, status = 200, extra = {}) => Response.json(body, { status, headers: { ...cabeceras, ...extra } });
const error = (mensaje, status) => json({ error: mensaje }, status);
const fecha = () => new Date().toISOString();
const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url));

export function crearAplicacion(db) {
  const datos = leer('../base-datos/centros.json');
  const centros = new Map(JSON.parse(datos).map((centro) => [centro.id, centro]));
  const acceso = leer('../public/acceso.html');
  const archivos = new Map([
    ['/', [leer('../public/index.html'), 'text/html']],
    ['/login', [acceso, 'text/html']],
    ['/registro', [acceso, 'text/html']],
    ['/acceso', [acceso, 'text/html']],
    ['/app.js', [leer('../public/app.js'), 'text/javascript']],
    ['/acceso.js', [leer('../public/acceso.js'), 'text/javascript']],
    ['/tema.js', [leer('../public/tema.js'), 'text/javascript']],
    ['/style.css', [leer('../public/style.css'), 'text/css']],
    ['/centros.json', [datos, 'application/json']],
  ]);
  let intentos = [];
  let verificacionesEnCurso = 0;

  function cuentaPublica(cuenta) {
    return cuenta ? { username: cuenta.username, role: cuenta.role } : null;
  }

  function comunidad(cuenta) {
    const totals = db.prepare('SELECT center_id, category, count(*) AS total FROM confirmations GROUP BY center_id, category').all();
    const mine = cuenta ? db.prepare('SELECT center_id, category FROM confirmations WHERE account_id = ?').all(cuenta.id) : [];
    return json({ totals, mine });
  }

  async function autenticar(request, data, registro) {
    const usuario = normalizarUsuario(data.user);
    const clave = data.password;
    if (registro) {
      const fallo = validarCredenciales(usuario, clave);
      if (fallo) return error(fallo, 400);
    } else if (!usuario || typeof clave !== 'string' || !clave || clave.length > 128) {
      return error('Usuario o contraseña incorrectos.', 401);
    }
    const ahora = Date.now();
    intentos = intentos.filter((instante) => ahora - instante < 60_000);
    if (intentos.length >= 40 || verificacionesEnCurso >= 4) {
      return error('Espera un momento antes de volver a intentar.', 429);
    }
    intentos.push(ahora);
    verificacionesEnCurso++;
    try {
      if (registro) {
        const hash = await hashClave(clave);
        const alta = db.prepare("INSERT OR IGNORE INTO accounts (username, password_hash, role) VALUES (?, ?, 'user')")
          .run(usuario, hash);
        if (!alta.changes) return error('Ese nombre de usuario ya está en uso.', 409);
      }
      const cuenta = db.prepare('SELECT id, username, password_hash, role FROM accounts WHERE username = ?').get(usuario);
      if (!registro && !await validarClave(clave, cuenta?.password_hash)) {
        return error('Usuario o contraseña incorrectos.', 401);
      }
      const cookie = abrirSesion(db, request, cuenta.id);
      return json({ account: cuentaPublica(cuenta) }, registro ? 201 : 200, { 'Set-Cookie': cookie });
    } finally {
      verificacionesEnCurso--;
    }
  }

  return async function responder(request) {
    const url = new URL(request.url);
    const ruta = url.pathname;
    if (request.method === 'GET' && archivos.has(ruta)) {
      const [body, type] = archivos.get(ruta);
      return new Response(body, { headers: { ...cabeceras, 'Content-Type': type + '; charset=utf-8' } });
    }

    const cuenta = cuentaActual(db, request);
    if (request.method === 'GET') {
      if (ruta === '/api/cuenta') return json({ account: cuentaPublica(cuenta) });
      if (ruta === '/api/comunidad') return comunidad(cuenta);
      if (ruta === '/api/admin/resumen' || ruta === '/api/admin/reporte.csv') {
        if (cuenta?.role !== 'admin') return error('Acceso de administrador requerido.', 403);
        if (ruta.endsWith('resumen')) return json(resumen(db, centros));
        return new Response(reporteCsv(db, centros), { headers: {
          ...cabeceras, 'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="ecoruta-reporte.csv"',
        } });
      }
    }
    if (request.method !== 'POST' || !ruta.startsWith('/api/')) return error('Página no encontrada.', 404);
    const origen = request.headers.get('Origin');
    if (origen && origen !== url.origin) return error('Origen inválido.', 403);
    if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') {
      return error('Formato inválido.', 415);
    }
    let data;
    try { data = await request.json(); } catch { return error('Formato inválido.', 400); }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return error('Formato inválido.', 400);

    if (ruta === '/api/entrar' || ruta === '/api/registro') return autenticar(request, data, ruta.endsWith('registro'));
    if (ruta === '/api/salir') return json({ account: null }, 200, { 'Set-Cookie': cerrarSesion(db, request) });
    if (ruta === '/api/confirmar') {
      if (!cuenta) return error('Inicia sesión para confirmar.', 401);
      if (!centros.get(data.center)?.categorias.includes(data.category)) return error('Selecciona un residuo de este centro.', 400);
      const alta = db.prepare('INSERT OR IGNORE INTO confirmations VALUES (?, ?, ?, ?)')
        .run(cuenta.id, data.center, data.category, fecha());
      const { total } = db.prepare('SELECT count(*) AS total FROM confirmations WHERE center_id = ? AND category = ?')
        .get(data.center, data.category);
      return json({ saved: Boolean(alta.changes), total });
    }
    if (ruta !== '/api/route' && ruta !== '/api/survey') return error('Página no encontrada.', 404);
    if (typeof data.id !== 'string' || !idValido.test(data.id)) return error('Identificador inválido.', 400);
    if (ruta === '/api/route') {
      if (!centros.get(data.center)?.direccion) return error('Centro sin dirección disponible.', 400);
      db.prepare('INSERT OR IGNORE INTO route_clicks (id, center_id, created_at) VALUES (?, ?, ?)')
        .run(data.id, data.center, fecha());
      return json({ saved: true });
    }
    const respuestas = [data.before, data.aware, data.after];
    const calificacion = data.ease;
    if (!respuestas.every((valor) => valor === 0 || valor === 1) ||
      !Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5) {
      return error('Completa todas las preguntas de la encuesta.', 400);
    }
    const alta = db.prepare('INSERT OR IGNORE INTO surveys (id, before_known, aware, after_known, ease_rating, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(data.id, ...respuestas, calificacion, fecha());
    return json({ saved: Boolean(alta.changes) });
  };
}
