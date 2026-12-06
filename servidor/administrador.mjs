import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { abrirBase } from './datos.mjs';
import { hashClave, normalizarUsuario, validarCredenciales } from './cuentas.mjs';

async function crearAdministrador() {
  if (!process.stdin.isTTY) throw new Error('Ejecuta este comando desde una terminal interactiva.');
  let ocultar = false;
  const salida = new Writable({
    write(fragmento, codificacion, listo) {
      if (!ocultar) process.stdout.write(fragmento, codificacion);
      listo();
    },
  });
  const terminal = createInterface({ input: process.stdin, output: salida, terminal: true });
  async function leerClave(pregunta) {
    process.stdout.write(pregunta);
    ocultar = true;
    try { return await terminal.question(''); }
    finally { ocultar = false; process.stdout.write('\n'); }
  }
  let usuario;
  let clave;
  try {
    usuario = normalizarUsuario(await terminal.question('Usuario administrador: '));
    clave = await leerClave('Contraseña (12 caracteres como mínimo): ');
    const error = validarCredenciales(usuario, clave);
    if (error) throw new Error(error);
    if (clave !== await leerClave('Confirma la contraseña: ')) throw new Error('Las contraseñas no coinciden.');
  } finally {
    terminal.close();
  }
  const db = abrirBase();
  try {
    const hash = await hashClave(clave);
    const resultado = db.prepare("INSERT OR IGNORE INTO accounts (username, password_hash, role) VALUES (?, ?, 'admin')")
      .run(usuario, hash);
    if (!resultado.changes) throw new Error('Ese nombre de usuario ya está en uso.');
    console.log('Cuenta de administrador creada.');
  } finally {
    db.close();
  }
}

try { await crearAdministrador(); }
catch (error) { console.error(error.message); process.exitCode = 1; }
