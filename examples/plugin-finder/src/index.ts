import featureIndex from './controls.json';
import type {
  DirectoryPlugin, HostContext, OverlayHandle, WebPlugin,
} from '@deviceforge/plugin-sdk';

function mountFinder(
  { plugins, navigation }: HostContext, target: HTMLElement, signal: AbortSignal, close: () => void,
) {
  if (plugins?.version !== 1 || navigation?.version !== 1) throw new Error('入口定位不可用');
  const doc = target.ownerDocument;
  const root = doc.createElement('section');
  Object.assign(root.style, { background: 'var(--card, Canvas)', color: 'var(--foreground, CanvasText)',
    padding: '16px', borderRadius: '14px' });
  const search = doc.createElement('input');
  search.type = 'search';
  search.dataset.dfControlId = featureIndex[0]!.id;
  search.dataset.dfTitle = featureIndex[0]!.title;
  search.style.width = '100%';
  search.placeholder = '搜索插件或入口';
  search.setAttribute('aria-label', search.placeholder);
  const status = doc.createElement('output');
  const list = doc.createElement('ul');
  list.dataset.dfSearch = 'off';
  root.append(search, status, list);
  target.append(root);

  let directory: readonly DirectoryPlugin[] = [];
  let revision = 0;
  let pending = false;
  function render() {
    list.replaceChildren();
    const term = search.value.trim().toLowerCase();
    for (const plugin of directory) {
      const identity = [plugin.name, plugin.packageId, plugin.pluginId, ...plugin.keywords,
        ...(plugin.components ?? []).map(component => component.pluginId)];
      if (!plugin.locations.length && identity.join(' ').toLowerCase().includes(term)) {
        const row = doc.createElement('li');
        row.textContent = plugin.name + (plugin.enabled === false ? ' — 已禁用' : ' — 无界面入口');
        list.append(row);
      }
      for (const location of plugin.locations) {
        const path = [plugin.name, ...location.path].join(' › ');
        const { feature } = location;
        if (![path, location.title, location.anchorId, location.description,
          location.functionId, location.logicalId, location.providerPluginId, location.targetPluginId,
          feature?.title, feature?.description,
          feature?.source, feature?.providerPluginId, feature?.targetPluginId, feature?.controlId,
          ...identity, ...(location.keywords ?? [])]
          .join(' ').toLowerCase().includes(term)) continue;
        const row = doc.createElement('li');
        const button = doc.createElement('button');
        button.type = 'button';
        button.disabled = plugin.enabled === false || !location.available;
        button.textContent = feature ? path + ' → ' + feature.targetPluginId : path;
        row.append(button);
        if (button.disabled) {
          row.append(' — ', location.reason || location.requirements.join('、') || '暂不可用');
        }
        button.onclick = async () => {
          if (pending || signal.aborted) return;
          pending = true;
          try {
            const result = await navigation!.reveal({
              pluginId: location.pluginId ?? location.feature?.providerPluginId ?? plugin.pluginId, locationId: location.locationId,
              highlight: true, animation: 'pulse', signal,
            });
            if (signal.aborted) return;
            if (result.ok) close();
            else status.textContent = [result.code, ...(result.candidates ?? [])].join(' ');
          } catch {
            if (!signal.aborted) status.textContent = '定位失败，请重试';
          } finally {
            pending = false;
          }
        };
        list.append(row);
      }
    }
    status.textContent = list.childElementCount ? '' : '没有匹配的入口';
  }

  async function refresh() {
    const current = ++revision;
    try {
      const next = await plugins!.list();
      if (signal.aborted || revision !== current) return;
      directory = next;
      render();
    } catch {
      if (!signal.aborted && revision === current) status.textContent = '目录读取失败';
    }
  }
  search.oninput = render;
  const unsubscribe = plugins.subscribe(refresh);
  void refresh();
  search.focus();
  return () => {
    revision++;
    root.remove();
    return unsubscribe();
  };
}

export default function createPlugin({ id, version }: { id: string; version: string }): WebPlugin {
  let show: (() => Promise<string>) | undefined;
  return {
    id, version, apiVersion: 2, panels: [], featureIndex,
    contributions: { commands: [{
      id: id + '.open', title: '搜索插件入口',
      async execute() {
        return { data: { result: show ? await show() : 'unavailable' }, logId: null };
      },
    }] },
    async activate(context) {
      const { overlays, plugins, navigation, shortcuts } = context;
      let disposed = false;
      let overlay: OverlayHandle | undefined;
      let opening = false;
      const open = async () => {
        if (disposed) return 'plugin_unloaded';
        if (overlays?.version !== 1 || plugins?.version !== 1 || navigation?.version !== 1)
          return 'unavailable';
        if (opening || (overlay && !overlay.signal.aborted)) return 'already_open';
        opening = true;
        try {
          overlay = await overlays.open({
            id: id + '.finder', label: '插件入口', placement: 'top-center', width: 520,
            backdrop: 'dim', closeOnEscape: true, closeOnOutsideClick: true,
            mount: (target, signal, close) => mountFinder(context, target, signal, close),
          });
          if (disposed) await overlay.close();
          return overlay.signal.aborted ? 'closed' : 'opened';
        } finally {
          opening = false;
        }
      };
      show = open;
      context.onDispose(() => {
        show = undefined;
        disposed = true;
        if (overlay && !overlay.signal.aborted) return overlay.close();
      });
      if (shortcuts?.version === 1) {
        const shortcut = shortcuts.register({
          id: id + '.search', keys: 'Mod+K', preventDefault: true,
          allowInInput: false, allowInModal: false,
          handler: async () => { await open(); },
        });
        context.onDispose(shortcut.dispose);
      }
    },
  };
}
