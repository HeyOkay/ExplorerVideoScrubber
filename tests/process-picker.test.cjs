// No DOM package required: this harness implements only the documented DOM
// operations the standalone extension uses, and exercises the real script.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'explorer-video-scrubber.wh.cpp'), 'utf8');
const embedded = source.match(/LR"EVSUI\(\r?\n([\s\S]*?)\r?\n\)EVSUI"/);
assert.ok(embedded, 'embedded process picker script exists');
const script = embedded[1].replace('__EVS_MOD_ID__', JSON.stringify('explorer-video-scrubber'));

class Events {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  emit(type, extra = {}) { for (const fn of [...(this.listeners.get(type) || [])]) fn({ type, target: this, preventDefault() {}, ...extra }); }
}
class Node extends Events {
  constructor(tag, owner) { super(); this.tagName = tag.toUpperCase(); this.owner = owner; this.children = []; this.parentNode = null; this.attrs = {}; this.dataset = {}; this.value = ''; this.disabled = false; this.hidden = false; this._text = ''; }
  set textContent(value) { this._text = String(value); this.replaceChildren(); }
  get textContent() { return this._text + this.children.map(node => node.textContent).join(''); }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  getAttribute(name) { return this.attrs[name] ?? null; }
  appendChild(node) { return this.insertBefore(node, null); }
  insertBefore(node, before) { node.remove(); const index = before ? this.children.indexOf(before) : this.children.length; assert.ok(index >= 0); this.children.splice(index, 0, node); node.parentNode = this; return node; }
  remove() { if (this.parentNode) { const i = this.parentNode.children.indexOf(this); this.parentNode.children.splice(i, 1); this.parentNode = null; } }
  replaceChildren(...nodes) { for (const node of this.children) node.parentNode = null; this.children = []; for (const node of nodes) this.appendChild(node); }
  contains(node) { return this === node || this.children.some(child => child.contains(node)); }
  get isConnected() { return this.owner.documentElement.contains(this); }
  matches(selector) {
    if (selector === 'form') return this.tagName === 'FORM';
    const match = selector.match(/^\[([^=]+)="([^"]+)"\]$/);
    return !!match && this.getAttribute(match[1]) === match[2];
  }
  closest(selector) { for (let node = this; node; node = node.parentNode) if (node.matches(selector)) return node; return null; }
  querySelectorAll(selector) { return this.children.flatMap(child => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)]); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

