import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repository = fileURLToPath(new URL('../../', import.meta.url));

test('画布工具公开类型覆盖版本点、两种动作和独立连接快照', async () => {
  const source = await readFile(join(repository, 'browser/sdk/src/canvas-tools.ts'), 'utf8');
  for (const required of [
    "deviceforge_devices.canvas-tools",
    "version: '1'",
    "'bolt' | 'terminal' | 'search' | 'crosshair' | 'list' | 'wrench'",
    "'visible' | 'online' | 'input' | 'streaming'",
    "kind: 'command'",
    "kind: 'view'",
    'DeviceCanvasSnapshot',
    'export type DeviceCanvasToolInvocation = DeviceCanvasSnapshot;',
    'current(): DeviceCanvasSnapshot | null',
    'connect: (canvas: DeviceCanvasAccess) => Dispose | void',
  ]) assert.ok(source.includes(required), '缺少 ' + required);
  const workspaceSource = await readFile(join(repository, 'browser/sdk/src/workspace.ts'), 'utf8');
  assert.ok(workspaceSource.includes('readonly transient?: boolean;'), 'WorkspaceInstanceInput 缺少 transient');
});

test('最小示例同时登记无副作用命令和搜索视图，未打入 SDK 运行时依赖', async () => {
  const source = await readFile(join(repository, 'examples/canvas-tools/src/index.ts'), 'utf8');
  assert.match(source, /kind: 'command'/u);
  assert.match(source, /kind: 'view'/u);
  assert.match(source, /async mount\(target, _host, instance\)/u);
  assert.match(source, /type \{[\s\S]*DeviceCanvasToolContribution/u);
  assert.doesNotMatch(source, /import \{[^}]*DEVICE_CANVAS_TOOLS_POINT/u);
  assert.match(source, /ui\.register\(\{ views:/u);
});
