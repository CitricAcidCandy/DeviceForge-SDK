import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { buildBrowserPlugin } from '../lib/index.js';

test('真实 TSX 构建只收集入口图，延迟模块与摘要一并提交', async t => {
  const root = await mkdtemp(join(tmpdir(), 'df-tools-index-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, 'entry.tsx'), `
    import { Button as Action, Input } from "deviceforge-host";
    throw new Error("构建不应执行源码");
    export function Panel({ user }) {
      return <section aria-label="设置">
        <label>名称<Input value={user}/></label>
        <Action data-df-control-id="file.save" title="存储" data-df-keywords="写入,保存"
          data-df-public="true"><span>保存</span></Action>
        <button onClick={() => import("./lazy")}>打开</button>
        <div data-df-search="off"><button>关闭检索</button></div>
        <label>授权<input type="password"/></label>
        <button aria-label={user} title="禁止回退"/>
        <button>{user}</button>
      </section>
    }`);
  await writeFile(join(root, 'lazy.tsx'), 'export const Menu=()=> <button role="menuitem">导出</button>');
  await writeFile(join(root, 'unused.tsx'), 'export const Other=()=> <button>未引用</button>');
  const build = () => buildBrowserPlugin({ root, entry: 'entry.tsx', outputDir: 'out' });
  const result = await build();
  assert.equal(result.tool.version, '0.1.2');
  const file = 'feature-index.json';
  const bytes = await readFile(join(result.outputDir, file));
  assert.equal(result.files.find(f => f.path === file)?.sha256, createHash('sha256').update(bytes).digest('hex'));
  assert.deepEqual(JSON.parse(bytes), { version: 1, controls: [
    { type: 'region', title: '设置' }, { type: 'input', title: '名称' },
    { type: 'button', title: '保存', id: 'file.save', keywords: ['存储', '写入'] },
    { type: 'button', title: '打开' }, { type: 'menuitem', title: '导出' },
  ] });
  await writeFile(join(root, 'entry.tsx'), 'export default {}');
  await build();
  assert.deepEqual(JSON.parse(await readFile(join(result.outputDir, file))), { version: 1, controls: [] });
});
