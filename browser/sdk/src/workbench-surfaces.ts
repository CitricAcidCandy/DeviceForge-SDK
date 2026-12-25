/** 工作台公共项。id 在同一插件的同一种扩展面内唯一。 */
export interface WorkbenchItem {
  readonly id: string;
  readonly label: string;
  readonly title?: string;
  /** 同名组连续展示；组按最小可见 order 排序，同序按组名排序。 */
  readonly group?: string;
  /** 越小越靠前，默认 0；组内同序按插件 ID、项 ID 排序。 */
  readonly order?: number;
  readonly disabled?: boolean;
  readonly hidden?: boolean;
}

export interface WorkbenchContextMenuItem extends WorkbenchItem {
  readonly handler: () => void | Promise<void>;
}

export interface WorkbenchStatusBarItem extends WorkbenchItem {
  readonly tone?: 'default' | 'success' | 'warning' | 'error';
  /** 省略时为只读状态，不进入键盘操作序列。 */
  readonly handler?: () => void | Promise<void>;
}

export interface WorkbenchItemHandle<T extends WorkbenchItem> {
  /** 仅更新指定字段，不能改变 id。作用域撤销或手动释放后不可更新。 */
  update(changes: Partial<Omit<T, 'id'>>): void;
  dispose(): void;
}

/** 由宿主渲染，注册随当前插件作用域撤销；不传递原始事件、节点或输入内容。 */
export interface WorkbenchSurfaces {
  readonly version: 1;
  registerContextMenu(item: WorkbenchContextMenuItem): WorkbenchItemHandle<WorkbenchContextMenuItem>;
  registerStatusBar(item: WorkbenchStatusBarItem): WorkbenchItemHandle<WorkbenchStatusBarItem>;
}
