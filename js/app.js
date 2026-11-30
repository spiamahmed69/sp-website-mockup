/* SP Website Mockup — DOM wiring for the wireframe builder.
   Pure logic lives in js/modules/mockup.js (loaded before this file). */
(function () {
  'use strict';

  var LS_CURRENT = 'sp-mockup-current-v1';
  var LS_SAVED = 'sp-mockup-saved-v1';

  var $ = function (id) { return document.getElementById(id); };

  var state = {
    name: 'Untitled mockup',
    device: 'desktop',
    components: [],
    selectedId: null,
    history: { past: [], future: [] },
    snap: true,
    scale: 1
  };

  var els = {
    canvas: $('canvas'), frame: $('canvasFrame'), stage: $('canvasStage'),
    nameInput: $('mockupName'), status: $('status'),
    inspector: $('inspector'), inspectorEmpty: $('inspectorEmpty'), inspectorForm: $('inspectorForm'),
    savedList: $('savedList'), savedEmpty: $('savedEmpty'),
    undoBtn: $('undoBtn'), redoBtn: $('redoBtn')
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function deviceWidth() { return MOCKUP.DEVICE_WIDTHS[state.device]; }

  function commit() {
    state.history = MOCKUP.historyPush(state.history, state.components);
    updateUndoRedo();
    autosave();
  }

  // Push a pre-change snapshot (captured before the change) onto the undo stack.
  function pushSnapshot(snapshot) {
    var past = state.history.past.concat([MOCKUP.clone(snapshot)]);
    if (past.length > MOCKUP.MAX_HISTORY) past = past.slice(past.length - MOCKUP.MAX_HISTORY);
    state.history = { past: past, future: [] };
    updateUndoRedo();
    autosave();
  }

  function updateUndoRedo() {
    els.undoBtn.disabled = state.history.past.length === 0;
    els.redoBtn.disabled = state.history.future.length === 0;
  }

  function setStatus(msg, isError) {
    els.status.textContent = msg || '';
    els.status.classList.toggle('error', !!isError);
  }

  function autosave() {
    try {
      localStorage.setItem(LS_CURRENT, JSON.stringify(MOCKUP.serializeMockup(state.name, state.device, state.components)));
    } catch (e) { /* storage full or blocked — the page still works */ }
  }

  /* ---------- rendering ---------- */
  function componentInner(c) {
    var t = esc(c.text), s = esc(c.sub);
    if (c.type === 'header') {
      return '<span class="logo">' + t + '</span><span class="links">' + esc(c.sub || 'Home  Features  Pricing  Contact') + '</span>';
    }
    if (c.type === 'hero') {
      return '<h4>' + t + '</h4><p>' + s + '</p><span class="pill">Call to action</span>';
    }
    if (c.type === 'text') return t;
    if (c.type === 'image') {
      return '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/></svg><span>' + t + '</span>';
    }
    if (c.type === 'button') return '<span>' + t + '</span>';
    if (c.type === 'card') {
      return '<span class="card-img">Image</span><span class="card-body"><b>' + t + '</b><span>' + s + '</span></span>';
    }
    if (c.type === 'form') {
      return '<label>' + t + '</label><span class="fake-input">' + esc(c.text || 'Your name') + '</span><label>' + s + '</label><span class="fake-input">you@example.com</span><span class="fake-btn">Submit</span>';
    }
    if (c.type === 'footer') return t;
    if (c.type === 'note') return '<b>Note</b>' + t;
    if (c.type === 'divider') return '<hr>';
    return t;
  }

  function render() {
    var width = deviceWidth();
    els.frame.style.width = width + 'px';
    var h = MOCKUP.canvasHeight(state.components);
    els.canvas.style.width = width + 'px';
    els.canvas.style.height = h + 'px';
    els.canvas.classList.toggle('empty-hint', state.components.length === 0);

    // scale the frame to fit the stage
    var stageW = els.stage.clientWidth - 36;
    var scale = Math.min(1, stageW / width);
    state.scale = scale;
    els.frame.style.transform = 'scale(' + scale + ')';
    els.stage.style.height = 'auto';
    var frameH = (h + 2) * scale + 40;
    els.frame.parentNode.style.height = frameH + 'px';
    document.querySelector('.frame-label').textContent =
      (state.device === 'desktop' ? 'Desktop' : state.device === 'tablet' ? 'Tablet' : 'Mobile') +
      ' — ' + width + 'px wide';

    // rebuild component elements
    els.canvas.innerHTML = '';
    var sorted = state.components.slice().sort(function (a, b) { return (a.z || 1) - (b.z || 1); });
    sorted.forEach(function (c) {
      var el = document.createElement('div');
      el.className = 'mock-el el-' + c.type + (state.selectedId === c.id ? ' selected' : '');
      el.dataset.id = c.id;
      el.style.left = c.x + 'px';
      el.style.top = c.y + 'px';
      el.style.width = c.w + 'px';
      el.style.height = c.h + 'px';
      el.style.background = c.bg;
      el.style.color = c.color;
      el.style.fontSize = c.fontSize + 'px';
      el.style.textAlign = c.align;
      el.style.zIndex = c.z || 1;
      el.innerHTML = '<span class="el-tag">' + MOCKUP.TYPE_LABELS[c.type] + '</span>' + componentInner(c) +
        '<span class="resize-handle" title="Drag to resize"></span>';
      el.addEventListener('pointerdown', onElPointerDown);
      els.canvas.appendChild(el);
    });

    renderInspector();
    renderSavedList();
    els.nameInput.value = state.name;
  }

  /* ---------- selection & inspector ---------- */
  function select(id) {
    state.selectedId = id;
    render();
  }

  function renderInspector() {
    var c = state.selectedId ? MOCKUP.findComponent(state.components, state.selectedId) : null;
    els.inspectorEmpty.style.display = c ? 'none' : 'block';
    els.inspectorForm.style.display = c ? 'block' : 'none';
    if (!c) return;
    $('inspTitle').textContent = MOCKUP.TYPE_LABELS[c.type];
    $('inspText').value = c.text || '';
    $('inspSub').value = c.sub || '';
    $('inspBg').value = toHex(c.bg);
    $('inspColor').value = toHex(c.color);
    $('inspSize').value = c.fontSize;
    $('inspAlign').value = c.align || 'left';
    $('inspX').value = c.x;
    $('inspY').value = c.y;
    $('inspW').value = c.w;
    $('inspH').value = c.h;
  }

  function toHex(v) {
    if (/^#[0-9a-fA-F]{6}$/.test(v)) return v;
    if (/^#[0-9a-fA-F]{3}$/.test(v)) {
      return '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
    }
    return '#ffffff';
  }

  function inspectorPatch(patch, commitIt) {
    if (!state.selectedId) return;
    if (commitIt) commit();
    state.components = MOCKUP.updateComponent(state.components, state.selectedId, patch);
    render();
  }

  /* ---------- drag, move, resize ---------- */
  var drag = null; // {id, mode:'move'|'resize', startX, startY, origX, origY, origW, origH, moved, snapshot}

  function canvasPoint(clientX, clientY) {
    var r = els.canvas.getBoundingClientRect();
    return { x: (clientX - r.left) / state.scale, y: (clientY - r.top) / state.scale };
  }

  function onElPointerDown(e) {
    var el = e.currentTarget;
    var id = el.dataset.id;
    var isResize = e.target.classList.contains('resize-handle');
    var c = MOCKUP.findComponent(state.components, id);
    if (!c) return;
    e.preventDefault();
    select(id);
    var p = canvasPoint(e.clientX, e.clientY);
    drag = {
      id: id, mode: isResize ? 'resize' : 'move',
      startX: p.x, startY: p.y,
      origX: c.x, origY: c.y, origW: c.w, origH: c.h, moved: false,
      snapshot: MOCKUP.clone(state.components)
    };
    document.addEventListener('pointermove', onDragMove);
    document.addEventListener('pointerup', onDragEnd, { once: true });
  }

  function onDragMove(e) {
    if (!drag) return;
    var p = canvasPoint(e.clientX, e.clientY);
    var dx = p.x - drag.startX, dy = p.y - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
    if (!drag.moved) return;
    if (drag.mode === 'move') {
      var target = MOCKUP.findComponent(state.components, drag.id);
      if (!target) return;
      var nx = MOCKUP.snap(drag.origX + dx, state.snap);
      var ny = MOCKUP.snap(drag.origY + dy, state.snap);
      state.components = MOCKUP.updateComponent(state.components, drag.id, {
        x: Math.max(0, Math.min(deviceWidth() - 40, nx)), y: Math.max(0, ny)
      });
    } else {
      state.components = MOCKUP.updateComponent(state.components, drag.id, {
        w: Math.max(60, Math.min(deviceWidth() - drag.origX, MOCKUP.snap(drag.origW + dx, state.snap))),
        h: Math.max(24, MOCKUP.snap(drag.origH + dy, state.snap))
      });
    }
    render();
    // keep the drag going on the freshly rendered element
    var fresh = els.canvas.querySelector('[data-id="' + drag.id + '"]');
    if (fresh) fresh.style.pointerEvents = 'none';
  }

  function onDragEnd() {
    document.removeEventListener('pointermove', onDragMove);
    if (drag && drag.moved) { pushSnapshot(drag.snapshot); setStatus(''); }
    drag = null;
    render();
  }

  /* ---------- palette: HTML5 drag-and-drop + click to add ---------- */
  function addAt(type, x, y) {
    var res = MOCKUP.addComponentResult(state.components, type, state.device, x, y);
    if (!res.added) return;
    commit();
    state.components = res.components;
    select(res.added.id);
    setStatus(MOCKUP.TYPE_LABELS[type] + ' added.');
  }

  function bindPalette() {
    document.querySelectorAll('.palette-item').forEach(function (btn) {
      var type = btn.dataset.type;
      btn.addEventListener('click', function () {
        var width = deviceWidth();
        var x = Math.max(0, Math.floor((width - (MOCKUP.DEFAULTS[type].w || 200)) / 2));
        var y = MOCKUP.canvasHeight(state.components) - 40;
        addAt(type, x, y);
      });
      btn.addEventListener('dragstart', function (e) {
        e.dataTransfer.setData('text/plain', type);
        e.dataTransfer.effectAllowed = 'copy';
      });
    });
    els.canvas.addEventListener('dragover', function (e) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    els.canvas.addEventListener('drop', function (e) {
      e.preventDefault();
      var type = e.dataTransfer.getData('text/plain');
      if (MOCKUP.COMPONENT_TYPES.indexOf(type) === -1) return;
      var p = canvasPoint(e.clientX, e.clientY);
      var d = MOCKUP.DEFAULTS[type];
      addAt(type, Math.max(0, p.x - d.w / 2), Math.max(0, p.y - d.h / 2));
    });
  }

  /* ---------- device switch ---------- */
  function setDevice(device) {
    state.device = device;
    var width = deviceWidth();
    state.components = state.components.map(function (c) {
      var n = Object.assign({}, c);
      if (n.type === 'header' || n.type === 'hero' || n.type === 'footer' || n.type === 'divider') {
        n.w = width; n.x = 0;
      } else {
        n.x = Math.min(n.x, Math.max(0, width - 60));
        n.w = Math.min(n.w, width - n.x);
      }
      return n;
    });
    document.querySelectorAll('.device-switch button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.device === device ? 'true' : 'false');
    });
    commit();
    render();
    setStatus('Canvas switched to ' + device + ' (' + width + 'px).');
  }

  /* ---------- templates ---------- */
  function loadTemplate(kind) {
    var tpl = MOCKUP.TEMPLATES.find(function (t) { return t.id === kind; });
    if (!tpl) return;
    var comps = MOCKUP.buildTemplate(kind, state.device);
    if (!comps) return;
    if (state.components.length > 0 && !window.confirm('Load the "' + tpl.name + '" template? Your current mockup will be replaced. (Undo brings it back.)')) return;
    commit();
    state.components = comps;
    state.selectedId = null;
    render();
    setStatus('Template loaded: ' + tpl.name + '.');
  }

  /* ---------- undo / redo ---------- */
  function doUndo() {
    var r = MOCKUP.historyUndo(state.history, state.components);
    if (!r.components) return;
    state.history = r.history;
    state.components = r.components;
    state.selectedId = null;
    updateUndoRedo(); autosave(); render();
    setStatus('Undone.');
  }
  function doRedo() {
    var r = MOCKUP.historyRedo(state.history, state.components);
    if (!r.components) return;
    state.history = r.history;
    state.components = r.components;
    state.selectedId = null;
    updateUndoRedo(); autosave(); render();
    setStatus('Redone.');
  }

  /* ---------- saved mockups ---------- */
  function getSaved() {
    try { return JSON.parse(localStorage.getItem(LS_SAVED) || '[]'); } catch (e) { return []; }
  }
  function setSaved(list) {
    try { localStorage.setItem(LS_SAVED, JSON.stringify(list)); } catch (e) { setStatus('Could not save — browser storage is full or blocked.', true); }
  }
  function renderSavedList() {
    var list = getSaved();
    els.savedEmpty.style.display = list.length ? 'none' : 'block';
    els.savedList.innerHTML = '';
    list.forEach(function (item, i) {
      var li = document.createElement('li');
      var when = item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : '';
      li.innerHTML = '<span class="name">' + esc(item.name) + '</span><span class="meta">' +
        (item.components ? item.components.length : 0) + ' parts · ' + esc(when) + '</span>';
      var loadBtn = document.createElement('button');
      loadBtn.className = 'btn small'; loadBtn.textContent = 'Load';
      loadBtn.addEventListener('click', function () { loadSaved(i); });
      var delBtn = document.createElement('button');
      delBtn.className = 'btn small'; delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', function () {
        if (!window.confirm('Delete saved mockup "' + item.name + '"?')) return;
        var l = getSaved(); l.splice(i, 1); setSaved(l); renderSavedList();
        setStatus('Deleted "' + item.name + '".');
      });
      li.appendChild(loadBtn); li.appendChild(delBtn);
      els.savedList.appendChild(li);
    });
  }
  function loadSaved(i) {
    var item = getSaved()[i];
    if (!item) return;
    var v = MOCKUP.validateMockup(item);
    if (!v.ok) { setStatus('Saved mockup is damaged: ' + v.error, true); return; }
    commit();
    state.name = v.mockup.name; state.device = v.mockup.device; state.components = v.mockup.components;
    state.selectedId = null;
    document.querySelectorAll('.device-switch button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.device === state.device ? 'true' : 'false');
    });
    render();
    setStatus('Loaded "' + state.name + '".');
  }
  function saveCurrent() {
    var name = els.nameInput.value.trim() || 'Untitled mockup';
    state.name = name;
    var data = MOCKUP.serializeMockup(name, state.device, state.components);
    data.updatedAt = new Date().toISOString();
    var list = getSaved();
    var idx = list.findIndex(function (it) { return it.name === name; });
    if (idx >= 0) list[idx] = data; else list.push(data);
    setSaved(list);
    autosave();
    renderSavedList();
    setStatus('Saved "' + name + '" in this browser.');
  }

  /* ---------- export / import ---------- */
  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function exportHTML() {
    var width = deviceWidth();
    var h = MOCKUP.canvasHeight(state.components);
    var parts = state.components.slice().sort(function (a, b) { return (a.z || 1) - (b.z || 1); }).map(function (c) {
      var style = 'position:absolute;left:' + c.x + 'px;top:' + c.y + 'px;width:' + c.w + 'px;height:' + c.h + 'px;' +
        'background:' + esc(c.bg) + ';color:' + esc(c.color) + ';font-size:' + c.fontSize + 'px;text-align:' + c.align + ';overflow:hidden;box-sizing:border-box;';
      var inner = '';
      if (c.type === 'header') inner = '<div style="display:flex;justify-content:space-between;align-items:center;height:100%;padding:0 16px;border-bottom:2px solid #1e2a44"><strong>' + esc(c.text) + '</strong><span>' + esc(c.sub) + '</span></div>';
      else if (c.type === 'hero') inner = '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;text-align:center;padding:16px"><h1 style="margin:0 0 8px">' + esc(c.text) + '</h1><p style="margin:0 0 12px">' + esc(c.sub) + '</p><span style="background:#e4572e;color:#fff;border-radius:20px;padding:6px 16px;font-weight:700">Call to action</span></div>';
      else if (c.type === 'text') inner = '<p style="margin:0;padding:10px 12px">' + esc(c.text) + '</p>';
      else if (c.type === 'image') inner = '<div style="display:flex;align-items:center;justify-content:center;height:100%;border:2px dashed #2b5ea7">' + esc(c.text) + '</div>';
      else if (c.type === 'button') inner = '<div style="display:flex;align-items:center;justify-content:center;height:100%"><span style="background:#e4572e;color:#fff;border-radius:8px;padding:10px 20px;font-weight:700">' + esc(c.text) + '</span></div>';
      else if (c.type === 'card') inner = '<div style="border:1px solid #d8cfc0;border-radius:10px;height:100%;overflow:hidden"><div style="height:45%;background:#dbe7f7;display:flex;align-items:center;justify-content:center">Image</div><div style="padding:12px"><strong>' + esc(c.text) + '</strong><br><span>' + esc(c.sub) + '</span></div></div>';
      else if (c.type === 'form') inner = '<div style="padding:12px"><label><strong>' + esc(c.text) + '</strong></label><div style="border:1px solid #d8cfc0;border-radius:7px;padding:8px;margin:6px 0">Your name</div><label><strong>' + esc(c.sub) + '</strong></label><div style="border:1px solid #d8cfc0;border-radius:7px;padding:8px;margin:6px 0">you@example.com</div><div style="background:#2b5ea7;color:#fff;border-radius:7px;padding:9px;text-align:center;font-weight:700">Submit</div></div>';
      else if (c.type === 'footer') inner = '<div style="display:flex;align-items:center;justify-content:center;height:100%;padding:10px">' + esc(c.text) + '</div>';
      else if (c.type === 'note') inner = '<div style="padding:12px"><strong>NOTE</strong><br>' + esc(c.text) + '</div>';
      else if (c.type === 'divider') inner = '<hr style="border:0;border-top:2px dashed #d8cfc0;margin:10px 0">';
      return '<div style="' + style + '">' + inner + '</div>';
    }).join('\n');
    var doc = '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n<title>' + esc(state.name) + ' — website mockup</title>\n<style>body{margin:0;font-family:Arial,sans-serif}</style>\n</head>\n<body>\n<!-- Mockup exported from SP Website Mockup (https://spiamahmed69.github.io/sp-website-mockup/) -->\n<!-- This is a visual mockup for planning a layout, not a finished production website. -->\n<div style="position:relative;width:' + width + 'px;height:' + h + 'px;margin:0 auto">\n' + parts + '\n</div>\n</body>\n</html>';
    download(state.name.replace(/[^\w\-]+/g, '-').toLowerCase() + '-mockup.html', doc, 'text/html');
    setStatus('Exported as a standalone HTML file.');
  }

  function exportJSON() {
    download(state.name.replace(/[^\w\-]+/g, '-').toLowerCase() + '-mockup.json',
      JSON.stringify(MOCKUP.serializeMockup(state.name, state.device, state.components), null, 2), 'application/json');
    setStatus('Exported as JSON.');
  }

  function importJSON(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try { data = JSON.parse(reader.result); } catch (e) { setStatus('That file is not valid JSON.', true); return; }
      var v = MOCKUP.validateMockup(data);
      if (!v.ok) { setStatus('Cannot import: ' + v.error, true); return; }
      commit();
      state.name = v.mockup.name; state.device = v.mockup.device; state.components = v.mockup.components;
      state.selectedId = null;
      document.querySelectorAll('.device-switch button').forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.device === state.device ? 'true' : 'false');
      });
      render();
      setStatus('Imported "' + state.name + '".');
    };
    reader.readAsText(file);
  }

  /* ---------- inspector events ---------- */
  // Text/colour inputs: snapshot once when editing starts (focus), mutate while
  // typing, and only autosave on change — so Undo restores the pre-edit state.
  function bindLiveField(id, apply) {
    var field = $(id);
    field.addEventListener('focus', function () {
      if (!field.dataset.snapshotted) { commit(); field.dataset.snapshotted = '1'; }
    });
    field.addEventListener('blur', function () { delete field.dataset.snapshotted; });
    field.addEventListener('input', function () { apply(this.value); });
    field.addEventListener('change', function () { autosave(); });
  }

  function bindInspector() {
    bindLiveField('inspText', function (v) { inspectorPatch({ text: v }, false); });
    bindLiveField('inspSub', function (v) { inspectorPatch({ sub: v }, false); });
    bindLiveField('inspBg', function (v) { inspectorPatch({ bg: v }, false); });
    bindLiveField('inspColor', function (v) { inspectorPatch({ color: v }, false); });
    $('inspSize').addEventListener('change', function () { inspectorPatch({ fontSize: Number(this.value) || 16 }, true); });
    $('inspAlign').addEventListener('change', function () { inspectorPatch({ align: this.value }, true); });
    ['inspX', 'inspY', 'inspW', 'inspH'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        var patch = {};
        patch[id.replace('insp', '').toLowerCase()] = Number(this.value);
        inspectorPatch(patch, true);
      });
    });
    $('dupBtn').addEventListener('click', function () {
      if (!state.selectedId) return;
      commit();
      var res = MOCKUP.duplicateComponent(state.components, state.selectedId);
      state.components = res.components;
      if (res.added) state.selectedId = res.added.id;
      render();
      setStatus('Duplicated.');
    });
    $('delBtn').addEventListener('click', function () {
      if (!state.selectedId) return;
      commit();
      state.components = MOCKUP.removeComponent(state.components, state.selectedId);
      state.selectedId = null;
      render();
      setStatus('Deleted.');
    });
    $('fwdBtn').addEventListener('click', function () {
      if (!state.selectedId) return;
      commit();
      state.components = MOCKUP.reorderComponent(state.components, state.selectedId, 'up');
      render();
    });
    $('backBtn').addEventListener('click', function () {
      if (!state.selectedId) return;
      commit();
      state.components = MOCKUP.reorderComponent(state.components, state.selectedId, 'down');
      render();
    });
  }

  /* ---------- init ---------- */
  function bindAll() {
    bindPalette();
    bindInspector();
    document.querySelectorAll('.device-switch button').forEach(function (b) {
      b.addEventListener('click', function () { setDevice(b.dataset.device); });
    });
    document.querySelectorAll('[data-template]').forEach(function (b) {
      b.addEventListener('click', function () { loadTemplate(b.dataset.template); });
    });
    els.undoBtn.addEventListener('click', doUndo);
    els.redoBtn.addEventListener('click', doRedo);
    document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) doRedo(); else doUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault(); doRedo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedId) {
        commit();
        state.components = MOCKUP.removeComponent(state.components, state.selectedId);
        state.selectedId = null;
        render();
      }
    });
    $('snapToggle').addEventListener('change', function () { state.snap = this.checked; });
    els.nameInput.addEventListener('change', function () {
      state.name = this.value.trim() || 'Untitled mockup';
      autosave();
    });
    $('saveBtn').addEventListener('click', saveCurrent);
    $('exportHtmlBtn').addEventListener('click', exportHTML);
    $('exportJsonBtn').addEventListener('click', exportJSON);
    $('importBtn').addEventListener('click', function () { $('importFile').click(); });
    $('importFile').addEventListener('change', function () {
      if (this.files && this.files[0]) importJSON(this.files[0]);
      this.value = '';
    });
    $('clearBtn').addEventListener('click', function () {
      if (state.components.length === 0) return;
      if (!window.confirm('Clear the whole canvas? (Undo brings it back.)')) return;
      commit();
      state.components = [];
      state.selectedId = null;
      render();
      setStatus('Canvas cleared.');
    });
    els.canvas.addEventListener('pointerdown', function (e) {
      if (e.target === els.canvas) select(null);
    });
    window.addEventListener('resize', function () { render(); });
  }

  function restore() {
    try {
      var raw = localStorage.getItem(LS_CURRENT);
      if (!raw) return;
      var v = MOCKUP.validateMockup(JSON.parse(raw));
      if (v.ok) {
        state.name = v.mockup.name;
        state.device = v.mockup.device;
        state.components = v.mockup.components;
      }
    } catch (e) { /* start fresh */ }
  }

  // templates list on the page (rendered by JS so the data stays in one place)
  function renderTemplateCards() {
    var host = $('templateList');
    if (!host) return;
    MOCKUP.TEMPLATES.forEach(function (t) {
      var div = document.createElement('div');
      div.className = 'card';
      div.innerHTML = '<h3>' + esc(t.name) + '</h3><p>' + esc(t.desc) + '</p>';
      var b = document.createElement('button');
      b.className = 'btn blue small';
      b.textContent = 'Load this template';
      b.setAttribute('data-template', t.id);
      b.addEventListener('click', function () { loadTemplate(t.id); });
      div.appendChild(b);
      host.appendChild(div);
    });
  }

  restore();
  bindAll();
  renderTemplateCards();
  render();
  updateUndoRedo();
})();
