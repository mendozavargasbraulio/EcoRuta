const byId = (id) => document.getElementById(id);

const categories = {
  RAEE: {
    label: 'Electrónicos',
    title: 'Cómo entregar aparatos electrónicos',
    canBring: [
      'Computadoras, laptops, tabletas, teclados e impresoras',
      'Celulares, cargadores y cables',
      'Electrodomésticos en desuso (algunos centros reciben televisores, refrigeradores y microondas; pregunta antes)',
    ],
    beforeDropoff: [
      'Borra tu información personal y restablece el equipo de fábrica',
      'Retira las pilas o baterías que se puedan quitar y llévalas por separado',
      'Entrega el aparato completo, sin desarmarlo ni romper pantallas',
      'Llama para confirmar qué equipos reciben',
    ],
    doNotBring: [
      'Equipos con la pantalla estrellada',
      'Jeringas, tanques de gas o líquidos inflamables',
    ],
  },
  PILAS: {
    label: 'Pilas y baterías',
    title: 'Cómo entregar pilas y baterías',
    canBring: [
      'Pilas alcalinas y secas (las desechables comunes)',
      'Pilas recargables, de botón y de celular',
      'Baterías pequeñas de aparatos',
    ],
    beforeDropoff: [
      'Guárdalas en un frasco o botella de plástico con tapa mientras juntas suficientes',
      'Separa las pilas comunes de las recargables y de botón',
      'Cubre los polos de las baterías de litio con cinta adhesiva',
    ],
    doNotBring: [
      'No las tires a la basura común ni al drenaje',
      'No las abras, perfores ni quemes',
    ],
  },
  MEDICAMENTOS: {
    label: 'Medicamentos caducos',
    title: 'Cómo entregar medicamentos caducos',
    canBring: [
      'Pastillas, cápsulas, jarabes, cremas, pomadas y ampolletas caducas o sobrantes',
      'Cajas y envases originales con su etiqueta',
    ],
    beforeDropoff: [
      'Conserva el medicamento en su empaque o frasco bien cerrado',
      'Tacha tus datos personales si están en la caja o receta',
      'Deposítalos únicamente en contenedores autorizados (como SINGREM)',
    ],
    doNotBring: [
      'Agujas, jeringas, lancetas ni material punzocortante',
      'Gasas, vendas, guantes o residuos con sangre',
      'Termómetros de mercurio ni pilas',
    ],
  },
  ACEITE: {
    label: 'Aceite de cocina usado',
    title: 'Cómo entregar aceite de cocina usado',
    canBring: [
      'Aceite vegetal de cocina usado (de soya, maíz, girasol, canola u oliva)',
    ],
    beforeDropoff: [
      'Deja enfriar completamente el aceite antes de guardarlo',
      'Cuélalo para retirar restos de comida',
      'Guárdalo en una botella de plástico limpia con tapa bien cerrada',
      'Confirma con el centro si piden volumen mínimo o entrega en punto fijo',
    ],
    doNotBring: [
      'Aceite de motor, lubricantes ni solventes',
      'Grasa mezclada con agua, jabón o restos de alimento',
      'No lo viertas nunca en el fregadero ni en el drenaje',
    ],
  },
};

const normalize = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const localMunicipalities = new Set(['oaxaca de juarez', 'san juan chapultepec']);
const isLocal = (center) => localMunicipalities.has(normalize(center.municipio));
const makeId = () => crypto.randomUUID?.() ??
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (n) =>
    (Number(n) ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> Number(n) / 4).toString(16));
let sessionId = makeId();
try {
  sessionId = sessionStorage.getItem('ecoruta-session') || sessionId;
  sessionStorage.setItem('ecoruta-session', sessionId);
} catch { /* Directory access still works when storage is blocked. */ }

let directory = [];
let loaded = false;
let pageSize = 8;
let summaryRequest = 0;
let account = null;
let accountChecked = false;
let totals = new Map();
let ownConfirmations = new Set();
let activeView = 'directorio';
let guidesOpen = false;

const confirmationKey = (center, category) => center + ':' + category;

async function api(name, data) {
  const response = await fetch('/api/' + name, data ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    keepalive: true,
  } : {});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Servicio no disponible');
  return result;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function resolveViewFromHash() {
  const hash = location.hash.replace('#', '');
  if (hash === 'encuesta') return 'encuesta';
  if (hash === 'resultados') {
    if (!accountChecked || account?.role === 'admin') return 'resultados';
  }
  return 'directorio';
}

