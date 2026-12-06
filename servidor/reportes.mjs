export function resumen(db, centros) {
  const base = db.prepare(`
    SELECT (SELECT count(*) FROM accounts WHERE role = 'user') AS users,
           (SELECT count(DISTINCT account_id) FROM confirmations) AS verifiers,
           (SELECT count(*) FROM route_clicks) AS routes,
           (SELECT count(*) FROM confirmations) AS confirmations,
           count(*) AS surveys,
           coalesce(sum(aware), 0) AS aware,
           coalesce(sum(before_known), 0) AS before,
           coalesce(sum(after_known), 0) AS after,
           coalesce(sum(CASE WHEN before_known = 0 AND after_known = 1 THEN 1 ELSE 0 END), 0) AS learned,
           coalesce(sum(CASE WHEN ease_rating IS NOT NULL THEN 1 ELSE 0 END), 0) AS ease_rated,
           coalesce(sum(CASE WHEN ease_rating >= 4 THEN 1 ELSE 0 END), 0) AS ease_positive
    FROM surveys
  `).get();

  const top_routes = db.prepare(`
    SELECT center_id, count(*) AS total
    FROM route_clicks
    GROUP BY center_id
    ORDER BY total DESC, center_id ASC
    LIMIT 10
  `).all().map((row) => ({
    center_id: row.center_id,
    name: centros?.get(row.center_id)?.nombre ?? row.center_id ?? 'Sin centro registrado',
    total: row.total,
  }));

  const top_confirmations = db.prepare(`
    SELECT center_id, category, count(*) AS total
    FROM confirmations
    GROUP BY center_id, category
    ORDER BY total DESC, center_id ASC
    LIMIT 10
  `).all().map((row) => ({
    center_id: row.center_id,
    name: centros?.get(row.center_id)?.nombre ?? row.center_id,
    category: row.category,
    total: row.total,
  }));

  return { ...base, top_routes, top_confirmations };
}

function celda(valor) {
  let texto = String(valor ?? '');
  if (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(texto)) texto = "'" + texto;
  return '"' + texto.replaceAll('"', '""') + '"';
}

export function reporteCsv(db, centros) {
  const stats = resumen(db, centros);
  const filas = [
    ['Sección', 'Indicador', 'Centro', 'Residuo', 'Cantidad', 'Total de respuestas', 'Porcentaje'],
    ['Comunidad', 'Usuarios registrados', '', '', stats.users],
    ['Comunidad', 'Usuarios que han verificado centros', '', '', stats.verifiers],
    ['Comunidad', 'Confirmaciones ciudadanas', '', '', stats.confirmations],
    ['Uso', 'Clics en Cómo llegar', '', '', stats.routes],
    ['Encuesta', 'Encuestas respondidas', '', '', stats.surveys],
  ];
  function indicador(nombre, cantidad, total = stats.surveys) {
    filas.push(['Encuesta', nombre, '', '', cantidad, total,
      total ? (100 * cantidad / total).toFixed(1) + '%' : '']);
  }
  for (const [pregunta, respuestasSi] of [
    ['Conocía el manejo diferenciado', stats.aware],
    ['Sabía dónde entregar antes', stats.before],
    ['Sabe dónde entregar después', stats.after],
  ]) {
    indicador(pregunta + ' - Sí', respuestasSi);
    indicador(pregunta + ' - No', stats.surveys - respuestasSi);
  }
  indicador('Pasó de no saber a saber dónde entregar', stats.learned);
  indicador('Satisfacción positiva (calificación 4 o 5)', stats.ease_positive, stats.ease_rated);
  for (const fila of db.prepare('SELECT center_id, count(*) AS total FROM route_clicks GROUP BY center_id ORDER BY total DESC, center_id ASC').all()) {
    filas.push(['Uso por centro', 'Clics en Cómo llegar', centros.get(fila.center_id)?.nombre ?? fila.center_id ?? 'Sin centro registrado', '', fila.total]);
  }
  for (const fila of db.prepare('SELECT center_id, category, count(*) AS total FROM confirmations GROUP BY center_id, category ORDER BY total DESC, center_id ASC, category ASC').all()) {
    filas.push(['Comunidad por centro', 'Confirmaciones ciudadanas', centros.get(fila.center_id)?.nombre ?? fila.center_id, fila.category, fila.total]);
  }
  return '\uFEFF' + filas.map((fila) => Array.from({ length: 7 }, (_, i) => celda(fila[i])).join(',')).join('\r\n') + '\r\n';
}
