import { upload } from '@vercel/blob/client';

const $ = (s) => document.querySelector(s);
const panel = $('#panel');
const view = $('#view');
let token = sessionStorage.getItem('hg-token');
let model;            // documento que se publica
let history = [];
let selected = null;  // elemento del modelo
let dirty = false;
let scroll = 0;

const status = (t) => { $('#status').textContent = t; };
const parse = (html) => new DOMParser().parseFromString(html, 'text/html');
const serialize = (doc) => '<!doctype html>\n' + doc.documentElement.outerHTML;

async function api(url, method = 'GET', body) {
  const r = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body && JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && url !== '/api/login') showLogin();
    throw new Error(data.error || 'Error ' + r.status);
  }
  return data;
}

function showLogin() {
  sessionStorage.removeItem('hg-token');
  $('#app').hidden = true;
  $('#login').hidden = false;
}

async function start() {
  const { html } = await api('/api/content');
  $('#login').hidden = true;
  $('#app').hidden = false;
  // Si la sesión venció con cambios sin publicar, se conservan
  if (!dirty) {
    model = parse(html || await (await fetch('/base.html', { cache: 'no-store' })).text());
    history = [];
    selected = null;
  }
  render();
  help();
}

/* ---------- vista previa ---------- */
function render() {
  scroll = view.contentWindow?.scrollY ?? scroll;
  const copy = parse(serialize(model));
  const originals = model.body.querySelectorAll('*');
  copy.body.querySelectorAll('*').forEach((el, i) => { el.hgSource = i; el.setAttribute('data-hg', i); });
  copy.querySelectorAll('script,noscript').forEach((s) => s.remove());
  copy.querySelectorAll('details').forEach((d) => { d.open = true; });
  const base = copy.createElement('base');
  base.href = location.origin + '/';
  copy.head.prepend(base);
  const css = copy.createElement('style');
  css.textContent = '*{animation:none!important;scroll-behavior:auto!important}.reveal{opacity:1!important;transform:none!important}' +
    '[data-hg]:hover{outline:2px dashed #ff3d9a;cursor:pointer}[data-hg-on]{outline:3px solid #ff3d9a!important}';
  copy.head.append(css);
  if (selected) {
    const i = Array.prototype.indexOf.call(originals, selected);
    copy.body.querySelector(`[data-hg="${i}"]`)?.setAttribute('data-hg-on', '');
  }
  view.onload = () => {
    const doc = view.contentDocument;
    view.contentWindow.scrollTo(0, scroll);
    doc.addEventListener('submit', (e) => e.preventDefault(), true);
    doc.addEventListener('click', (e) => {
      e.preventDefault();
      let el = e.target.closest('[data-hg]');
      // los íconos SVG se seleccionan por su contenedor
      while (el && el.namespaceURI !== 'http://www.w3.org/1999/xhtml') el = el.parentElement;
      if (el) select(model.body.querySelectorAll('*')[el.getAttribute('data-hg')]);
    }, true);
  };
  view.srcdoc = serialize(copy);
}

/* ---------- cambios ---------- */
function change(fn) {
  history.push(serialize(model));
  if (history.length > 40) history.shift();
  fn();
  dirty = true;
  $('#undo').disabled = false;
  status('Hay cambios sin publicar.');
  render();
}

/* ---------- fondo de la sección de descuento ---------- */
function backgroundFields() {
  const remove = button('Quitar imagen de fondo', () => {
    change(() => {
      const s = model.querySelector('.offer');
      s.classList.remove('con-fondo');
      s.style.backgroundImage = '';
    });
  });
  return el('div', {},
    uploader('Imagen de fondo del descuento (horizontal)', 'image/jpeg,image/png,image/webp', (url) => {
      const s = model.querySelector('.offer');
      s.classList.add('con-fondo');
      s.style.backgroundImage = `linear-gradient(115deg,rgba(194,58,140,.72),rgba(242,140,40,.55)),url("${url}")`;
    }),
    el('div', { className: 'row' }, remove),
  );
}

