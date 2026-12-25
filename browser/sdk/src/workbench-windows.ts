/** 窗口标识只在当前工作台实例存活期间有效，不是授权凭证。 */
export interface WorkbenchWindow {
  readonly id: string;
  readonly current: boolean;
  readonly visible: boolean;
  readonly focused: boolean;
}

export interface WorkbenchWindowTarget {
  readonly pluginId: string;
  readonly locationId: string;
  readonly signal?: AbortSignal;
}

/** 不跨窗口返回路径、候选项、业务数据或原始错误。 */
export interface WorkbenchWindowResult {
  readonly ok: boolean;
  readonly code: 'revealed' | 'focused' | 'open_requested' | 'focus_denied' | 'unavailable' |
    'invalid_target' | 'permission_denied' | 'cancelled' | 'timeout';
}

export interface WorkbenchWindows {
  readonly version: 1;
  readonly currentId: string;
  /** 当前窗口在首位；其余仅包含本次探测期间响应的同源工作台。取消时抛出 AbortError。 */
  list(signal?: AbortSignal): Promise<readonly WorkbenchWindow[]>;
  /** 由目标窗口同一插件的本地导航重新解析公开入口；不聚焦、不执行命令。 */
  reveal(windowId: string, target: WorkbenchWindowTarget): Promise<WorkbenchWindowResult>;
  /** 浏览器可能拒绝切换标签，只有目标实际获得焦点才成功。 */
  focus(windowId: string, signal?: AbortSignal): Promise<WorkbenchWindowResult>;
  /** 建议在用户手势中调用。仅打开同源工作台；open_requested 不保证浏览器放行或定位完成。 */
  openTab(target?: WorkbenchWindowTarget): Promise<WorkbenchWindowResult>;
}
