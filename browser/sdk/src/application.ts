import type { Dispose } from './models.ts';

/** 应用窗口内的逻辑按键。未送达页面的组合键无法证明已被浏览器拦截。 */
export interface ShortcutStatus {
  readonly state: 'active' | 'conflict' | 'unsupported' | 'not_cancelable';
  readonly keys: string;
  readonly winner?: string;
  readonly delivery: 'unverified' | 'received';
}
export interface ShortcutRegistration {
  readonly id: string;
  readonly keys: string;
  readonly priority?: number;
  readonly preventDefault?: boolean;
  readonly allowInInput?: boolean;
  readonly allowInModal?: boolean;
  readonly handler: () => void | Promise<void>;
}
export interface ShortcutHandle {
  status(): ShortcutStatus;
  subscribe(listener: (status: ShortcutStatus) => void): Dispose;
  readonly dispose: Dispose;
}
export interface ShortcutAccess {
  readonly version: 1;
  register(input: ShortcutRegistration): ShortcutHandle;
  list(): readonly ShortcutStatus[];
}
export interface OverlayOptions {
  readonly id: string;
  readonly label: string;
  readonly placement?: 'center' | 'top-center';
  readonly width?: number;
  readonly backdrop?: 'blur' | 'dim' | 'none';
  readonly closeOnEscape?: boolean;
  readonly closeOnOutsideClick?: boolean;
  /** 只在分配的 target 内渲染，返回本次挂载的清理函数。 */
  readonly mount: (target: HTMLElement, signal: AbortSignal, close: () => void) => Dispose | Promise<Dispose>;
}
export interface OverlayHandle {
  readonly close: Dispose;
  readonly signal: AbortSignal;
}
export interface OverlayAccess {
  readonly anchorVersion?: 1;
  /** 仅接受当前作用域创建的已授权会话，不接收 DOM 或业务选择器。 */
  anchor?(session: LocationSession, options: LocationOverlayOptions): Promise<LocationOverlayHandle>;
  readonly version: 1;
  open(input: OverlayOptions): Promise<OverlayHandle>;
}

export interface PluginLocation {
  readonly source?: 'automatic' | 'static' | 'registered' | 'feature' | 'entry';
  readonly functionId?: string;
  readonly logicalId?: string;
  readonly description?: string;
  readonly viewId?: string;
  readonly packageId?: string;
  readonly providerPluginId?: string;
  readonly targetPluginId?: string;
  readonly priority?: number;
  readonly mounted?: boolean;
  readonly precise?: boolean;
  readonly autoExpand?: boolean;
  readonly confidence?: 'high' | 'medium' | 'low';
  readonly anchorId?: string;
  readonly feature?: {
    readonly source?: 'point' | 'operation' | 'declared';
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly providerPluginId: string;
    readonly targetPluginId: string;
    readonly controlId: string;
    readonly targetLocationId?: string;
  };
  readonly pluginId?: string;
  readonly pageId?: string;
  readonly keywords?: readonly string[];
  readonly controlType?: string;
  readonly locationId: string;
  readonly title: string;
  readonly path: readonly string[];
  readonly surface: string;
  readonly available: boolean;
  readonly reason: string | null;
  readonly requirements: readonly string[];
}
export interface DirectoryPlugin {
  readonly packageId?: string;
  readonly components?: readonly { readonly kind: 'server' | 'browser'; readonly pluginId: string }[];
  readonly pluginId: string;
  readonly name: string;
  readonly description: string;
  readonly icon: string | null;
  readonly version: string;
  readonly enabled: boolean | null;
  readonly status: string;
  readonly keywords: readonly string[];
  readonly category: string | null;
  readonly locations: readonly PluginLocation[];
}
export interface PluginDirectoryAccess {
  readonly persistentIndex?: 1;
  /** 仅重建调用插件自己的索引。 */
  rebuildIndex?(): Promise<boolean>;
  readonly featureIndex?: 1;
  readonly version: 1;
  list(): Promise<readonly DirectoryPlugin[]>;
  subscribe(listener: () => void): Dispose;
}

