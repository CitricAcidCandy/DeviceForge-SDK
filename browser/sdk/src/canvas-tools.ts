import type { DeviceRef } from './devices.ts';
import type { Dispose } from './models.ts';
import type { PointContribution, PointMode, PointRef } from './points.ts';

/** 设备工作台画布工具扩展点。宿主使用精确版本消费。 */
export const DEVICE_CANVAS_TOOLS_POINT: PointRef = Object.freeze({
  id: 'deviceforge_devices.canvas-tools',
  version: '1',
});

export type DeviceCanvasToolIcon =
  | 'bolt' | 'terminal' | 'search' | 'crosshair' | 'list' | 'wrench';
export type DeviceCanvasToolWhen = 'visible' | 'online' | 'input' | 'streaming';

export interface DeviceCanvasToolCapability {
  readonly id: string;
  readonly version: number;
}

export interface DeviceCanvasToolCommonData {
  readonly title: string;
  readonly icon: DeviceCanvasToolIcon;
  readonly when: DeviceCanvasToolWhen;
  readonly capability?: DeviceCanvasToolCapability;
}

export interface DeviceCanvasCommandToolData extends DeviceCanvasToolCommonData {
  readonly kind: 'command';
  readonly commandId: string;
}

export interface DeviceCanvasViewToolData extends DeviceCanvasToolCommonData {
  readonly kind: 'view';
  readonly viewId: string;
}

/** 画布工具的可序列化登记数据。除列出的字段外不扩展宿主行为。 */
export type DeviceCanvasToolData =
  | DeviceCanvasCommandToolData
  | DeviceCanvasViewToolData;

export type DeviceCanvasMode = 'sample' | 'session' | 'idle';

export interface DeviceCanvasCapability {
  readonly id: string;
  readonly version: number;
  readonly access: 'read' | 'write';
  readonly available: boolean;
}

export interface DeviceCanvasSnapshot {
  readonly canvasId: string;
  readonly reference: DeviceRef;
  readonly visible: boolean;
  readonly online: boolean;
  readonly mode: DeviceCanvasMode;
  readonly streaming: boolean;
  readonly permissions: {
    readonly input: boolean;
    readonly control: boolean;
  };
  readonly capabilities: readonly DeviceCanvasCapability[];
  readonly enabled: boolean;
  readonly open: boolean;
}

/** 每个贡献、每个画布实例各自获得一个连接。 */
export interface DeviceCanvasAccess {
  readonly signal: AbortSignal;
  snapshot(): DeviceCanvasSnapshot;
  subscribe(listener: (snapshot: DeviceCanvasSnapshot) => void): Dispose;
  /** 点击或长任务继续前重新验证当前绑定、条件、权限和贡献。 */
  current(): DeviceCanvasSnapshot | null;
}

export interface DeviceCanvasPayload {
  readonly connect: (canvas: DeviceCanvasAccess) => Dispose | void;
}

export interface DeviceCanvasToolContribution extends
  Omit<PointContribution, 'point' | 'mode' | 'data' | 'payload'> {
  readonly point: typeof DEVICE_CANVAS_TOOLS_POINT;
  readonly order: number;
  readonly mode: Extract<PointMode, 'append'>;
  readonly data: DeviceCanvasToolData;
  readonly payload?: DeviceCanvasPayload;
}

/** 命令执行参数和视图 instance.snapshot().target 均为点击时的画布快照。 */
export type DeviceCanvasToolInvocation = DeviceCanvasSnapshot;