/* ---------- panel ---------- */
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
function field(label, value, onChange, multiline) {
  const input = el(multiline ? 'textarea' : 'input', { value: value ?? '' });
  if (multiline) input.rows = 3;
  input.onchange = () => change(() => onChange(input.value));
  return el('label', {}, label, input);
}
const button = (text, onclick) => el('button', { type: 'button', textContent: text, onclick });

async function shrink(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  if (k === 1 && file.size < 500000) return file;
  const canvas = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
  const blob = await new Promise((r) => canvas.toBlob(r, type, 0.85));
  return new File([blob], file.name.replace(/\.\w+$/, type === 'image/jpeg' ? '.jpg' : '.webp'), { type: blob.type });
}

function uploader(label, accept, done) {
  const input = el('input', { type: 'file', accept });
  input.onchange = async () => {
    let file = input.files[0];
    if (!file) return;
    const target = selected;
    try {
      status('Subiendo archivo…');
      file = await shrink(file);
      const name = file.name.normalize('NFD').replace(/[^\w.-]+/g, '-');
      const blob = await upload('media/' + name, file, { access: 'public', handleUploadUrl: '/api/upload', clientPayload: token });
      const [w, h] = file.type.startsWith('image/')
        ? await createImageBitmap(file).then((i) => [i.width, i.height]) : [];
      // "Deshacer" reemplaza el documento: avisar si el elemento ya no existe
      if (target && !model.contains(target)) return status('El elemento cambió. Selecciónalo y sube el archivo otra vez.');
      change(() => done(blob.url, w, h));
      select(selected);
    } catch (e) {
      status('No se pudo subir: ' + e.message);
    }
  };
  return el('label', {}, label, input);
}

function textNodes(root) {
  const walker = model.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list = [];
  for (let n; (n = walker.nextNode());) {
    if (n.nodeValue.trim() && !n.parentElement.closest('script,style,svg')) list.push(n);
  }
  return list;
}

function select(node) {
  selected = node;
  render();
  panel.replaceChildren();
  if (!node) return help();
  const names = { IMG: 'Foto', VIDEO: 'Video', A: 'Enlace o botón', H1: 'Título', H2: 'Título', H3: 'Subtítulo', P: 'Párrafo', SECTION: 'Sección', FIGURE: 'Foto o video con pie', ARTICLE: 'Tarjeta' };
  panel.append(el('h3', { textContent: names[node.tagName] || 'Bloque' }));

  const actions = el('div', { className: 'row' });
  const up = node.parentElement;
  if (up && up !== model.body) actions.append(button('Seleccionar contenedor', () => select(up)));
  actions.append(
    button('Duplicar', () => { const copy = node.cloneNode(true); copy.removeAttribute('id'); change(() => node.after(copy)); select(copy); }),
    button('Subir', () => { const p = node.previousElementSibling; if (p) change(() => p.before(node)); }),
    button('Bajar', () => { const n = node.nextElementSibling; if (n) change(() => n.after(node)); }),
    button(node.hidden || node.style.display === 'none' ? 'Mostrar' : 'Ocultar', () => {
      const hidden = node.style.display === 'none';
      change(() => { node.style.display = hidden ? '' : 'none'; });
      select(node);
    }),
    button('Eliminar', () => { if (confirm('¿Eliminar este elemento?')) { change(() => node.remove()); select(null); } }),
  );
  panel.append(actions);
  if (node.closest('.offer')) panel.append(backgroundFields());

  // Fotos y videos dentro del bloque
  const media = node.matches('img,video') ? [node] : [...node.querySelectorAll('img,video')].slice(0, 12);
  media.forEach((m, i) => {
    const n = media.length > 1 ? ' ' + (i + 1) : '';
    if (m.tagName === 'IMG') {
      panel.append(
        el('img', { src: new URL(m.getAttribute('src'), location.origin + '/').href, style: 'max-width:100%;max-height:120px' }),
        uploader('Cambiar foto' + n, 'image/jpeg,image/png,image/webp,image/gif', (url, w, h) => {
          m.setAttribute('src', url);
          m.removeAttribute('srcset');
          if (w) { m.setAttribute('width', w); m.setAttribute('height', h); }
        }),
        field('Descripción de la foto' + n, m.getAttribute('alt'), (v) => m.setAttribute('alt', v)),
      );
    } else {
      panel.append(
        uploader('Cambiar video' + n + ' (MP4, ideal menos de 3 MB)', 'video/mp4,video/webm', (url) => m.setAttribute('data-src', url)),
        uploader('Cambiar portada del video' + n, 'image/jpeg,image/png,image/webp', (url) => m.setAttribute('poster', url)),
      );
    }
  });

  const link = node.closest('a');
  if (link) {
    if (link.hasAttribute('data-wa')) {
      panel.append(field('Mensaje de WhatsApp de este botón', link.getAttribute('data-wa'), (v) => link.setAttribute('data-wa', v), true));
    } else {
      panel.append(field('Dirección del enlace (https:, tel:, mailto:, #seccion)', link.getAttribute('href'), (v) => {
        if (/^\s*(javascript|data):/i.test(v)) return alert('Ese tipo de enlace no está permitido.');
        link.setAttribute('href', v);
      }));
    }
  }

  const texts = textNodes(node);
  texts.slice(0, 40).forEach((t, i) => {
    panel.append(field('Texto' + (texts.length > 1 ? ' ' + (i + 1) : ''), t.nodeValue.trim(), (v) => {
      t.nodeValue = t.nodeValue.match(/^\s*/)[0] + v + t.nodeValue.match(/\s*$/)[0];
    }, true));
  });
  if (texts.length > 40) panel.append(el('p', { textContent: 'Haz clic en una parte más pequeña para ver el resto de los textos.' }));
}

