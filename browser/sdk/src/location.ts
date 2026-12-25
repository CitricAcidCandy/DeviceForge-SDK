import type { Dispose } from './models.ts';
import type { RevealRequest } from './application.ts';

/** 坐标单位均为当前文档布局视口 CSS px，不提供屏幕绝对位置。 */
export interface TargetRect { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
export interface TargetGeometry extends TargetRect {
  readonly visibleRect: TargetRect;
  readonly mounted: boolean;
  readonly inViewport: boolean;
  /** 可见区域中心点的命中测试，不代表整块面积的遮挡比例。 */
  readonly occluded: boolean;
  readonly window: 'current';
  readonly coordinateSpace: 'viewport-css-px';
  readonly scale: number;
  readonly devicePixelRatio: number;
}
export type LocationEvent = 'move' | 'resize' | 'scroll' | 'visible' | 'pointerenter' | 'pointerleave' |
  'focus' | 'click' | 'lost' | 'remount';
export type LocationErrorCode = 'invalid_options' | 'session_disposed' | 'permission_denied' | 'limit_exceeded' |
  'cancelled' | 'plugin_unloaded' | 'plugin_not_found' | 'plugin_disabled' | 'location_not_found' | 'multiple_locations' |
  'manual_required' | 'not_mounted' | 'disabled' | 'timeout' | 'unavailable' | 'missing_context';
export interface LocationError extends Error { readonly code: LocationErrorCode | (string & {}) }
export interface HighlightFrame {
  readonly x?: number; readonly y?: number; readonly scale?: number; readonly opacity?: number; readonly offset?: number;
}
export interface HighlightStep {
  readonly type: 'pulse' | 'shake' | 'bounce' | 'breathe' | 'scale' | 'ripple' | 'custom';
  readonly frames?: readonly HighlightFrame[];
  readonly scale?: number;
  readonly duration?: number;
  readonly iterations?: number | 'infinite';
  readonly easing?: string;
  /** 与前一步同时开始，默认顺序执行。 */
  readonly parallel?: boolean;
}
/** 仅视觉修饰；颜色规则同 HighlightOptions.color，不接受 CSS 片段。 */
export interface HighlightLight {
  readonly color?: string;
  /** CSS px，0–48。 */
  readonly blur: number;
  /** CSS px，0–16。 */
  readonly spread?: number;
  readonly opacity?: number;
  readonly inset?: boolean;
}
export interface HighlightSpotlight {
  /** 默认跟随宿主 --overlay；opacity 仅衰减遮罩颜色，不影响虚化。 */
  readonly color?: string;
  readonly opacity?: number;
  /** 非目标虚化半径，0–12 CSS px，默认 0。 */
  readonly blur?: number;
  /** 各目标可见区域外的留白，0–32 CSS px，默认跟随高亮 padding。 */
  readonly padding?: number;
}
export interface HighlightOptions {
  /** true 使用主题遮罩；不拦截输入。 */
  readonly spotlight?: boolean | HighlightSpotlight;
  /** 最多 4 层静态光晕，可与 glow、shadow、gradient 和动画同时使用。 */
  readonly lights?: readonly HighlightLight[];
  /** 最多 5 个同插件辅助定位 ID。需宿主支持及独立授权；仅绘制，不导航、不放大、不提供几何或事件。传 [] 清空。 */
  readonly additionalLocationIds?: readonly string[];
  /** 十六进制颜色或宿主公开 CSS 变量，如 var(--ring)。 */
  readonly color?: string;
  readonly borderWidth?: number;
  readonly radius?: number;
  readonly padding?: number;
  readonly inset?: number;
  readonly opacity?: number;
  readonly glow?: boolean | number;
  readonly shadow?: { readonly x: number; readonly y: number; readonly blur: number; readonly color: string };
  readonly gradient?: readonly string[];
  readonly animation?: readonly HighlightStep[];
  readonly until?: 'pointerenter' | 'click' | 'focus' | 'manual';
  /** 可与 until 同用，先到者结束；不传不计时。 */
  readonly duration?: number;
  /** 1–2 倍，非交互。control/lens 仅重绘已授权的简单矢量图标；不安全或不可见时退回 region 轮廓。 */
  readonly magnify?: { readonly mode: 'region' | 'control' | 'lens'; readonly scale: number };
}
export interface LocationOverlayOptions {
  readonly side?: 'top' | 'right' | 'bottom' | 'left' | 'center' | 'viewport';
  readonly offset?: { readonly x: number; readonly y: number };
  readonly width?: number; readonly height?: number; readonly level?: number;
  readonly avoid?: boolean; readonly interactive?: boolean;
  mount(root: HTMLElement, signal: AbortSignal, close: () => void): void | (() => void) | Promise<void | (() => void)>;
}
export interface LocationOverlayHandle { close(): void; readonly signal: AbortSignal }
export interface LocationSession {
  readonly signal: AbortSignal;
  readonly authorized: boolean;
  highlight(options?: HighlightOptions): Promise<void>;
  update(options: Partial<HighlightOptions>): Promise<void>;
  replay(): Promise<void>;
  stop(): Promise<void>;
  dispose(): Promise<void>;
  geometry(): TargetGeometry;
  on(type: LocationEvent, listener: (geometry: TargetGeometry) => void): Dispose;
  overlay(options: LocationOverlayOptions): Promise<LocationOverlayHandle>;
}
export interface LocationAccess {
  readonly sessionVersion?: 1;
  /** 支持聚光灯、组合光效和辅助目标视觉引导；不代表对任何目标已有授权。 */
  readonly visualVersion?: 1;
  locate?(request: Pick<RevealRequest, 'pluginId' | 'locationId' | 'signal'>): Promise<LocationSession>;
  /** 仅目标所有者可授权特定调用方读取本插件的一个公开锚点。释放或卸载即撤销。 */
  grantTarget?(locationId: string, consumerPluginId: string): Dispose;
}
