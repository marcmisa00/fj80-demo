/*
 * FJ80 demo runtime.
 * Renders one screen from <template id="screen"> using the screen's
 * Component class (<script type="text/plain" id="screen-logic">).
 * Supports {{ path }} holes, <template data-sc="for|if">, on* handlers
 * and setState re-rendering. Sample data only; nothing is saved.
 */
(function () {
  'use strict';

  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  var PROPS = { checked: 1, value: 1, disabled: 1, selected: 1 };
  var root, comp, screen, pending = false;

  function DCLogic(props) { this.props = props || {}; this.state = undefined; }
  DCLogic.prototype.setState = function (patch) {
    var next = typeof patch === 'function' ? patch(this.state || {}) : patch;
    this.state = Object.assign({}, this.state || {}, next);
    schedule();
  };
  DCLogic.prototype.forceUpdate = function () { schedule(); };

  function lookup(scope, path) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var parts = path.split('.');
    var v = scope[parts[0]];
    for (var i = 1; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }

  function interp(str, scope) {
    return str.replace(HOLE, function (_, p) {
      var v = lookup(scope, p);
      return v == null ? '' : String(v);
    });
  }

  function eventName(attr, el) {
    var n = attr.slice(2).toLowerCase();
    if (n === 'change') {
      var t = el.tagName;
      if (t === 'TEXTAREA' || (t === 'INPUT' && !/^(checkbox|radio|file|date|color|range)$/i.test(el.type))) return 'input';
    }
    return n;
  }

  function renderNodes(nodes, scope, parent) {
    for (var i = 0; i < nodes.length; i++) renderNode(nodes[i], scope, parent);
  }

  function renderNode(node, scope, parent) {
    if (node.nodeType === 3) { parent.appendChild(document.createTextNode(interp(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    var tag = node.localName;
    if (tag === 'helmet') return;
    if (tag === 'template' && node.hasAttribute('data-sc')) {
      var kind = node.getAttribute('data-sc');
      if (kind === 'for') {
        var m = WHOLE.exec(node.getAttribute('list') || '');
        var list = m ? lookup(scope, m[1]) : null;
        var as = node.getAttribute('as') || 'item';
        (list || []).forEach(function (item, idx) {
          var s = Object.create(scope);
          s[as] = item;
          s.$index = idx;
          renderNodes(node.content.childNodes, s, parent);
        });
      } else if (kind === 'if') {
        var m2 = WHOLE.exec(node.getAttribute('value') || '');
        if (m2 ? lookup(scope, m2[1]) : node.getAttribute('value')) renderNodes(node.content.childNodes, scope, parent);
      }
      return;
    }

    var el = document.createElementNS(node.namespaceURI, tag);
    var props = [], events = [];
    for (var i = 0; i < node.attributes.length; i++) {
      var name = node.attributes[i].name, val = node.attributes[i].value;
      if (name.indexOf('hint-') === 0) continue;
      var w = WHOLE.exec(val);
      if (name.slice(0, 2) === 'on') {
        if (w) { var fn = lookup(scope, w[1]); if (typeof fn === 'function') events.push([name, fn]); }
        continue;
      }
      if (w) {
        var v = lookup(scope, w[1]);
        if (PROPS[name]) { props.push([name, v]); continue; }
        if (v == null || typeof v === 'function') continue;
        if (v === false && name.indexOf('aria-') !== 0) continue;
        el.setAttribute(name, String(v));
      } else {
        el.setAttribute(name, val.indexOf('{{') !== -1 ? interp(val, scope) : val);
      }
    }
    renderNodes(node.childNodes, scope, el);
    props.forEach(function (p) { el[p[0]] = p[0] === 'value' ? (p[1] == null ? '' : p[1]) : !!p[1]; });
    events.forEach(function (e) { el.addEventListener(eventName(e[0], el), e[1]); });
    parent.appendChild(el);
  }

  function schedule() {
    if (pending) return;
    pending = true;
    Promise.resolve().then(function () { pending = false; render(); });
  }

  function render() {
    var vals = comp.renderVals() || {};
    var ae = document.activeElement, idx = -1, ss = null, se = null;
    if (ae && root.contains(ae)) {
      idx = Array.prototype.indexOf.call(root.querySelectorAll('*'), ae);
      try { ss = ae.selectionStart; se = ae.selectionEnd; } catch (e) { /* not a text field */ }
    }
    var frag = document.createDocumentFragment();
    renderNodes(screen.childNodes, vals, frag);
    root.replaceChildren(frag);
    if (idx >= 0) {
      var n = root.querySelectorAll('*')[idx];
      if (n && n.tagName === ae.tagName) {
        n.focus({ preventScroll: true });
        if (ss != null) { try { n.setSelectionRange(ss, se); } catch (e) { /* ignore */ } }
      }
    }
  }

  screen = document.getElementById('screen').content;
  var helmet = screen.querySelector('helmet');
  if (helmet) {
    Array.prototype.slice.call(helmet.childNodes).forEach(function (n) { document.head.appendChild(document.importNode(n, true)); });
  }
  var code = document.getElementById('screen-logic').textContent;
  var Component = new Function('DCLogic', code + '\n;return Component;')(DCLogic);
  comp = new Component({});
  root = document.getElementById('app');
  render();
})();
