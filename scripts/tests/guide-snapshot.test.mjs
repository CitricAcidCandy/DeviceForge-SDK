import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  buildGuideSnapshot, GUIDE_TOPICS, MAX_DOCUMENT_BYTES, snapshotBytes, writeGuideSnapshot,
} from '../guide-snapshot.mjs';

const repository = fileURLToPath(new URL('../../', import.meta.url));
const fixtureParent = tmpdir();

async function fixture(run) {
  const root = await mkdtemp(join(fixtureParent, 'deviceforge-guide-'));
  try {
    await Promise.all([
      mkdir(join(root, 'rust/plugin-guide/src'), { recursive: true }),
      mkdir(join(root, 'docs/frontend'), { recursive: true }),
      mkdir(join(root, 'docs/backend'), { recursive: true }),
    ]);
    await writeFile(join(root, 'rust/plugin-guide/src/lib.rs'), 'pub const GUIDE_VERSION: u32 = 7;\n');
    const writes = [];
    for (const target of ['frontend', 'backend']) {
      for (const topic of GUIDE_TOPICS)
        writes.push(writeFile(join(root, 'docs', target, `${topic}.md`),
          `# ${target}/${topic}\n${'独立指南正文。'.repeat(20)}\n`, 'utf8'));
    }
    writes.push(writeFile(join(root, 'docs/frontend/composition.md'),
      `# 组合说明\n${'正文保持独立。'.repeat(20)}\n`, 'utf8'));
    writes.push(writeFile(join(root, 'docs/shared-configs.md'), '# 共享配置', 'utf8'));
    await Promise.all(writes);
    await run(root);
  } finally {
    // 只回收本用例创建且仍位于临时目录内的夹具。
    const owned = relative(await realpath(fixtureParent), await realpath(root));
    assert.ok(owned && !isAbsolute(owned) && !owned.startsWith('..'));
    assert.equal(resolve(fixtureParent, owned), resolve(root));
    await rm(root, { recursive: true });
  }
}

