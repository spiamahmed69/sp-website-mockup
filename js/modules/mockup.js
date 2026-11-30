/* SP Website Mockup — pure mockup logic (no DOM). Node-testable.
   A component: {id, type, x, y, w, h, text, sub, bg, color, fontSize, align, z}
   Canvas coordinates are in the device width's pixels (1280 / 768 / 375). */
'use strict';

var DEVICE_WIDTHS = { desktop: 1280, tablet: 768, mobile: 375 };
var GRID = 8;
var MAX_HISTORY = 50;

var COMPONENT_TYPES = ['header', 'hero', 'text', 'image', 'button', 'card', 'form', 'footer', 'note', 'divider'];
var TYPE_LABELS = {
  header: 'Header / Nav', hero: 'Hero section', text: 'Text block',
  image: 'Image placeholder', button: 'Button', card: 'Card',
  form: 'Form', footer: 'Footer', note: 'Annotation note', divider: 'Divider'
};

var DEFAULTS = {
  header:  { w: 1280, h: 64,  text: 'My Website', sub: 'Home  Features  Pricing  Contact', bg: '#ffffff', color: '#1e2a44', fontSize: 16 },
  hero:    { w: 1280, h: 300, text: 'Welcome to my website', sub: 'A short line that explains what this page is about.', bg: '#dbe7f7', color: '#1e2a44', fontSize: 20 },
  text:    { w: 560,  h: 96,  text: 'Write your paragraph here. Keep it short so visitors actually read it.', sub: '', bg: '#ffffff', color: '#1e2a44', fontSize: 16 },
  image:   { w: 420,  h: 260, text: 'Image', sub: '', bg: '#dbe7f7', color: '#2b5ea7', fontSize: 15 },
  button:  { w: 200,  h: 52,  text: 'Get started', sub: '', bg: '#e4572e', color: '#ffffff', fontSize: 16 },
  card:    { w: 320,  h: 260, text: 'Card title', sub: 'One or two lines describing the card.', bg: '#ffffff', color: '#1e2a44', fontSize: 15 },
  form:    { w: 420,  h: 200, text: 'Your name', sub: 'Your email', bg: '#ffffff', color: '#1e2a44', fontSize: 15 },
  footer:  { w: 1280, h: 80,  text: '© My Website — All rights reserved', sub: '', bg: '#1e2a44', color: '#ffffff', fontSize: 14 },
  note:    { w: 240,  h: 140, text: 'Add a note for the designer here.', sub: '', bg: '#fff3a3', color: '#1e2a44', fontSize: 14 },
  divider: { w: 1280, h: 24,  text: '', sub: '', bg: '#ffffff', color: '#1e2a44', fontSize: 14 }
};

var uidCounter = 0;
function newId() {
  uidCounter += 1;
  return 'c' + Date.now().toString(36) + uidCounter.toString(36);
}
function resetIdCounter() { uidCounter = 0; }

