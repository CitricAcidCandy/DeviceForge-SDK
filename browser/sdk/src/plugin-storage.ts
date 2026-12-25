import type { JsonValue } from './models.ts';

export type PluginStorageScope = 'global' | 'workspace' | 'device' | 'session';

/** 单个作用域的明文快照。标识仅用于防止误导入，不证明来源可信。 */
export interface PluginStorageSnapshot {
  readonly format: 1;
  readonly pluginId: string;
  readonly scope: PluginStorageScope;
  readonly scopeId: string | null;
  readonly schemaVersion: number;
  readonly entries: Record<string, JsonValue>;
}

export interface PluginStorageArea {
  /** 不存在返回 undefined，区别于已存的 null。返回值与存储相互独立。 */
  get(key: string): Promise<JsonValue | undefined>;
  /** 仅接受普通 JSON 数据；键长 1–256，不允许空白键、控制字符及原型相关保留名。 */
  set(key: string, value: JsonValue): Promise<void>;
  delete(key: string): Promise<boolean>;
  keys(): Promise<string[]>;
  /** 仅清空所选作用域，包括迁移版本。插件卸载不会自动调用此方法。 */
  clear(): Promise<void>;
  /** 插件逻辑用量（UTF-8 字节），所有持久作用域共享 5 MiB，页面会话独享 1 MiB。 */
  usage(): Promise<{ usedBytes: number; quotaBytes: number }>;
  /** 提交后通知重新读取，不传输值；持久作用域支持同源跨标签通知。返回取消监听函数。 */
  subscribe(listener: () => void): () => void;
  exportData(): Promise<PluginStorageSnapshot>;
  /** 校验格式、插件、作用域和版本，原子替换当前作用域；不允许降级。 */
  importData(snapshot: unknown): Promise<void>;
  /** 从当前版本（初始为 0）原子迁移。仅升版时执行同步纯函数并返回 true，抛错回滚。 */
  migrate(targetVersion: number, transform: (
    entries: Record<string, JsonValue>, fromVersion: number,
  ) => Record<string, JsonValue>): Promise<boolean>;
}

/**
 * 同源本地偏好数据，不加密，不是机密存储或同源脚本间的安全边界。不要保存凭据。
 * 默认 global；持久数据使用 IndexedDB，不可用时拒绝操作，不静默降级。
 * session 仅在本页面内存中，卸载重载保留，刷新或关闭页面即丢弃。
 * 宿主取消插件生命周期时释放订阅并停止访问，不清除数据。
 */
export interface PluginStorage extends PluginStorageArea {
  readonly version: 1;
  scope(kind: 'global' | 'session'): PluginStorageArea;
  /** 由调用方明确传入工作区或设备的稳定标识，不随当前选择变化。 */
  scope(kind: 'workspace' | 'device', id: string): PluginStorageArea;
}