function harness(options = {}) {
  const document = {};
  document.createElement = tag => new Node(tag, document);
  document.documentElement = document.createElement('html'); document.documentElement.lang = 'en';
  document.head = document.createElement('head'); document.body = document.createElement('body');
  document.documentElement.appendChild(document.head); document.documentElement.appendChild(document.body);
  document.querySelectorAll = selector => document.documentElement.querySelectorAll(selector);
  const modRoot = document.createElement('div'); modRoot.setAttribute('data-testid', 'mod-details'); modRoot.setAttribute('data-mod-id', options.modId || 'explorer-video-scrubber'); document.body.appendChild(modRoot);
  const form = document.createElement('form'); modRoot.appendChild(form);
  const toolbar = document.createElement('div'); toolbar.setAttribute('data-testid', 'mod-settings-toolbar'); form.appendChild(toolbar);
  const hostSave = document.createElement('button'); hostSave.setAttribute('data-testid', 'mod-settings-save');
  if (!options.readonly) toolbar.appendChild(hostSave);
  if (options.otherTab) toolbar.remove();
  let config = { includeCustom: ['chrome.exe'], userScope: 'none', includeExcludeCustomOnly: false, ...options.config };
  let handler = null, unlistened = 0, resolveListener;
  const calls = [], timers = new Map(), observers = []; let timerId = 0;
  const port = new Events();
  port.postMessage = message => {
    assert.equal(message, 'processes');
    if (!options.withholdProcesses) port.emit('message', { data: JSON.stringify({ type: 'processes', items: [{ value: 'chrome.exe', label: 'chrome.exe' }, { value: 'notepad.exe', label: 'notepad.exe' }], ...options.processReply }) });
  };
  const emit = envelope => handler?.({ payload: envelope });
  const api = {
    event: { listen: (name, fn) => {
      assert.equal(name, 'wh-ipc'); handler = fn;
      const remove = () => { unlistened++; handler = null; };
      return options.lateListener ? new Promise(resolve => { resolveListener = () => resolve(remove); }) : Promise.resolve(remove);
    } },
    core: { invoke: (name, args) => {
      assert.equal(name, 'wh_ipc'); const request = args.envelope; calls.push(request);
      assert.ok(request.messageId < 0); assert.equal(request.data.modId, 'explorer-video-scrubber');
      let data;
      if (request.command === 'getModConfig') {
        if (options.withholdGet) return Promise.resolve();
        data = { modId: request.data.modId, config: structuredClone(config) };
      } else {
        assert.equal(request.command, 'updateModConfig'); assert.deepEqual(Object.keys(request.data.config), ['includeCustom']);
        if (!options.refuse) {
          config = { ...config, ...structuredClone(request.data.config) };
          emit({ type: 'event', command: 'setNewModConfig', data: { modId: request.data.modId, config: request.data.config } });
          if (options.mismatch) config.includeCustom = ['other.exe'];
        }
        data = { modId: request.data.modId, succeeded: !options.refuse, ...(options.refuse ? { error: { message: 'Access denied' } } : {}) };
      }
      // Real invoke resolves separately from the reply channel.
      Promise.resolve().then(() => emit({ type: 'reply', command: request.command, messageId: request.messageId, data }));
      return Promise.resolve();
    } }
  };
  class Observer { constructor(fn) { this.fn = fn; this.active = true; observers.push(this); } observe() {} disconnect() { this.active = false; } }
  vm.runInNewContext(script, {
    document, navigator: { language: 'en-US' }, window: { __TAURI__: api }, windhawkExtension: port,
    MutationObserver: Observer, getComputedStyle: () => ({ color: 'rgb(238, 238, 238)' }),
    setTimeout: (fn, delay) => { const id = ++timerId; timers.set(id, { fn, delay }); return id; }, clearTimeout: id => timers.delete(id),
  });
  const all = (node = document.documentElement) => [node, ...node.children.flatMap(child => all(child))];
  const section = () => all().find(node => node.className === 'evs-target-picker');
  const find = (tag, text) => all(section()).find(node => node.tagName === tag.toUpperCase() && (text === undefined || node.textContent === text));
  return {
    document, form, toolbar, modRoot, port, calls, timers, observers, all, section, find, emit,
    get config() { return config; }, set config(value) { config = value; }, get unlistened() { return unlistened; },
    listener: () => resolveListener(),
    mutate: () => observers.filter(observer => observer.active).forEach(observer => observer.fn()),
    event: patch => emit({ type: 'event', command: 'setNewModConfig', data: { modId: 'explorer-video-scrubber', config: patch } }),
    fire: delay => { const timer = [...timers.entries()].find(([, timer]) => timer.delay === delay); assert.ok(timer, `timer ${delay}`); timers.delete(timer[0]); timer[1].fn(); },
    add: value => { const input = find('input'); input.value = value; find('button', 'Add').emit('click'); },
    apply: () => find('button', 'Apply targets').emit('click'),
    close: () => port.emit('close'),
  };
}

test('mounts only the matching editable installed settings view and remounts idempotently', async () => {
  for (const option of [{ readonly: true }, { modId: 'another-mod' }, { otherTab: true }]) {
    const h = harness(option); await settle(); assert.equal(h.section(), undefined); assert.equal(h.calls.length, 0); h.close();
  }
  const h = harness(); await settle(); const first = h.section(); h.mutate(); assert.equal(h.section(), first);
  assert.equal(h.modRoot.children.at(-1), first);
  assert.ok(h.modRoot.children.indexOf(h.form) < h.modRoot.children.indexOf(first));
  assert.equal(first.dataset.evsTheme, 'dark'); first.remove(); h.mutate(); await settle(); assert.ok(h.section()); assert.notEqual(h.section(), first);
  h.close(); assert.equal(h.section(), undefined); assert.equal(h.document.head.children.length, 0); assert.equal(h.unlistened, 1); assert.equal(h.timers.size, 0);
});