function clamp(n, min, max) {
  n = Number(n);
  if (!isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function snap(v, enabled) {
  if (!enabled) return Math.round(v);
  return Math.round(v / GRID) * GRID;
}

function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

function createComponent(type, device, x, y, overrides) {
  if (COMPONENT_TYPES.indexOf(type) === -1) return null;
  var d = DEFAULTS[type];
  var width = DEVICE_WIDTHS[device] || DEVICE_WIDTHS.desktop;
  var c = {
    id: newId(), type: type,
    x: clamp(x == null ? 0 : x, 0, width - 40),
    y: Math.max(0, y == null ? 0 : y),
    w: d.w, h: d.h, text: d.text, sub: d.sub,
    bg: d.bg, color: d.color, fontSize: d.fontSize, align: 'left', z: 1
  };
  if (type === 'header' || type === 'hero' || type === 'footer' || type === 'divider') {
    c.w = width; // full-width bands always span the device width
    c.x = 0;
  }
  if (overrides) {
    Object.keys(overrides).forEach(function (k) {
      if (k in c) c[k] = overrides[k];
    });
  }
  return c;
}

function addComponentResult(components, type, device, x, y) {
  var c = createComponent(type, device, x, y);
  if (!c) return { components: components, added: null };
  var maxZ = components.reduce(function (m, el) { return Math.max(m, el.z || 1); }, 0);
  c.z = maxZ + 1;
  return { components: components.concat([c]), added: c };
}

function findComponent(components, id) {
  for (var i = 0; i < components.length; i++) {
    if (components[i].id === id) return components[i];
  }
  return null;
}

function moveComponent(components, id, dx, dy, device, snapOn) {
  var width = DEVICE_WIDTHS[device] || DEVICE_WIDTHS.desktop;
  return components.map(function (el) {
    if (el.id !== id) return el;
    var next = clone(el);
    next.x = clamp(snap(next.x + dx, snapOn), 0, Math.max(0, width - 40));
    next.y = Math.max(0, snap(next.y + dy, snapOn));
    if (next.type === 'header' || next.type === 'hero' || next.type === 'footer' || next.type === 'divider') next.x = 0;
    return next;
  });
}

function resizeComponent(components, id, dw, dh, device, snapOn) {
  var width = DEVICE_WIDTHS[device] || DEVICE_WIDTHS.desktop;
  return components.map(function (el) {
    if (el.id !== id) return el;
    var next = clone(el);
    next.w = clamp(snap(next.w + dw, snapOn), 60, width - next.x);
    next.h = clamp(snap(next.h + dh, snapOn), 24, 2000);
    if (next.type === 'header' || next.type === 'hero' || next.type === 'footer' || next.type === 'divider') next.w = width;
    return next;
  });
}

function updateComponent(components, id, patch) {
  var allowed = ['text', 'sub', 'bg', 'color', 'fontSize', 'align', 'x', 'y', 'w', 'h', 'z'];
  return components.map(function (el) {
    if (el.id !== id) return el;
    var next = clone(el);
    Object.keys(patch).forEach(function (k) {
      if (allowed.indexOf(k) === -1) return;
      if (k === 'fontSize' || k === 'x' || k === 'y' || k === 'w' || k === 'h' || k === 'z') {
        var n = Number(patch[k]);
        if (isFinite(n)) next[k] = n;
      } else {
        next[k] = String(patch[k]);
      }
    });
    if (next.type === 'header' || next.type === 'hero' || next.type === 'footer' || next.type === 'divider') {
      next.x = 0;
    }
    return next;
  });
}

function removeComponent(components, id) {
  return components.filter(function (el) { return el.id !== id; });
}

function duplicateComponent(components, id) {
  var src = findComponent(components, id);
  if (!src) return { components: components, added: null };
  var copy = clone(src);
  copy.id = newId();
  copy.x = src.x + 24;
  copy.y = src.y + 24;
  var maxZ = components.reduce(function (m, el) { return Math.max(m, el.z || 1); }, 0);
  copy.z = maxZ + 1;
  return { components: components.concat([copy]), added: copy };
}

function reorderComponent(components, id, direction) {
  // direction: 'up' (bring forward) or 'down' (send backward)
  var el = findComponent(components, id);
  if (!el) return components;
  var zs = components.map(function (c) { return c.z || 1; });
  var maxZ = Math.max.apply(null, zs.concat([1]));
  var minZ = Math.min.apply(null, zs.concat([1]));
  return components.map(function (c) {
    if (c.id !== id) return c;
    var next = clone(c);
    if (direction === 'up') next.z = Math.min(maxZ + 1, (c.z || 1) + 1);
    else next.z = Math.max(1, (c.z || 1) - 1);
    if (direction === 'up' && (c.z || 1) >= maxZ) next.z = maxZ + 1;
    if (direction === 'down' && (c.z || 1) <= minZ) next.z = 1;
    return next;
  });
}

/* ---- Undo / redo: a stack of snapshots (arrays of components) ---- */
function createHistory() { return { past: [], future: [] }; }

function historyPush(hist, components) {
  var past = hist.past.concat([clone(components)]);
  if (past.length > MAX_HISTORY) past = past.slice(past.length - MAX_HISTORY);
  return { past: past, future: [] };
}

function historyUndo(hist, current) {
  if (hist.past.length === 0) return { history: hist, components: null };
  var past = hist.past.slice();
  var prev = past.pop();
  return {
    history: { past: past, future: [clone(current)].concat(hist.future) },
    components: prev
  };
}

function historyRedo(hist, current) {
  if (hist.future.length === 0) return { history: hist, components: null };
  var future = hist.future.slice();
  var next = future.shift();
  return {
    history: { past: hist.past.concat([clone(current)]), future: future },
    components: next
  };
}

/* ---- Serialization / validation ---- */
function serializeMockup(name, device, components) {
  return { app: 'sp-website-mockup', version: 1, name: name || 'Untitled mockup', device: device, components: clone(components) };
}

function validateMockup(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'Not a mockup object.' };
  if (!Array.isArray(data.components)) return { ok: false, error: 'Missing "components" list.' };
  var width = DEVICE_WIDTHS[data.device] || DEVICE_WIDTHS.desktop;
  var cleaned = [];
  for (var i = 0; i < data.components.length; i++) {
    var c = data.components[i];
    if (!c || typeof c !== 'object') return { ok: false, error: 'Component ' + (i + 1) + ' is not an object.' };
    if (COMPONENT_TYPES.indexOf(c.type) === -1) return { ok: false, error: 'Component ' + (i + 1) + ' has unknown type "' + c.type + '".' };
    var d = DEFAULTS[c.type];
    cleaned.push({
      id: (typeof c.id === 'string' && c.id) ? c.id : newId(),
      type: c.type,
      x: clamp(c.x, 0, width - 40),
      y: Math.max(0, Number(c.y) || 0),
      w: clamp(c.w, 60, width),
      h: clamp(c.h, 24, 2000),
      text: typeof c.text === 'string' ? c.text : d.text,
      sub: typeof c.sub === 'string' ? c.sub : d.sub,
      bg: typeof c.bg === 'string' ? c.bg : d.bg,
      color: typeof c.color === 'string' ? c.color : d.color,
      fontSize: clamp(c.fontSize, 9, 72) || d.fontSize,
      align: ['left', 'center', 'right'].indexOf(c.align) !== -1 ? c.align : 'left',
      z: clamp(c.z, 1, 999) || 1
    });
  }
  return {
    ok: true,
    mockup: {
      name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'Imported mockup',
      device: DEVICE_WIDTHS[data.device] ? data.device : 'desktop',
      components: cleaned
    }
  };
}

function canvasHeight(components) {
  var h = 0;
  components.forEach(function (c) { h = Math.max(h, c.y + c.h); });
  return Math.max(320, h + 40);
}

/* ---- Templates ---- */
function buildTemplate(kind, device) {
  var width = DEVICE_WIDTHS[device] || DEVICE_WIDTHS.desktop;
  var comps = [];
  function put(type, x, y, patch) {
    var c = createComponent(type, device, x, y, patch);
    comps.push(c);
    return c;
  }
  var isNarrow = device !== 'desktop';
  var x0 = isNarrow ? 16 : 40;
  var colW = isNarrow ? width - 32 : 300;   // card width
  var textW = isNarrow ? width - 32 : 560;
  var gap = isNarrow ? 16 : 24;
  var y = 0;
  put('header', 0, y, { text: kind === 'blog' ? 'My Blog' : kind === 'shop' ? 'My Shop' : kind === 'portfolio' ? 'My Portfolio' : 'My Website',
    sub: kind === 'shop' ? 'Home  Shop  About  Cart' : kind === 'portfolio' ? 'Work  About  Contact' : 'Home  Features  Pricing  Contact' });
  y += 64;

  if (kind === 'landing') {
    put('hero', 0, y, { text: 'Your product, explained in one line', sub: 'A short supporting sentence that tells visitors why they should care.' });
    y += 300 + 32;
    if (isNarrow) {
      put('card', x0, y); y += 260 + gap;
      put('card', x0, y, { text: 'Second benefit', sub: 'What makes this different from the rest.' }); y += 260 + gap;
      put('card', x0, y, { text: 'Third benefit', sub: 'One more reason to try it today.' }); y += 260 + 32;
    } else {
      put('card', x0, y);
      put('card', x0 + colW + gap, y, { text: 'Second benefit', sub: 'What makes this different from the rest.' });
      put('card', x0 + (colW + gap) * 2, y, { text: 'Third benefit', sub: 'One more reason to try it today.' });
      y += 260 + 32;
    }
    put('text', x0, y, { text: 'How it works', fontSize: 20, w: textW, h: 40 }); y += 40 + 16;
    put('button', x0, y, { text: 'Start free trial' }); y += 52 + 32;
    put('footer', 0, y);
  } else if (kind === 'blog') {
    put('hero', 0, y, { text: 'Notes on building things', sub: 'Short essays, tutorials and what I learned this week.', bg: '#f3eddd' });
    y += 300 + 32;
    put('text', x0, y, { text: 'Latest post title goes here', fontSize: 22, w: textW, h: 44 }); y += 44 + 12;
    put('text', x0, y, { text: 'The first two sentences of the post. Enough to make a reader want to keep going, and nothing more.', fontSize: 16, w: textW, h: 80 }); y += 80 + 16;
    put('image', x0, y, { w: isNarrow ? width - 32 : 640, h: 260 }); y += 260 + 16;
    put('text', x0, y, { text: 'Another post title', fontSize: 22, w: textW, h: 44 }); y += 44 + 16;
    put('footer', 0, y);
  } else if (kind === 'shop') {
    put('hero', 0, y, { text: 'New collection is here', sub: 'Free delivery on orders over ৳1,000.', bg: '#fdf3dc' });
    y += 300 + 32;
    if (isNarrow) {
      put('card', x0, y, { text: 'Product one', sub: '৳450' }); y += 260 + gap;
      put('card', x0, y, { text: 'Product two', sub: '৳650' }); y += 260 + gap;
      put('card', x0, y, { text: 'Product three', sub: '৳850' }); y += 260 + 32;
    } else {
      put('card', x0, y, { text: 'Product one', sub: '৳450' });
      put('card', x0 + colW + gap, y, { text: 'Product two', sub: '৳650' });
      put('card', x0 + (colW + gap) * 2, y, { text: 'Product three', sub: '৳850' });
      y += 260 + 32;
    }
    put('button', x0, y, { text: 'View all products' }); y += 52 + 32;
    put('footer', 0, y);
  } else if (kind === 'portfolio') {
    put('hero', 0, y, { text: 'Hi, I design and build websites', sub: 'A selection of recent projects, and how to reach me.', bg: '#e2f0e8' });
    y += 300 + 32;
    if (isNarrow) {
      put('image', x0, y, { w: width - 32, h: 300 }); y += 300 + 16;
      put('text', x0, y, { text: 'About me', fontSize: 22, w: textW, h: 44 }); y += 44 + 12;
      put('text', x0, y, { text: 'Two or three honest sentences about the work I do and the tools I use.', w: textW, h: 96 }); y += 96 + 16;
      put('button', x0, y, { text: 'Contact me' }); y += 52 + 32;
    } else {
      put('image', x0, y, { w: 560, h: 300 });
      put('text', x0 + 584, y, { text: 'About me', fontSize: 22, w: 340, h: 44 });
      put('text', x0 + 584, y + 56, { text: 'Two or three honest sentences about the work I do and the tools I use.', w: 340, h: 96 });
      put('button', x0 + 584, y + 168, { text: 'Contact me' });
      y += 300 + 32;
    }
    put('footer', 0, y);
  } else {
    return null;
  }
  // re-number z in order
  comps.forEach(function (c, i) { c.z = i + 1; });
  return comps;
}

var TEMPLATES = [
  { id: 'landing', name: 'Landing page', desc: 'Header, hero, three benefit cards, how-it-works text and a call-to-action button.' },
  { id: 'blog', name: 'Blog', desc: 'Header, intro hero, post title, intro paragraph, featured image and a second post.' },
  { id: 'shop', name: 'Shop homepage', desc: 'Header, sale hero, three product cards, a view-all button and footer.' },
  { id: 'portfolio', name: 'Portfolio', desc: 'Header, intro hero, featured work image, about text and a contact button.' }
];

var MOCKUP_API = {
  DEVICE_WIDTHS: DEVICE_WIDTHS, GRID: GRID, MAX_HISTORY: MAX_HISTORY,
  COMPONENT_TYPES: COMPONENT_TYPES, TYPE_LABELS: TYPE_LABELS, DEFAULTS: DEFAULTS,
  TEMPLATES: TEMPLATES,
  newId: newId, resetIdCounter: resetIdCounter, clamp: clamp, snap: snap, clone: clone,
  createComponent: createComponent, addComponentResult: addComponentResult,
  findComponent: findComponent, moveComponent: moveComponent, resizeComponent: resizeComponent,
  updateComponent: updateComponent, removeComponent: removeComponent,
  duplicateComponent: duplicateComponent, reorderComponent: reorderComponent,
  createHistory: createHistory, historyPush: historyPush, historyUndo: historyUndo, historyRedo: historyRedo,
  serializeMockup: serializeMockup, validateMockup: validateMockup,
  canvasHeight: canvasHeight, buildTemplate: buildTemplate
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = MOCKUP_API;
}
if (typeof window !== 'undefined') {
  window.MOCKUP = MOCKUP_API;
}
