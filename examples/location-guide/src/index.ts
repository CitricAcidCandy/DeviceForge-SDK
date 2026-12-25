import type { HostContext, LocationSession, WebPlugin } from '@deviceforge/plugin-sdk';

type Target = { pluginId: string; locationId: string };

// 最小调用：目标可来自 plugins.list()，不要求被定位插件注册或升级。
export async function locateOnce(context: HostContext, target: Target) {
  const nav = context.navigation;
  if (!nav) throw new Error('navigation_unavailable');
  if (nav.sessionVersion !== 1 || typeof nav.locate !== 'function') {
    const result = await nav.reveal({ ...target, animation: 'shake' });
    if (!result.ok) throw new Error(result.code);
    return;
  }
  const session = await nav.locate(target);
  try {
    await session.highlight({ borderWidth: 4, color: 'var(--ring)', glow: true,
      animation: [{ type: 'scale', scale: 1.15 }, { type: 'shake' }, { type: 'breathe', iterations: 'infinite' }],
      until: 'pointerenter' });
    return session;
  } catch (error) { await session.dispose(); throw error; }
}

// 高级示例：业务步骤由插件决定；真实用户聚焦后才继续，绝不模拟点击或填表。
async function guide(context: HostContext, steps: Target[]) {
  for (const [index, step] of steps.entries()) {
    const session = await locateOnce(context, step);
    if (!session || !session.authorized) return;
    try {
      await session.update({ ...(context.navigation?.visualVersion === 1 && { spotlight: { blur: 2 } }), gradient: ['var(--ring)', 'var(--info)'], magnify: { mode: 'region', scale: 1.05 }, until: 'manual' });
      const confirmed = waitForFocus(session);
      await session.overlay({ side: 'top', avoid: true, mount(root) {
        root.textContent = `${index + 1} / ${steps.length}　请将焦点移入描边区域`;
        Object.assign(root.style, { background: 'var(--popover)', color: 'var(--foreground)',
          padding: '8px 12px', border: '1px solid var(--border)', borderRadius: '12px', cornerShape: 'squircle' });
      } });
      if (!await confirmed) return;
    } finally { await session.dispose(); }
  }
}
function waitForFocus(session: LocationSession) {
  return new Promise<boolean>(resolve => {
    const cancel = () => resolve(false);
    session.signal.addEventListener('abort', cancel, { once: true });
    session.on('focus', () => resolve(true));
    if (session.signal.aborted) cancel();
  });
}

export default function createPlugin({ id, version }: { id: string; version: string }): WebPlugin {
  return { id, version, apiVersion: 2, panels: [{ id: id + '.intro', title: '定位引导', async mount(root, context) {
    const nav = context.navigation;
    const scope = root.ownerDocument.createElement('section');
    scope.textContent = 'Alt+Shift+L 开始，Tab 移动焦点，Esc 退出';
    const status = root.ownerDocument.createElement('output');
    root.append(scope);
    const steps: Target[] = [];
    for (const [key, label] of [['first', '第一步'], ['second', '第二步']] as const) {
      const item = root.ownerDocument.createElement('div');
      item.tabIndex = 0;
      item.textContent = label;
      item.style.cssText = 'color:var(--foreground);background:var(--card);padding:12px;margin:16px;border-radius:12px;corner-shape:squircle';
      scope.append(item);
      if (nav?.registerControl && nav.bindControl) {
        const handle = nav.registerControl({ id: key, title: label, type: 'region' });
        nav.bindControl(item, key);
        steps.push({ pluginId: id, locationId: handle.locationId });
      }
    }
    scope.append(status);
    let running = false;
    const store = context.storage;
    const bar = context.workbench?.version === 1 ? context.workbench.registerStatusBar({ id: 'guide-count', label: '引导示例' }) : undefined;
    async function startGuide() {
      if (running || !steps.length) return;
      running = true;
      try {
        status.textContent = '';
        if (store?.version === 1 && bar) {
          try {
            const old = await store.get('runs');
            const count = typeof old === 'number' ? old + 1 : 1;
            await store.set('runs', count);
            bar.update({ label: `引导 · ${count}` });
          } catch { /* 存储不可用不影响引导 */ }
        }
        if (scope.isConnected) await guide(context, steps);
      } catch (error) { status.textContent = (error as { code?: string }).code ?? '定位已结束'; }
      finally { running = false; }
    }
    if (!steps.length) status.textContent = '当前宿主缺少控件定位能力';
    else {
      if (context.workbench?.version === 1) context.workbench.registerContextMenu({ id: 'guide-open', label: '开始定位引导', handler: startGuide });
      context.shortcuts?.register({ id: id + '.guide', keys: 'Alt+Shift+L', preventDefault: true, handler: startGuide });
    }
    return () => scope.remove();
  } }] };
}
