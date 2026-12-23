import type { Dispose, JsonValue } from './models.js';

/** 旧画面工具引用。新宿主将其映射到画面插件定义的同版本扩展面。 */
export const HOST_DEVICE_CANVAS_SURFACE = Object.freeze({
  id: 'host.device-canvas',
  version: '1',
});

/** 新增可选能力必须先由宿主在此目录中公布，插件再按功能标识提交。 */
export const SURFACE_FEATURES = Object.freeze({
  conditions: 'surface.conditions@1',
  dedupe: 'surface.dedupe@1',
  contentFit: 'surface.presentation.content-fit@1',
  floating: 'surface.presentation.floating@1',
  owner: 'surface.owner@1',
  layouts: 'surface.layouts@1',
});

export type SurfaceFeature = (typeof SURFACE_FEATURES)[keyof typeof SURFACE_FEATURES];

export interface SurfaceRef {
  readonly id: string;
  readonly version: string;
}

export type SurfaceContributionKind = 'action' | 'view';
export type SurfaceLayout = 'toolbar' | 'menu' | 'inline' | 'tabs' | 'overlay';
export type SurfaceState = 'active' | 'waiting' | 'version_mismatch' | 'invalid' | 'unavailable' | 'suppressed';
export type SurfaceReason =
  | 'point_missing'
  | 'owner_inactive'
  | 'version_mismatch'
  | 'kind_not_accepted'
  | 'feature_unavailable'
  | 'data_invalid'
  | 'context_invalid'
  | 'action_missing'
  | 'view_missing'
  | 'condition_false'
  | 'duplicate_suppressed'
  | null;

export interface SurfaceRequirement {
  readonly kind: 'capability' | 'permission';
  readonly id: string;
  readonly description?: string;
}

export interface SurfaceAcceptedContribution {
  readonly kind: SurfaceContributionKind;
  readonly dataSchema: JsonValue;
}

export interface SurfaceDefinition extends SurfaceRef {
  readonly title: string;
  readonly description?: string;
  readonly accepts: readonly SurfaceAcceptedContribution[];
  readonly contextSchema: JsonValue;
  readonly features?: readonly SurfaceFeature[];
  readonly requirements?: readonly SurfaceRequirement[];
}

export interface SurfaceProvider {
  readonly pluginId: string;
  readonly generation: number;
}

export interface SurfaceDefinitionInfo extends SurfaceRef {
  readonly title: string;
  readonly description: string | null;
  readonly accepts: readonly SurfaceAcceptedContribution[];
  readonly contextSchema: JsonValue;
  readonly features: readonly SurfaceFeature[];
  readonly requirements: readonly SurfaceRequirement[];
  readonly provider: SurfaceProvider;
  readonly available: boolean;
  readonly reason: SurfaceReason;
}

export interface SurfaceSize {
  readonly width: number;
  readonly height: number;
}

export interface SurfacePresentation {
  readonly mode?: 'floating';
  readonly suggestedSize?: SurfaceSize;
  readonly minimumSize?: SurfaceSize;
  readonly maximumSize?: SurfaceSize;
  readonly resizable?: boolean;
  readonly fit?: 'content' | 'scroll' | 'fill';
}

/** 路径是相对 {context,data} 的 JSON Pointer；多个运算符按 AND 组合。 */
export interface SurfaceCondition {
  readonly path: string;
  readonly exists?: boolean;
  readonly equals?: JsonValue;
  readonly notEquals?: JsonValue;
  readonly includes?: JsonValue;
}

export interface SurfaceActionInput {
  readonly surface: SurfaceRef;
  readonly contributionId: string;
  readonly context: JsonValue;
  readonly data: JsonValue;
}

export interface SurfaceViewTarget {
  readonly surface: SurfaceRef;
  readonly contributionId: string;
  readonly context: JsonValue;
  readonly data: JsonValue;
}