test('当前十八篇来源生成完整且确定的十六篇快照，组合正文与内容摘要一致', async () => {
  const first = await buildGuideSnapshot(repository);
  const second = await buildGuideSnapshot(repository);
  assert.deepEqual(first, second);
  assert.equal(first.format_version, 1);
  assert.equal(first.guide_version, 16);
  assert.equal(first.compatibility_version, 16);
  assert.equal(first.documents.length, 16);
  for (const topic of ['sdk', 'examples', 'validation']) {
    const { content } = first.documents.find(doc => doc.target === 'frontend' && doc.topic === topic);
    for (const term of ['SDK 0.6.0，指南 16', 'SDK 0.5.0，指南 15', 'sessionVersion === 1', "typeof context.navigation.locate === 'function'",
      '旧 reveal 默认持久高亮', '带 code 的 Error', 'session.authorized', 'session.geometry()', 'session.on(',
      'session.overlay(', 'navigation.grantTarget(locationId, consumerPluginId)', '公开可搜索不自动授权', '撤销即结束'])
      assert.ok(content.includes(term), topic + ' 缺少 ' + term);
  }
  const sdk = first.documents.find(doc => doc.target === 'frontend' && doc.topic === 'sdk').content;
  for (const term of ['## 功能索引', 'deviceforge://feature/v1/<base64url>',
    'navigation.featureLinks === 1', 'navigation.createLink', 'navigation.revealLink', 'invalid_link',
    'plugins.persistentIndex === 1', 'plugins.rebuildIndex()', '只能重建调用插件自己的索引',
    '没有静态证据时不虚构位置', '不扫描 closed',
    '已启用的安装包', '同一标签页', 'sessionStorage', '插件不可变修订',
    '静态公开候选和已验证的位置线索', '不持久化任意 DOM 文本或输入内容',
    'IndexedDB', '无修订不缓存', '应用内的不透明格式', '不代表已注册操作系统协议',
    '@deviceforge/plugin-tools@0.1.2', 'feature-index.json', 'data-df-control-id',
    'capabilities.application.function_index', '"mode":"overview"', '"mode":"list"',
    '"mode":"explain","locationId":', '非受控 Tabs', 'popover', 'details',
    'capabilities.application.last_reveal', '"type":"navigate","locationId":"公开位置ID","confirmed":true',
    "location.origin + location.pathname + '#' + link", '不要在 URL 中携带凭据', '未访问的动态控件若无静态证据，不保证收录',
    '同一修订可跨刷新', '不是权限', 'mounted=false', 'precise=false',
    'plugins.list()', 'plugins.subscribe', 'navigation.reveal', '重新校验']) {
    assert.ok(sdk.includes(term), `功能索引指南缺少 ${term}`);
  }
  assert.deepEqual(first.documents.map(({ target, topic }) => `${target}/${topic}`),
    ['frontend', 'backend'].flatMap((target) => GUIDE_TOPICS.map((topic) => `${target}/${topic}`)));
  assert.equal(first.content_sha256,
    createHash('sha256').update(JSON.stringify(first.documents), 'utf8').digest('hex'));
  const combined = await readFile(join(repository, 'docs/frontend/sdk.md'), 'utf8')
    + '\n\n' + await readFile(join(repository, 'docs/frontend/composition.md'), 'utf8');
  assert.equal(first.documents.find(({ target, topic }) => target === 'frontend' && topic === 'sdk').content,
    combined + '\n\n' + await readFile(join(repository, 'docs/shared-configs.md'), 'utf8'));
  const shared = await readFile(join(repository, 'docs/shared-configs.md'), 'utf8');
  assert.equal(shared.match(/^## \d+\. /gm)?.length, 15);
  for (const doc of first.documents.filter(doc => doc.topic === 'sdk'))
    assert.ok(doc.content.endsWith(shared));
  assert.deepEqual(Object.keys(first.documents[0]), ['target', 'topic', 'content']);
  const bytes = snapshotBytes(first);
  assert.ok(bytes.length <= 2 * 1024 * 1024);
  const packaged = await readFile(join(repository, 'guides/plugin-guide.json'));
  assert.ok(packaged.equals(bytes), '交付快照与指南源文件不一致，请执行 npm run pack:guide');
});

test('MCP v16 分别探测五项扩展，回显示例支持单侧能力和指定提供方', async () => {
  const { documents } = await buildGuideSnapshot(repository);
  const { sdk, examples } = Object.fromEntries(documents.filter(doc => doc.target === 'frontend')
    .map(doc => [doc.topic, doc.content]));
  for (const [api, method] of [['permissions', 'request'], ['storage', 'scope'],
    ['workbench', 'registerStatusBar'], ['windows', 'list'], ['capabilities', 'provide'], ['capabilities', 'resolve']]) {
    assert.ok(sdk.includes(`context.${api}?.version === 1`), api);
    assert.ok(sdk.includes(`typeof context.${api}.${method} === 'function'`), method);
  }
  const section = examples.split('## 跨插件回显示例（SDK 0.6.0，指南 16）')[1].split('\n## ')[0];
  const code = section.match(/```js\r?\n([\s\S]*?)```/)[1] + '\nexport { provideEcho, callEcho };';
  const { provideEcho, callEcho } = await import('data:text/javascript,' + encodeURIComponent(code));
  const id = 'demo.echo';
  const signal = new AbortController().signal;
  const dispose = () => {};
  let definition;
  const provider = { capabilities: { version: 1, provide(value) { definition = value; return dispose; } } };
  assert.equal(provideEcho(provider, id), dispose);
  assert.equal(definition.id, id);
  assert.equal(definition.version, 1);
  const consumer = { capabilities: { version: 1, resolve(key, options) {
    assert.equal(key, id);
    assert.deepEqual(options, { version: 1, providerId: 'demo' });
    return { invoke(input, passed) {
      assert.equal(passed, signal);
      return definition.invoke(input, provider, passed);
    } };
  } } };
  assert.equal(await callEcho(consumer, id, 'hello', signal, 'demo'), 'hello');
  for (const capabilities of [undefined, { version: 1 }, { version: 1, resolve: () => undefined },
    { version: 2, provide: assert.fail, resolve: assert.fail }]) {
    assert.equal(provideEcho({ capabilities }, id), undefined);
    assert.equal(await callEcho({ capabilities }, id, null, signal), undefined);
  }
});

test('更新说明和快照使用相同的知识版本与兼容基线', async () => {
  const updates = await readFile(join(repository, 'docs/guide-updates.md'), 'utf8');
  const snapshot = await buildGuideSnapshot(repository);
  const example = [...updates.matchAll(/```json\r?\n([\s\S]+?)\r?\n```/gu)]
    .map(([, json]) => JSON.parse(json)).find((value) => value.documents);
  assert.ok(example, '更新说明缺少快照示例');
  for (const key of ['format_version', 'guide_version', 'compatibility_version'])
    assert.equal(example[key], snapshot[key], `更新说明中的 ${key} 与快照不一致`);
  assert.match(updates, /宿主只接受与自身兼容基线相同的快照/u);
  assert.doesNotMatch(updates, /(?:知识版本|兼容基线)[^。\n]{0,24}?(?:为|是)\s*5\b/u);
});

test('两端默认入口可发现扩展设计建议，SDK 示例和双插件验收随快照交付', async () => {
  const { documents } = await buildGuideSnapshot(repository);
  for (const [target, sample] of [['frontend', 'demo_list.labels'], ['backend', 'demo_catalog.resolve']]) {
    const topics = Object.fromEntries(documents.filter(doc => doc.target === target)
      .map(({ topic, content }) => [topic, content]));
    assert.match(topics.overview, /平台推荐让自己的插件也能被扩展/u);
    assert.ok(topics.sdk.includes(sample));
    assert.match(topics.validation, /用第二个插件验证/u);
    for (const [, topic] of topics.overview.matchAll(/"topic"\s*:\s*"([^"]+)"/gu)) {
      assert.ok(GUIDE_TOPICS.includes(topic), '总览引用了不存在的 MCP 主题 ' + topic);
    }
  }
});

test('两端指南覆盖目标平台的工具交付、干净安装、复用和授权边界', async () => {
  const { documents } = await buildGuideSnapshot(repository);
  for (const target of ['frontend', 'backend']) {
    const topics = Object.fromEntries(documents.filter((doc) => doc.target === target)
      .map(({ topic, content }) => [topic, content]));
    const checks = {
      dependencies: ['dependency_files', 'sources', 'entries', 'bindings', 'requires', 'discovery', 'requirements', 'SHA-256'],
      packaging: ['实际交付目标', 'entrypoints.any', 'win32-x64', 'plugin pack', 'plugin plan',
        'required_without_source', 'optional_without_source'],
      validation: ['无本机工具', 'DEVICEFORGE_USER_DIR', 'ZIP 导入', '市场安装', '官方 HTTPS', '任务', '终态',
        'dependencies_required', 'configuration_required', '重新检测', '重试', 'expected_revision', '零重复下载',
        '可选项', '设备授权', 'Root', '签名材料'],
    };
    for (const [topic, terms] of Object.entries(checks))
      for (const term of terms)
        assert.ok(topics[topic].includes(term), `${target}/${topic} 缺少 ${term}`);
    assert.doesNotMatch(topics.packaging, /全平台包须有匹配的全平台来源/u);
    if (target === 'frontend')
      assert.match(topics.packaging, /纯浏览器包也可以有目标平台依赖/u);
  }
});

test('对外指南覆盖两端复合身份、显式迁移和真实契约渠道，不泄露宿主本机位置', async () => {
  const snapshot = await buildGuideSnapshot(repository);
  for (const target of ['frontend', 'backend']) {
    const packaging = snapshot.documents.find((document) => document.target === target && document.topic === 'packaging').content;
    for (const term of ['components[].kind', 'component.tgz', 'migration-plan', 'confirmed:true', 'plan_digest', '不重', '0.1.1'])
      assert.ok(packaging.includes(term), `${target}/packaging 缺少 ${term}`);
  }
  const frontend = snapshot.documents.find((document) => document.target === 'frontend' && document.topic === 'packaging').content;
  assert.ok(frontend.includes('/releases/download/contracts-v0.1.1/deviceforge-contracts-0.1.1.tgz'));
  assert.ok(frontend.includes('同目标并发互斥'));
  for (const document of snapshot.documents)
    assert.doesNotMatch(document.content, /[A-Z]:[\\/](?:Rust|Users)[\\/]/u);
});

test('版本直接读取公开指南库，生成结果字节稳定且无需宿主或构建依赖', async () => {
  await fixture(async (root) => {
    const first = await writeGuideSnapshot(root);
    const firstBytes = await readFile(first.path);
    const second = await writeGuideSnapshot(root);
    assert.deepEqual(await readFile(second.path), firstBytes);
    assert.equal(first.guide_version, 7);
    assert.equal(first.compatibility_version, 7);
    assert.equal(first.bytes, firstBytes.length);
    assert.equal(first.sha256, createHash('sha256').update(firstBytes).digest('hex'));
  });
});

test('缺失来源或空白正文拒绝生成，既有生成物保持原字节', async () => {
  await fixture(async (root) => {
    const prior = await writeGuideSnapshot(root);
    const bytes = await readFile(prior.path);
    const path = join(root, 'docs/backend/validation.md');
    await unlink(path);
    await assert.rejects(writeGuideSnapshot(root), { code: 'ENOENT' });
    assert.deepEqual(await readFile(prior.path), bytes);
    await writeFile(path, ' '.repeat(500), 'utf8');
    await assert.rejects(writeGuideSnapshot(root), /100至131072/);
    assert.deepEqual(await readFile(prior.path), bytes);
  });
});

test('BOM和无效UTF-8来源拒绝进入发布快照', async () => {
  await fixture(async (root) => {
    const path = join(root, 'docs/backend/overview.md');
    await writeFile(path, '\uFEFF# 无效来源\n' + '说明。'.repeat(50), 'utf8');
    await assert.rejects(buildGuideSnapshot(root), /不含BOM的有效UTF-8/);
    await writeFile(path, Buffer.from([0xff, 0xfe, 0x61, 0x62]));
    await assert.rejects(buildGuideSnapshot(root), /不含BOM的有效UTF-8/);
  });
});

test('单篇UTF-8字节预算和前端组合后的预算均严格检查', async () => {
  await fixture(async (root) => {
    const path = join(root, 'docs/backend/sdk.md');
    await writeFile(path, '# ' + '界'.repeat(Math.ceil(MAX_DOCUMENT_BYTES / 3)), 'utf8');
    await assert.rejects(buildGuideSnapshot(root), /backend\/sdk.*100至131072/);
    await writeFile(path, '# ' + 'x'.repeat(100), 'utf8');
    await writeFile(join(root, 'docs/frontend/sdk.md'), '# ' + 'x'.repeat(MAX_DOCUMENT_BYTES - 2), 'utf8');
    await assert.rejects(buildGuideSnapshot(root), /frontend\/sdk.*100至131072/);
  });
});

test('总预算包含JSON转义和元数据，不能用十六篇各自合格绕过2MiB限制', async () => {
  await fixture(async (root) => {
    const body = '# ' + 'x'.repeat(MAX_DOCUMENT_BYTES - 2);
    const sharedBytes = Buffer.byteLength('# 共享配置') + 2;
    const combinedTail = '# 补充\n';
    for (const target of ['frontend', 'backend']) {
      for (const topic of GUIDE_TOPICS) {
        const extra = sharedBytes + (target === 'frontend' ? 2 + Buffer.byteLength(combinedTail) : 0);
        const content = topic === 'sdk' ? body.slice(0, MAX_DOCUMENT_BYTES - extra) : body;
        await writeFile(join(root, 'docs', target, `${topic}.md`), content, 'utf8');
      }
    }
    await writeFile(join(root, 'docs/frontend/composition.md'), combinedTail, 'utf8');
    await assert.rejects(buildGuideSnapshot(root), /2MiB总预算/);
  });
});