function setView(viewName, updateHash = true) {
  const allowed = viewName === 'encuesta'
    ? 'encuesta'
    : (viewName === 'resultados' && account?.role === 'admin' ? 'resultados' : 'directorio');
  activeView = allowed;

  for (const panel of document.querySelectorAll('[data-panel]')) {
    panel.hidden = panel.dataset.panel !== allowed;
  }
  for (const link of document.querySelectorAll('.nav-link[data-view]')) {
    const isCurrent = link.dataset.view === allowed;
    link.classList.toggle('active', isCurrent);
    if (isCurrent) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  if (updateHash) {
    const targetHash = '#' + allowed;
    if (location.hash !== targetHash) history.pushState(null, '', targetHash);
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
  if (allowed === 'resultados' && account?.role === 'admin') refreshResults();
}

for (const trigger of document.querySelectorAll('[data-view]')) {
  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    setView(trigger.dataset.view);
  });
}

window.addEventListener('hashchange', () => setView(resolveViewFromHash(), false));

function confirmationText(total, category) {
  const label = categories[category]?.label.toLowerCase() ?? category.toLowerCase();
  if (total === 0) return `Aún sin confirmaciones para ${label}.`;
  const people = total === 1 ? '1 persona confirmó' : `${total} personas confirmaron`;
  return `${people} que reciben ${label}.`;
}

function confirmationSection(center) {
  const community = element('div', '', 'community');
  community.append(element('strong', 'Confirmaciones de la comunidad'));
  for (const category of center.categorias) {
    const key = confirmationKey(center.id, category);
    const label = categories[category]?.label ?? category;
    const count = element('p', confirmationText(totals.get(key) ?? 0, category));
    community.append(count);
    if (!account) continue;
    const button = element('button', 'Fui y sí reciben este residuo', 'button outline');
    button.type = 'button';
    button.setAttribute('aria-label', 'Fui y sí reciben este residuo: ' + label);
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    function markConfirmed() {
      button.disabled = true;
      button.textContent = 'Ya confirmaste';
      button.setAttribute('aria-label', 'Ya confirmaste: ' + label);
    }
    if (ownConfirmations.has(key)) markConfirmed();
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        const result = await api('confirmar', { center: center.id, category });
        ownConfirmations.add(key);
        totals.set(key, result.total);
        count.textContent = confirmationText(result.total, category);
        markConfirmed();
        feedback.textContent = result.saved ? 'Confirmación guardada.' : 'Ya habías confirmado este residuo.';
        if (account?.role === 'admin') refreshResults();
      } catch (error) {
        feedback.textContent = error.message;
        button.disabled = false;
      }
    });
    community.append(button, feedback);
  }
  if (!account) {
    const link = element('a', 'Inicia sesión para confirmar');
    link.href = '/login';
    community.append(link);
  }
  return community;
}

async function copyText(text, button) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.setAttribute('readonly', '');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.append(temp);
      temp.select();
      document.execCommand('copy');
      temp.remove();
    }
    const previous = button.textContent;
    button.textContent = 'Copiado';
    setTimeout(() => { button.textContent = previous; }, 1800);
  } catch {
    button.textContent = 'Selecciona y copia';
  }
}

function card(center) {
  const result = element('article', '', 'card');
  result.append(element('h3', center.nombre),
    element('p', center.municipio + (isLocal(center) ? '' : ' · Fuera de Oaxaca de Juárez'), 'location'));
  const chips = element('div', '', 'chips');
  for (const key of center.categorias) chips.append(element('span', categories[key]?.label ?? key, 'chip'));
  result.append(chips, element('p', center.direccion || 'Dirección pendiente de confirmar.', 'location'));
  const details = element('details', '', 'details');
  const facts = element('dl');
  for (const [label, value] of [
    ['Recibe', center.residuos_aceptados],
    ['Horario', center.horario || 'Sin confirmar'],
    ['Teléfono', center.telefono],
    ['Notas', center.notas],
    ['Fuente', [center.fuente, center.anio_dato].filter(Boolean).join(' · ')],
    ['Estado', 'Pendiente de verificación en campo'],
  ]) {
    if (!value) continue;
    facts.append(element('dt', label));
    if (label === 'Teléfono') {
      const dd = element('dd');
      const row = element('div', '', 'phone-row');
      row.append(element('span', value, 'phone-text'));
      const copyBtn = element('button', 'Copiar', 'button outline copy-btn');
      copyBtn.type = 'button';
      copyBtn.setAttribute('aria-label', 'Copiar teléfono ' + value);
      copyBtn.addEventListener('click', () => copyText(value, copyBtn));
      row.append(copyBtn);
      dd.append(row);
      facts.append(dd);
    } else {
      facts.append(element('dd', value));
    }
  }
  details.append(element('summary', 'Ver ficha'), facts, confirmationSection(center));
  result.append(details);
  if (center.direccion) {
    const destination = [center.direccion, center.municipio, 'Oaxaca, México'].join(', ');
    const link = element('a', 'Cómo llegar', 'button outline');
    link.href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(destination);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const recordClick = () => api('route', { id: makeId(), center: center.id })
      .then(() => { if (account?.role === 'admin') refreshResults(); }).catch(() => {});
    link.addEventListener('click', recordClick);
    link.addEventListener('auxclick', (event) => { if (event.button === 1) recordClick(); });
    result.append(link);
  }
  return result;
}

