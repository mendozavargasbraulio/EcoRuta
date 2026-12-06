import { createServer } from 'node:http';
import { abrirBase } from './datos.mjs';
import { crearAplicacion } from './aplicacion.mjs';

const db = abrirBase();
const responder = crearAplicacion(db);
const host = '127.0.0.1';
const puerto = Number(process.env.PORT || 8787);
const origenesLocales = new Set([`127.0.0.1:${puerto}`, `localhost:${puerto}`]);

createServer(async (req, res) => {
  if (!origenesLocales.has(req.headers.host) || !req.url?.startsWith('/') || req.url.startsWith('//')) {
    res.writeHead(400).end('Solicitud local inválida');
    return;
  }
  try {
    const partes = [];
    let total = 0;
    for await (const parte of req) {
      total += parte.length;
      if (total > 4096) {
        res.writeHead(413).end('Solicitud demasiado extensa');
        return;
      }
      partes.push(parte);
    }
    const url = new URL('http://' + req.headers.host + req.url);
    const respuesta = await responder(new Request(url, {
      method: req.method,
      headers: req.headers,
      body: total ? Buffer.concat(partes) : undefined,
    }));
    res.writeHead(respuesta.status, Object.fromEntries(respuesta.headers));
    res.end(Buffer.from(await respuesta.arrayBuffer()));
  } catch (error) {
    console.error(error.message);
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
      .end(JSON.stringify({ error: 'No se pudo procesar la solicitud.' }));
  }
}).listen(puerto, host, () => console.log(`EcoRuta disponible en http://${host}:${puerto}`));
