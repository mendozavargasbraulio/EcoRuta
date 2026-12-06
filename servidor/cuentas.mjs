import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derivar = promisify(scrypt);
const usuarioValido = /^[a-z0-9_.-]{3,32}$/;
const duracion = 12 * 60 * 60;
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export function normalizarUsuario(valor) {
  return typeof valor === 'string' ? valor.trim().toLowerCase() : '';
}

export function validarCredenciales(usuario, clave) {
  if (!usuarioValido.test(usuario)) return 'Usa de 3 a 32 letras, números, puntos, guiones o guion bajo.';
  if (typeof clave !== 'string' || clave.length < 12 || clave.length > 128) {
    return 'La contraseña debe tener entre 12 y 128 caracteres.';
  }
  return '';
}

export async function hashClave(clave) {
  const sal = randomBytes(16);
  return sal.toString('hex') + ':' + (await derivar(clave, sal, 64)).toString('hex');
}

export async function validarClave(clave, guardado) {
  const [sal, hash] = guardado?.split(':') ?? ['0'.repeat(32), '0'.repeat(128)];
  const obtenido = await derivar(clave, Buffer.from(sal, 'hex'), 64);
  return timingSafeEqual(obtenido, Buffer.from(hash, 'hex')) && Boolean(guardado);
}

function tokenActual(request) {
  return request.headers.get('cookie')?.match(/(?:^|;\s*)ecoruta=([a-f0-9]{64})(?:;|$)/)?.[1];
}

export function cuentaActual(db, request) {
  const token = tokenActual(request);
  if (!token) return null;
  return db.prepare(`
    SELECT accounts.id, accounts.username, accounts.role FROM auth_sessions
    JOIN accounts ON accounts.id = auth_sessions.account_id
    WHERE token_hash = ? AND expires_at > ?
  `).get(hashToken(token), Math.floor(Date.now() / 1000)) ?? null;
}

export function cerrarSesion(db, request) {
  const token = tokenActual(request);
  if (token) db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(hashToken(token));
  return 'ecoruta=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0';
}

export function abrirSesion(db, request, cuentaId) {
  cerrarSesion(db, request);
  const token = randomBytes(32).toString('hex');
  const ahora = Math.floor(Date.now() / 1000);
  db.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(ahora);
  db.prepare('INSERT INTO auth_sessions VALUES (?, ?, ?)').run(hashToken(token), cuentaId, ahora + duracion);
  return `ecoruta=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${duracion}`;
}