function help() {
  panel.replaceChildren(
    el('h3', { textContent: 'Cómo editar' }),
    el('p', { textContent: 'Haz clic sobre cualquier texto, foto, video o botón de la vista previa.' }),
    el('p', { textContent: 'Para agregar una foto a la galería, una sede o una pregunta: selecciona una existente (usa "Seleccionar contenedor" hasta abarcarla completa), pulsa "Duplicar" y cambia su contenido.' }),
    el('p', { textContent: 'Nada se ve en el sitio hasta que pulses "Publicar cambios".' }),
  );
}

function settings() {
  selected = null;
  render();
  const meta = (attr) => model.querySelector(`meta[${attr}]`);
  panel.replaceChildren(el('h3', { textContent: 'Ajustes generales' }));
  panel.append(
    field('Número de WhatsApp (con 57, solo números)', model.body.dataset.whatsapp, (v) => { model.body.dataset.whatsapp = v.replace(/\D/g, ''); }),
    field('Mensaje que envía el formulario (conserva {nombre}, {nivel} y {sede})', model.querySelector('#lead')?.getAttribute('data-msg'), (v) => model.querySelector('#lead')?.setAttribute('data-msg', v), true),
    field('Título de la pestaña y de Google', model.title, (v) => { model.title = v; meta('property="og:title"')?.setAttribute('content', v); }),
    field('Descripción para Google y redes', meta('name="description"')?.content, (v) => {
      meta('name="description"')?.setAttribute('content', v);
      meta('property="og:description"')?.setAttribute('content', v);
    }, true),
    uploader('Imagen al compartir el enlace', 'image/jpeg,image/png', (url) => meta('property="og:image"')?.setAttribute('content', url)),
    uploader('Ícono de la pestaña', 'image/png', (url) => model.querySelector('link[rel="icon"]')?.setAttribute('href', url)),
    field('ID de Google Ads (AW-123456789)', model.querySelector('#hg-gtag')?.dataset.id, setAds),
  );

  if (model.querySelector('.offer')) panel.append(backgroundFields());

  // Colores
  const style = [...model.querySelectorAll('style')].find((s) => /--cyan:/.test(s.textContent));
  const colors = { cyan: 'Celeste', blue: 'Azul', navy: 'Azul oscuro', pink: 'Rosado', yellow: 'Amarillo', orange: 'Naranja', green: 'Verde', wa: 'Botón WhatsApp', ink: 'Texto' };
  for (const [key, label] of Object.entries(colors)) {
    const re = new RegExp(`(--${key}:)(#[0-9a-fA-F]{6})`);
    const current = style?.textContent.match(re)?.[2];
    if (!current) continue;
    const f = field('Color: ' + label, current, (v) => { style.textContent = style.textContent.replace(re, '$1' + v); });
    f.querySelector('input').type = 'color';
    f.querySelector('input').value = current;
    panel.append(f);
  }

  // Buscar y reemplazar (teléfonos, año, porcentaje de descuento, etc.)
  const from = el('input');
  const to = el('input');
  panel.append(
    el('h3', { textContent: 'Reemplazar en toda la página' }),
    el('label', {}, 'Buscar (ej. 2027 o 301 287 8702)', from),
    el('label', {}, 'Cambiar por', to),
    button('Reemplazar todo', () => {
      if (!from.value) return;
      let count = 0;
      const swap = (s) => { const parts = s.split(from.value); count += parts.length - 1; return parts.join(to.value); };
      change(() => {
        textNodes(model.body).forEach((t) => { t.nodeValue = swap(t.nodeValue); });
        model.title = swap(model.title);
        model.querySelectorAll('[alt],[href],[data-wa],[data-msg],[aria-label],[placeholder],meta[content]').forEach((n) => {
          for (const a of ['alt', 'href', 'data-wa', 'data-msg', 'aria-label', 'placeholder', 'content']) {
            if (n.hasAttribute(a) && !n.getAttribute(a).startsWith('data:')) n.setAttribute(a, swap(n.getAttribute(a)));
          }
        });
      });
      status(count + ' cambios hechos. Revisa y publica.');
    }),
  );
}