function guideBlock(title, items, variant) {
  const block = element('div', '', 'guide-block ' + variant);
  block.append(element('h4', title));
  const list = element('ul');
  for (const item of items) list.append(element('li', item));
  block.append(list);
  return block;
}

function renderGuides(category) {
  const heading = byId('guides-heading');
  const toggle = byId('guides-toggle');
  const hint = byId('guides-hint');
  const content = byId('guide-content');

  if (category && categories[category]) {
    const guide = categories[category];
    heading.textContent = guide.title;
    hint.hidden = true;
    toggle.textContent = guidesOpen ? 'Ocultar guía' : 'Ver guía';
    toggle.setAttribute('aria-expanded', String(guidesOpen));
    content.hidden = !guidesOpen;

    const item = element('div', '', 'guide-item');
    const grid = element('div', '', 'guide-grid');
    grid.append(
      guideBlock('Qué puedes llevar', guide.canBring, 'ok'),
      guideBlock('Antes de entregarlo', guide.beforeDropoff, 'warn'),
      guideBlock('Qué no llevar', guide.doNotBring, 'bad'),
    );
    item.append(grid);
    content.replaceChildren(item);
  } else {
    heading.textContent = 'Guías de preparación';
    hint.hidden = guidesOpen;
    toggle.textContent = guidesOpen ? 'Ocultar guías' : 'Ver todas las guías';
    toggle.setAttribute('aria-expanded', String(guidesOpen));
    content.hidden = !guidesOpen;

    const items = Object.values(categories).map((guide) => {
      const item = element('div', '', 'guide-item');
      item.append(element('h3', guide.title));
      const grid = element('div', '', 'guide-grid');
      grid.append(
        guideBlock('Qué puedes llevar', guide.canBring, 'ok'),
        guideBlock('Antes de entregarlo', guide.beforeDropoff, 'warn'),
        guideBlock('Qué no llevar', guide.doNotBring, 'bad'),
      );
      item.append(grid);
      return item;
    });
    content.replaceChildren(...items);
  }
}

function renderDirectory() {
  if (!loaded) return;
  const query = normalize(byId('search').value).split(/\s+/).filter(Boolean);
  const category = byId('category').value;
  const filtered = directory.filter((center) =>
    (!category || center.categorias.includes(category)) && query.every((word) => center.search.includes(word)));
  byId('centers').replaceChildren(...filtered.slice(0, pageSize).map(card));
  byId('more').hidden = filtered.length <= pageSize;
  byId('directory-status').textContent = filtered.length
    ? `Mostrando ${Math.min(pageSize, filtered.length)} de ${filtered.length} ${filtered.length === 1 ? 'centro' : 'centros'}`
    : 'Sin resultados. Prueba otro nombre, municipio o tipo de residuo.';
  if (category === 'PILAS') {
    byId('directory-status').textContent += ' Aún no hay un punto vigente verificado para pilas en Oaxaca de Juárez.';
  }
  renderGuides(category);
}

function renderEmptyRow(tbody, colspan, message) {
  const tr = element('tr');
  const td = element('td', message, 'muted');
  td.colSpan = colspan;
  tr.append(td);
  tbody.replaceChildren(tr);
}

