const id = 'demo_device_profiles';
const mappingId = 'demo_package_mapping';

function editor(target, { value, onChange, signal }) {
  if (signal.aborted) return;
  const draft = structuredClone(value ?? {});
  const table = target.ownerDocument.createElement('table');
  const cleanup = new AbortController();
  for (const row of draft.profiles ?? []) {
    const tr = table.insertRow();
    tr.insertCell().textContent = row.serial;
    const input = target.ownerDocument.createElement('input');
    input.setAttribute('aria-label', row.serial + ' 名称');
    input.value = row.label;
    input.addEventListener('input', () => {
      row.label = input.value;
      onChange(structuredClone(draft));
    }, { signal: cleanup.signal });
    tr.insertCell().append(input);
  }
  target.append(table);
  function dispose() {
    cleanup.abort();
    table.remove();
    signal.removeEventListener('abort', dispose);
  }
  signal.addEventListener('abort', dispose, { once: true });
  return dispose;
}

// 供业务界面绑定；不保存发布令牌，也不将个人生效值反写市场。
export function connect(api) {
  const state = {};
  function update(value, snapshot) {
    state.profiles = value?.profiles ?? [{ serial: 'demo-01', label: '模拟设备' }];
    state.tabVisible = value?.tabVisible ?? true;
    state.version = snapshot?.version;
  }
  function updatePackages(value) {
    state.packages = value?.packages ?? { 'org.example.demo': '模拟应用' };
  }
  update(api.get(id), api.getSnapshot(id));
  updatePackages(api.get(mappingId));
  const releases = [api.registerEditor(id, editor), api.subscribe(id, update),
    api.subscribe(mappingId, updatePackages)];
  return {
    state,
    setVisible: tabVisible => api.setPersonalOverride(id, { tabVisible }),
    reset: () => api.clearPersonalOverride(id),
    refresh: signal => api.refresh(id, { signal }),
    // base 为编辑开始时 fetchVersion 的结果，不能在提交前偷偷替换基线。
    async publish({ source, token, version, base, draft }, signal) {
      if (base.entry.id !== id || base.entry.source && base.entry.source !== source)
        throw new Error('发布基线与目标不一致');
      try {
        const entry = await api.publish({
          source, token, id, version, expectedRevision: base.entry.details.revision,
          schemaVersion: base.entry.details.schema_version, schema: base.entry.details.schema,
          name: '模拟设备资料', appliesTo: ['deviceforge'], content: { ...base.content, profiles: draft.profiles },
        }, signal);
        return { entry };
      } catch (error) {
        if (error.code !== 'conflict' && error.status !== 409) throw error;
        return { conflict: true, base: base.content, draft, remote: error.conflict };
      }
    },
    async dispose() {
      for (const release of releases.splice(0).reverse()) await release();
    },
  };
}

let session;
export default {
  id: 'sdk_shared_profiles.browser', version: '1.0.0', apiVersion: 2, panels: [],
  async activate(context) {
    if (context.sharedConfigs) session = connect(context.sharedConfigs);
  },
  async deactivate() {
    await session?.dispose();
    session = undefined;
  },
};