function setAds(value) {
  const id = value.trim();
  if (id && !/^AW-\d+$/.test(id)) return alert('El ID debe tener la forma AW-123456789');
  model.querySelectorAll('[data-hg-ads]').forEach((n) => n.remove());
  if (!id) return;
  const lib = model.createElement('script');
  lib.async = true;
  lib.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  lib.setAttribute('data-hg-ads', '');
  const init = model.createElement('script');
  init.id = 'hg-gtag';
  init.dataset.id = id;
  init.setAttribute('data-hg-ads', '');
  init.textContent = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');`;
  model.head.append(lib, init);
}

/* ---------- botones ---------- */
$('#login').onsubmit = async (e) => {
  e.preventDefault();
  $('#loginError').textContent = 'Entrando…';
  try {
    token = (await api('/api/login', 'POST', { password: $('#pass').value })).token;
    sessionStorage.setItem('hg-token', token);
    $('#pass').value = '';
    $('#loginError').textContent = '';
    await start();
  } catch (err) { $('#loginError').textContent = err.message; }
};
$('#save').onclick = async () => {
  $('#save').disabled = true;
  status('Publicando…');
  try {
    await api('/api/content', 'POST', { html: serialize(model) });
    dirty = false;
    status('Publicado. Se verá en el sitio en 1 o 2 minutos.');
  } catch (e) { status('No se publicó: ' + e.message); }
  $('#save').disabled = false;
};
$('#undo').onclick = () => {
  model = parse(history.pop());
  dirty = true;
  $('#undo').disabled = !history.length;
  select(null);
};
$('#reset').onclick = async () => {
  if (!confirm('Se quitarán todos los cambios publicados y volverá la página original. ¿Continuar?')) return;
  try {
    await api('/api/content', 'DELETE');
    dirty = false;
    await start();
    status('Página original restaurada.');
  } catch (e) { status(e.message); }
};
$('#settings').onclick = settings;
$('#phone').onclick = () => view.classList.toggle('phone');
$('#logout').onclick = () => {
  if (dirty && !confirm('Hay cambios sin publicar. ¿Salir?')) return;
  dirty = false;
  showLogin();
};
window.addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

if (token) start().catch(showLogin);