async function refreshResults() {
  if (account?.role !== 'admin') return;
  const request = ++summaryRequest;
  const status = byId('results-status');
  status.textContent = 'Consultando resultados…';
  try {
    const stats = await api('admin/resumen');
    if (request !== summaryRequest) return;
    const percent = new Intl.NumberFormat('es-MX', { style: 'percent', maximumFractionDigits: 1 });
    for (const id of ['users', 'verifiers', 'confirmations', 'routes', 'surveys']) {
      byId(id).textContent = stats[id] ?? 0;
    }
    for (const id of ['aware', 'before', 'after', 'learned']) {
      byId(id).textContent = stats.surveys ? percent.format(stats[id] / stats.surveys) : '—';
    }
    byId('ease-positive').textContent = stats.ease_rated
      ? percent.format(stats.ease_positive / stats.ease_rated)
      : '—';

    byId('stats').hidden = false;
    byId('survey-caption').textContent = stats.surveys
      ? 'Los porcentajes se calculan sobre las encuestas recibidas y reflejan respuestas declaradas.'
      : 'Aún no hay respuestas para calcular porcentajes.';

    const topRoutesBody = byId('top-routes');
    if (stats.top_routes?.length) {
      topRoutesBody.replaceChildren(...stats.top_routes.map((row) => {
        const tr = element('tr');
        tr.append(element('td', row.name), element('td', String(row.total)));
        return tr;
      }));
    } else {
      renderEmptyRow(topRoutesBody, 2, 'Sin consultas de ruta registradas.');
    }

    const topConfBody = byId('top-confirmations');
    if (stats.top_confirmations?.length) {
      topConfBody.replaceChildren(...stats.top_confirmations.map((row) => {
        const tr = element('tr');
        const categoryLabel = categories[row.category]?.label ?? row.category;
        tr.append(element('td', row.name), element('td', categoryLabel), element('td', String(row.total)));
        return tr;
      }));
    } else {
      renderEmptyRow(topConfBody, 3, 'Sin confirmaciones ciudadanas aún.');
    }

    byId('admin-tables').hidden = false;
    status.textContent = '';
  } catch {
    if (request !== summaryRequest) return;
    byId('stats').hidden = true;
    byId('admin-tables').hidden = true;
    byId('survey-caption').textContent = '';
    status.textContent = 'No se pudieron cargar los resultados. Intenta actualizar.';
  }
}

byId('search').addEventListener('input', () => { pageSize = 8; renderDirectory(); });
byId('category').addEventListener('change', () => {
  pageSize = 8;
  guidesOpen = Boolean(byId('category').value);
  renderDirectory();
});
byId('guides-toggle').addEventListener('click', () => {
  guidesOpen = !guidesOpen;
  renderGuides(byId('category').value);
});
byId('more').addEventListener('click', () => {
  const previous = pageSize;
  pageSize += 8;
  renderDirectory();
  const title = byId('centers').children[previous]?.querySelector('h3');
  if (title) { title.tabIndex = -1; title.focus(); }
});
byId('refresh').addEventListener('click', refreshResults);

async function loadCommunity() {
  const { totals: counts, mine } = await api('comunidad');
  totals = new Map(counts.map((row) => [confirmationKey(row.center_id, row.category), row.total]));
  ownConfirmations = new Set(mine.map((row) => confirmationKey(row.center_id, row.category)));
}

function showAccount() {
  const signedIn = Boolean(account);
  byId('auth-guest').hidden = signedIn;
  byId('auth-user').hidden = !signedIn;
  byId('nav-username').textContent = signedIn ? account.username : '';
  const isAdmin = account?.role === 'admin';
  byId('admin-nav').hidden = !isAdmin;
  if (!isAdmin && activeView === 'resultados') {
    setView('directorio');
  } else if (isAdmin && activeView === 'resultados') {
    refreshResults();
  } else if (!isAdmin) {
    summaryRequest++;
  }
}

async function applyAccount(newAccount) {
  account = newAccount;
  accountChecked = true;
  ownConfirmations = new Set();
  showAccount();
  setView(resolveViewFromHash(), false);
  await loadCommunity().catch(() => {});
  renderDirectory();
}

byId('logout').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await api('salir', {});
    await applyAccount(null);
  } catch {
    /* Keep current UI state if logout fails. */
  } finally {
    button.disabled = false;
  }
});

byId('survey').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button');
  const status = byId('survey-status');
  const answers = new FormData(form);
  button.disabled = true;
  status.textContent = 'Guardando…';
  try {
    const result = await api('survey', {
      id: sessionId,
      before: Number(answers.get('before')),
      aware: Number(answers.get('aware')),
      after: Number(answers.get('after')),
      ease: Number(answers.get('ease')),
    });
    status.textContent = result.saved ? 'Gracias. Guardamos tu respuesta.' : 'Ya respondiste en esta sesión.';
    form.reset();
    await refreshResults();
  } catch {
    status.textContent = 'No se pudo guardar. Puedes volver a intentar.';
  } finally {
    button.disabled = false;
  }
});

try {
  const response = await fetch('/centros.json');
  if (!response.ok) throw new Error('Directorio no disponible');
  directory = (await response.json()).map((center) => ({
    ...center,
    search: normalize([center.nombre, center.direccion, center.municipio].join(' ')),
  })).sort((a, b) => Number(isLocal(b)) - Number(isLocal(a)) || a.nombre.localeCompare(b.nombre, 'es-MX'));
  loaded = true;
  renderDirectory();
} catch {
  byId('directory-status').textContent = 'No se pudo cargar el directorio. Recarga la página para volver a intentar.';
}

try {
  await applyAccount((await api('cuenta')).account);
} catch {
  accountChecked = true;
  showAccount();
  setView(resolveViewFromHash(), false);
}
