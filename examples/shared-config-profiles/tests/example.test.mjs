import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import plugin, { connect } from '../browser/index.mjs';

const manifest = JSON.parse(await readFile(new URL('../manifest.json', import.meta.url)));
const [profiles, mapping] = manifest.components[0].plugin.config_subscriptions;
const id = profiles.id;
const rows = [{ serial: 'demo-02', label: '模拟平板' }];

test('可选集成校验：调用宿主 CLI core，不复制校验逻辑', async t => {
  const core = process.env.DEVICEFORGE_AUTHORING_CORE
    ? pathToFileURL(process.env.DEVICEFORGE_AUTHORING_CORE)
    : new URL('../../../../DeviceForge/cli/src/plugin-authoring/core/index.mjs', import.meta.url);
  try { await readFile(core); }
  catch (error) {
    if (!process.env.DEVICEFORGE_AUTHORING_CORE && error.code === 'ENOENT')
      return t.skip('独立环境未提供 CLI core');
    throw error;
  }
  const { normalizeManifest } = await import(core.href);
  const normalized = normalizeManifest(manifest);
  assert.equal(normalized.components[1].id, plugin.id);
  assert.equal(normalized.components[1].version, plugin.version);
  for (const component of normalized.components)
    assert.deepEqual(component.plugin.config_subscriptions, [profiles, mapping]);
});

test('协议 1 子进程读取两项有效值；无环境、缺文件、损坏及单项缺失独立降级', async t => {
  const dir = await mkdtemp(fileURLToPath(new URL('./snapshot-', import.meta.url)));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'snapshot.json');
  function run(injected = true) {
    const env = { ...process.env };
    delete env.DEVICEFORGE_SHARED_CONFIGS;
    if (injected) env.DEVICEFORGE_SHARED_CONFIGS = path;
    const child = spawnSync(process.execPath, [fileURLToPath(new URL('../server/entry.mjs', import.meta.url))], {
      env, encoding: 'utf8', input: JSON.stringify({ protocol_version: 1, request_id: 'demo', operation: 'profiles', input: {} }),
    });
    assert.equal(child.status, 0, child.stderr);
    const response = JSON.parse(child.stdout);
    assert.equal(response.request_id, 'demo');
    return response.result;
  }
  const defaults = { profiles: profiles.defaults.profiles, packages: { 'org.example.demo': '模拟应用' } };
  assert.deepEqual(run(false), defaults);
  assert.deepEqual(run(), defaults);
  await writeFile(path, '{');
  assert.deepEqual(run(), defaults);
  const configs = { [id]: { effective: { profiles: rows } } };
  await writeFile(path, JSON.stringify({ configs }));
  assert.deepEqual(run(), { ...defaults, profiles: rows });
  const packages = { 'org.example.mock': '模拟工具' };
  configs[mapping.id] = { effective: { packages } };
  await writeFile(path, JSON.stringify({ configs }));
  assert.deepEqual(run(), { profiles: rows, packages });
});

function host() {
  let team = profiles.defaults;
  let personal = {};
  const listeners = new Map();
  const api = {
    listeners,
    get: key => key === id ? { ...team, ...personal } : undefined,
    getSnapshot: () => ({ version: '1.0.0', personal }),
    subscribe(key, fn) { listeners.set(key, fn); return () => listeners.delete(key); },
    registerEditor(key, editor) {
      assert.equal(key, id);
      api.editor = editor;
      return () => { delete api.editor; };
    },
    change(value) { team = value; listeners.get(id)(api.get(id), api.getSnapshot()); },
    async setPersonalOverride(key, value) { assert.equal(key, id); personal = value; api.change(team); },
    async clearPersonalOverride(key) { await api.setPersonalOverride(key, {}); },
    async refresh(key) { assert.equal(key, id); return api.getSnapshot(); },
  };
  return api;
}

test('激活、热更新、个人偏好、主动刷新与停用', async () => {
  const api = host();
  await plugin.activate({ sharedConfigs: api });
  assert.equal(api.listeners.size, 2);
  assert.ok(api.editor);
  await plugin.deactivate();
  assert.equal(api.listeners.size, 0);
  assert.equal(api.editor, undefined);
  const session = connect(api);
  assert.equal(session.state.version, '1.0.0');
  await session.setVisible(false);
  api.change({ profiles: rows, tabVisible: true });
  assert.equal(session.state.tabVisible, false);
  assert.deepEqual(session.state.profiles, rows);
  api.listeners.get(mapping.id)({ packages: { demo: '模拟' } });
  assert.equal(session.state.packages.demo, '模拟');
  await session.reset();
  assert.equal(session.state.tabVisible, true);
  assert.equal((await session.refresh()).version, '1.0.0');
  await session.dispose();
});

test('表格编辑不改变原文；卸载与取消均解绑输入事件', async () => {
  const api = host();
  const session = connect(api);
  for (const abort of [false, true]) {
    const signal = new AbortController();
    const input = Object.assign(new EventTarget(), { setAttribute() {} });
    const table = {
      insertRow: () => ({ insertCell: () => ({ append(node) { assert.equal(node, input); } }) }),
      remove() { target.child = undefined; },
    };
    const target = {
      ownerDocument: { createElement: tag => tag === 'table' ? table : input },
      append(node) { this.child = node; },
    };
    const drafts = [];
    const dispose = api.editor(target, { value: { profiles: rows }, schema: profiles.schema,
      signal: signal.signal, onChange: value => drafts.push(value) });
    assert.equal(target.child, table);
    input.value = '新名称';
    input.dispatchEvent(new Event('input'));
    assert.equal(drafts[0].profiles[0].label, '新名称');
    assert.equal(rows[0].label, '模拟平板');
    if (abort) signal.abort(); else dispose();
    assert.equal(target.child, undefined);
    input.dispatchEvent(new Event('input'));
    assert.equal(drafts.length, 1);
    dispose();
  }
  await session.dispose();
});

test('发布沿用编辑基线，不带个人偏好，409 保留草稿且不重试', async () => {
  const api = host();
  const session = connect(api);
  const base = { entry: { id, details: { revision: 'r1', schema_version: 1, schema: profiles.schema } },
    content: { profiles: profiles.defaults.profiles, note: '保留团队字段' } };
  const input = { source: '模拟源', token: '仅测试', version: '1.1.0', base, draft: { profiles: rows, tabVisible: false } };
  api.publish = async request => {
    assert.equal(request.expectedRevision, 'r1');
    assert.deepEqual(request.content, { profiles: rows, note: '保留团队字段' });
    return { version: request.version };
  };
  assert.equal((await session.publish(input)).entry.version, '1.1.0');
  let calls = 0;
  api.publish = async () => { calls++; throw { code: 'conflict', conflict: { content: {} } }; };
  assert.deepEqual(await session.publish(input), { conflict: true, base: base.content, draft: input.draft, remote: { content: {} } });
  assert.equal(calls, 1);
  await session.dispose();
});