test('adds and deduplicates basenames, preserves advanced entries, saves only actual includeCustom and checks readback', async () => {
  const h = harness({ config: { includeCustom: ['chrome.exe', 'C:\\Tools\\*.exe'], includeExcludeCustomOnly: true } }); await settle();
  assert.ok(h.section().textContent.includes('Use only custom')); h.add('CHROME.EXE'); h.add('new.exe'); h.add('C:\\bad.exe');
  assert.ok(h.section().textContent.includes('without paths')); h.add('new.exe'); h.apply(); await settle();
  assert.deepEqual(h.config.includeCustom, ['chrome.exe', 'C:\\Tools\\*.exe', 'new.exe']);
  assert.ok(h.section().textContent.includes('Targets saved and checked')); assert.equal(h.find('button', 'Apply targets').disabled, true);
  assert.equal(h.calls.filter(call => call.command === 'updateModConfig').length, 1);
  assert.equal(h.calls.filter(call => call.command === 'getModConfig').length, 3);
  assert.equal(new Set(h.calls.map(call => call.messageId)).size, h.calls.length); h.close();
});

test('process select retains closed-app selections, refreshes on demand, and handles native errors inline', async () => {
  const h = harness({ config: { includeCustom: ['closed.exe'] } }); await settle();
  assert.ok(h.section().textContent.includes('closed.exe')); const select = h.find('select'); select.value = 'notepad.exe'; select.emit('change');
  assert.ok(h.section().textContent.includes('notepad.exe')); select.emit('focus'); select.emit('pointerdown');
  h.port.emit('message', { data: JSON.stringify({ type: 'processes', items: [], error: 'Enumeration failed' }) });
  assert.ok(h.section().textContent.includes('Enumeration failed')); assert.ok(h.section().textContent.includes('closed.exe')); h.close();
});

test('unrelated configuration echoes preserve edits; external target changes block stale overwrite until reload', async () => {
  const h = harness(); await settle(); h.add('new.exe'); h.event({ loggingEnabled: true }); await settle();
  assert.ok(h.section().textContent.includes('new.exe')); assert.equal(h.find('button', 'Apply targets').disabled, false);
  h.config = { ...h.config, includeCustom: ['external.exe'] }; h.event({ includeCustom: ['external.exe'] }); await settle();
  assert.ok(h.section().textContent.includes('changed elsewhere')); assert.ok(h.section().textContent.includes('new.exe')); assert.equal(h.find('button', 'Apply targets').disabled, true);
  h.find('button', 'Reload saved list').emit('click'); await settle(); assert.ok(h.section().textContent.includes('external.exe')); assert.ok(!h.section().textContent.includes('new.exe')); h.close();
});

test('preflight detects unannounced scope changes before any write', async () => {
  const h = harness(); await settle(); h.add('new.exe'); h.config = { ...h.config, userScope: 'active' }; h.apply(); await settle();
  assert.equal(h.calls.filter(call => call.command === 'updateModConfig').length, 0); assert.ok(h.section().textContent.includes('changed elsewhere')); h.close();
});

test('refused writes and mismatched readback never report success', async () => {
  for (const options of [{ refuse: true }, { mismatch: true }]) {
    const h = harness(options); await settle(); h.add('new.exe'); h.apply(); await settle();
    assert.ok(!h.section().textContent.includes('Targets saved and checked'));
    assert.ok(h.section().textContent.includes(options.refuse ? 'Access denied' : 'did not match')); h.close();
  }
});

