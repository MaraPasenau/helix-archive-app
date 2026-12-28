import { createScene } from './scene.js';

const $ = (id) => document.getElementById(id);
const pad = (i) => String(i + 1).padStart(2, '0');

async function start() {
  const status = $('status');
  let items;
  try {
    const res = await fetch('data/items.json');
    if (!res.ok) throw new Error(res.statusText);
    items = await res.json();
  } catch (err) {
    status.textContent = 'Could not load data/items.json. Serve the folder over HTTP and reload.';
    return;
  }
  if (!items.length) { status.textContent = 'data/items.json is empty. Add at least one entry.'; return; }

  // Card artwork is drawn to canvas, so wait for the web fonts before drawing (capped at 3 s).
  try {
    await Promise.race([
      Promise.all([document.fonts.load('400 40px "Michroma"'), document.fonts.load('600 18px "Libre Franklin"')]),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  } catch { /* draw with fallbacks */ }

  const panel = $('panel');
  const canvas = $('scene');
  let openIndex = -1;

  const scene = createScene(canvas, items, {
    onSelect: (i) => openPanel(i),
    onProgress: (i) => {
      $('counter-current').textContent = pad(i);
      if (openIndex >= 0 && openIndex !== i) openPanel(i);
    },
  });

  $('counter-total').textContent = pad(items.length - 1);
  status.classList.add('hidden');

  function renderPanel(i) {
    const item = items[i];
    $('panel-index').textContent = pad(i);
    $('panel-sector').textContent = item.sector || 'Entry';
    $('panel-title').textContent = item.title;
    $('panel-subtitle').textContent = item.subtitle || '';
    $('panel-body').textContent = item.description || '';

    const tags = $('panel-tags');
    tags.replaceChildren(...(item.tags || []).map((t) => { const li = document.createElement('li'); li.textContent = t; return li; }));

    const links = $('panel-links');
    const related = (item.links || []).map((id) => items.findIndex((x) => x.id === id)).filter((j) => j >= 0);
    links.replaceChildren(...related.map((j) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = items[j].title;
      b.addEventListener('click', () => { scene.goTo(j); openPanel(j); });
      return b;
    }));
    links.parentElement.hidden = related.length === 0;

    const cta = $('panel-cta');
    if (item.url) { cta.href = item.url; cta.hidden = false; } else { cta.hidden = true; }
  }

  function openPanel(i) {
    openIndex = i;
    renderPanel(i);
    panel.classList.add('open');
    panel.setAttribute('aria-hidden', 'false');
    scene.setFocus(true);
    const id = items[i].id;
    if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
  }

  function closePanel() {
    openIndex = -1;
    panel.classList.remove('open');
    panel.setAttribute('aria-hidden', 'true');
    scene.setFocus(false);
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }

  $('panel-close').addEventListener('click', closePanel);
  $('prev').addEventListener('click', () => scene.step(-1));
  $('next').addEventListener('click', () => scene.step(1));

  window.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea')) return;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': e.preventDefault(); scene.step(1); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': e.preventDefault(); scene.step(-1); break;
      case 'Home': scene.goTo(0); break;
      case 'End': scene.goTo(items.length - 1); break;
      case 'Enter': case ' ': if (openIndex < 0) { e.preventDefault(); openPanel(scene.index); } break;
      case 'Escape': if (openIndex >= 0) closePanel(); break;
    }
  });

  // Deep link: #entry-id opens that card on load and when the hash changes.
  function applyHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    const i = items.findIndex((x) => x.id === id);
    if (i >= 0) { scene.goTo(i); openPanel(i); }
  }
  window.addEventListener('hashchange', applyHash);
  applyHash();
}

start();