export interface SurfaceContributionBase {
  readonly id: string;
  readonly surface: SurfaceRef;
  readonly title: string;
  readonly description?: string;
  readonly icon?: string;
  readonly order?: number;
  /** 同键贡献互相替代；没有键的不同工具即使同名也不会合并。 */
  readonly key?: string;
  readonly priority?: number;
  readonly data: JsonValue;
  readonly when?: readonly SurfaceCondition[];
  readonly presentation?: SurfacePresentation;
}

export interface SurfaceActionContribution extends SurfaceContributionBase {
  readonly kind: 'action';
  readonly run: (input: SurfaceActionInput, signal: AbortSignal) => void | JsonValue | Promise<void | JsonValue>;
}

export interface SurfaceViewContribution extends SurfaceContributionBase {
  readonly kind: 'view';
  readonly view: { readonly pluginId: string; readonly viewId: string };
  /** 省略时目标为 SurfaceViewTarget；旧接口适配器可用它保留原目标的精确形状。 */
  readonly target?: (input: SurfaceActionInput) => JsonValue;
}

export type SurfaceContribution = SurfaceActionContribution | SurfaceViewContribution;

export interface SurfaceContributionInfo {
  readonly id: string;
  readonly surface: SurfaceRef;
  readonly title: string;
  readonly description: string | null;
  readonly icon: string | null;
  readonly kind: SurfaceContributionKind;
  readonly order: number;
  readonly key: string | null;
  readonly priority: number;
  readonly data: JsonValue;
  readonly when: readonly SurfaceCondition[];
  readonly presentation: SurfacePresentation | null;
  readonly provider: SurfaceProvider;
  readonly state: SurfaceState;
  readonly reason: SurfaceReason;
}

export interface SurfaceCatalog {
  /** 当前挂载点逐个解析后的状态，不包含业务上下文和视图目标。 */
  readonly presentations?: readonly {
    readonly surface: SurfaceRef;
    readonly layout: SurfaceLayout;
    readonly presenter: SurfaceProvider;
    readonly entries: readonly Pick<SurfaceContributionInfo, 'id' | 'state' | 'reason'>[];
  }[];
  readonly definitions: readonly SurfaceDefinitionInfo[];
  readonly contributions: readonly SurfaceContributionInfo[];
}

export interface SurfaceContributionHandle {
  update(input: SurfaceContribution): void;
  readonly dispose: Dispose;
}

export interface SurfaceDefinitionHandle {
  readonly ref: SurfaceRef;
  readonly dispose: Dispose;
}

export interface SurfacePresentationOptions {
  /** 默认 toolbar。inline、tabs、overlay 仅用于只接受 view 的扩展面。 */
  readonly layout?: SurfaceLayout;
  readonly anchor: HTMLElement;
  readonly context: JsonValue;
  readonly signal: AbortSignal;
  /** 扩展面宿主不会将这些区域置于浮窗下方。 */
  readonly protectedRegions?: readonly HTMLElement[];
  /** 浮窗活动范围；省略时使用最近的产品工作区，找不到则用视口。 */
  readonly bounds?: HTMLElement;
}

export interface SurfacePresentationHandle {
  updateContext(context: JsonValue): void;
  refresh(): void;
  readonly dispose: Dispose;
}

/**
 * 宿主扩展面。目录与列表是稳定的发现入口；present 由宿主拥有工具栏、浮窗外框、布局与清理。
 * 能力缺失时整个入口可省略，调用方保留原界面；不要用空实现冒充可用。
 */
export interface SurfaceAccess {
  readonly version: 1;
  readonly features: readonly SurfaceFeature[];
  catalog(): SurfaceCatalog;
  /** 省略 context 时只核对注册与数据契约；传入时同时解析条件、视图可用性和同键回落。 */
  list(surface: SurfaceRef, context?: JsonValue): readonly SurfaceContributionInfo[];
  contribute(input: SurfaceContribution): SurfaceContributionHandle;
  /** 仅当 features 包含 surface.owner@1 时提供。 */
  readonly define?: (definition: SurfaceDefinition) => SurfaceDefinitionHandle;
  present(surface: SurfaceRef, options: SurfacePresentationOptions): SurfacePresentationHandle;
  subscribe(listener: () => void): Dispose;
}
