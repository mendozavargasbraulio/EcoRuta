const STORAGE_KEY = 'ecoruta-theme';
const root = document.documentElement;

function preferredTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch { /* Ignore storage access errors. */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function syncThemeButtons(theme) {
  const isDark = theme === 'dark';
  for (const button of document.querySelectorAll('.theme-toggle')) {
    button.setAttribute('aria-pressed', String(isDark));
    button.setAttribute('aria-label', isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro');
    button.title = isDark ? 'Tema claro' : 'Tema oscuro';
    const sun = button.querySelector('.icon-sun');
    const moon = button.querySelector('.icon-moon');
    if (sun) sun.hidden = !isDark;
    if (moon) moon.hidden = isDark;
  }
}

function applyTheme(theme, persist = false) {
  root.dataset.theme = theme;
  if (persist) {
    try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* Ignore storage errors. */ }
  }
  syncThemeButtons(theme);
}

applyTheme(preferredTheme());

function bindThemeToggles() {
  syncThemeButtons(root.dataset.theme || 'light');
  for (const button of document.querySelectorAll('.theme-toggle')) {
    button.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindThemeToggles, { once: true });
} else {
  bindThemeToggles();
}