export type HighlightAnimation = 'pulse' | 'shake' | 'outline';
export interface RevealRequest {
  readonly pluginId: string;
  readonly locationId?: string;
  readonly highlight?: boolean;
  readonly animation?: HighlightAnimation;
  readonly signal?: AbortSignal;
}
export interface RevealResult {
  readonly steps?: readonly string[];
  readonly feature?: PluginLocation['feature'];
  readonly targetType?: string;
  readonly path?: readonly string[];
  readonly mounted?: boolean;
  readonly highlightState?: 'disabled' | 'pending' | 'playing' | 'finished' | 'cancelled' | 'lost';
  readonly ok: boolean;
  /** 无效功能链接返回 invalid_link。 */
  readonly code: string;
  readonly locationId?: string;
  readonly candidates?: readonly string[];
}
export interface PresentationRequest {
  readonly pluginId: string;
  readonly locationId: string;
  readonly surface: string;
  readonly entryId: string;
  readonly route?: string;
}
/** 静态位置元数据；id 对应 data-df-control-id，也可按同视图唯一标题与类型匹配。 */
export interface StaticControl {
  readonly id: string;
  readonly title: string;
  readonly type: string;
  readonly viewId?: string;
  readonly pageId?: string;
  readonly description?: string;
  readonly group?: string;
  readonly keywords?: readonly string[];
  readonly priority?: number;
  readonly publicAnchor?: boolean;
}

/** Declare during activation, before lazy rendering. Never execute the control's action in present. */
export interface ControlRegistration {
  readonly description?: string;
  readonly priority?: number;
  readonly searchable?: boolean;
  readonly publicAnchor?: boolean;
  /** 仅 publicAnchor 为 true 时声明；point 必须指定精确版本，operation 仅匹配元数据。 */
  readonly sources?: readonly {
    readonly kind: 'point' | 'operation';
    readonly id: string;
    readonly version?: string;
    readonly title: string;
    readonly keywords?: readonly string[];
  }[];
  readonly availability?: () => { available: boolean; reason?: string };
  readonly id: string;
  readonly title: string;
  readonly type: string;
  readonly keywords?: readonly string[];
  /** Ancestors only; the host appends title. */
  readonly path?: readonly string[];
  readonly pageId?: string;
  /** Existing location owned by this plugin. */
  readonly parentLocationId?: string;
  readonly requirements?: readonly string[];
  readonly available?: boolean;
  readonly reason?: string;
  readonly present?: (signal: AbortSignal) => void | Promise<void>;
}
export interface ControlHandle {
  readonly locationId: string;
  readonly dispose: Dispose;
}
export type * from './location.ts';
import type { LocationAccess, LocationSession, LocationOverlayOptions, LocationOverlayHandle } from './location.ts';
export interface NavigationAccess extends LocationAccess {
  readonly featureLinks?: 1;
  /** 功能链接仅用于定位，不执行业务动作。 */
  createLink?(target: { pluginId: string; locationId: string }): Promise<string | null>;
  revealLink?(url: string, options?: {
    highlight?: boolean;
    animation?: HighlightAnimation;
    signal?: AbortSignal;
  }): Promise<RevealResult>;
  registerFeature?(input: {
    id: string;
    title: string;
    description?: string;
    keywords?: readonly string[];
    targets: readonly { pluginId: string; controlId: string }[];
  }): Dispose;
  invalidateControls?(): void;
  registerControl?(input: ControlRegistration): ControlHandle;
  bindControl?(target: HTMLElement, id: string): Dispose;
  readonly version: 1;
  reveal(input: RevealRequest): Promise<RevealResult>;
  /** 容器所有者绑定自己呈现的入口；调用方不能读取其他插件的节点。 */
  bind(target: HTMLElement, locationId: string, pluginId?: string): Dispose;
  /** 仅平台兼容适配器提供。将旧入口指向自己代呈现的入口，不复制目录记录。 */
  readonly alias?: (source: { pluginId: string; locationId: string }, renderedLocationId: string) => Dispose;
  /** 仅用于展开容器或选择页面，不可执行目标业务操作。 */
  registerPresenter(present: (request: PresentationRequest, signal: AbortSignal) => void | Promise<void>): Dispose;
}