test('awaits listener registration; close cleans a late listener and all timers', async () => {
  const h = harness({ lateListener: true }); await settle(); assert.equal(h.calls.length, 0);
  h.close(); h.listener(); await settle(); assert.equal(h.unlistened, 1); assert.equal(h.calls.length, 0); assert.equal(h.timers.size, 0);
  assert.ok(h.observers.every(observer => !observer.active));
});

test('IPC and process requests have bounded timeouts and show recoverable inline errors', async () => {
  const h = harness({ withholdGet: true, withholdProcesses: true }); await settle(); h.fire(12000); h.fire(8000); await settle();
  assert.ok(h.section().textContent.includes('did not reply in time')); assert.ok(h.section().textContent.includes('did not arrive')); h.close(); assert.equal(h.timers.size, 0);
});

test('ignores wrong-mod or wrong-command replies and preserves the exact spelling of existing advanced paths', async () => {
  const advanced = 'D:\\Exact CASE\\VideoTools\\*.EXE';
  const h = harness({ withholdGet: true, config: { includeCustom: ['Chrome.EXE', advanced] } }); await settle();
  const request = h.calls[0];
  h.emit({ type: 'reply', command: request.command, messageId: request.messageId, data: { modId: 'other-mod', config: h.config } });
  h.emit({ type: 'reply', command: 'updateModConfig', messageId: request.messageId, data: { modId: 'explorer-video-scrubber', config: h.config } });
  await settle(); assert.equal(h.find('button', 'Add').disabled, true);
  h.emit({ type: 'reply', command: request.command, messageId: request.messageId, data: { modId: 'explorer-video-scrubber', config: h.config } });
  await settle(); h.add('chrome.exe'); assert.equal(h.all(h.section()).filter(node => node.tagName === 'SPAN' && node.textContent === 'Chrome.EXE').length, 1);
  assert.ok(h.section().textContent.includes(advanced)); assert.equal(h.find('button', 'Apply targets').disabled, true); h.close();
});

test('unchanged native options keep their DOM nodes; changed options wait until the open select blurs', async () => {
  const h = harness(); await settle(); const select = h.find('select'); const before = [...select.children];
  select.emit('focus'); assert.deepEqual(select.children, before);
  h.port.emit('message', { data: JSON.stringify({ type: 'processes', items: [{ value: 'later.exe', label: 'later.exe' }] }) });
  assert.deepEqual(select.children, before); select.emit('blur');
  assert.ok(select.children.some(node => node.value === 'later.exe')); assert.ok(!select.children.some(node => node.value === 'notepad.exe')); h.close();
});

test('listener timeout also disposes registration that completes afterward', async () => {
  const h = harness({ lateListener: true }); await settle(); h.fire(8000); await settle();
  assert.ok(h.section().textContent.includes('listener timed out')); h.listener(); await settle();
  assert.equal(h.unlistened, 1); assert.equal(h.calls.length, 0); h.close(); assert.equal(h.timers.size, 0);
});

test('a delayed explicit reload preserves additions and removals made after it started', async () => {
  for (const action of ['add', 'remove']) {
    const options = {};
    const h = harness(options); await settle();
    options.withholdGet = true;
    h.find('button', 'Reload saved list').emit('click'); await settle();
    const request = h.calls.at(-1);
    if (action === 'add') h.add('added-after-reload.exe');
    else h.find('button', 'Remove').emit('click');
    h.emit({ type: 'reply', command: request.command, messageId: request.messageId,
      data: { modId: 'explorer-video-scrubber', config: h.config } });
    await settle();
    const chosen = h.all(h.section()).filter(node => node.tagName === 'SPAN').map(node => node.textContent);
    if (action === 'add') assert.ok(chosen.includes('added-after-reload.exe'));
    else assert.ok(!chosen.includes('chrome.exe'));
    assert.equal(h.find('button', 'Apply targets').disabled, false);
    assert.equal(h.calls.filter(call => call.command === 'updateModConfig').length, 0);
    h.close();
  }
});
