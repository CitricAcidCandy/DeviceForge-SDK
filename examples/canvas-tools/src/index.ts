import type {
  DeviceCanvasSnapshot,
  DeviceCanvasToolContribution,
  DeviceCanvasToolInvocation,
  HostResult,
  JsonValue,
  PointRef,
  WebPlugin,
} from '@deviceforge/plugin-sdk';

interface Identity { readonly id: string; readonly version: string }

const commandId = 'deviceforge_canvas_tools_example.noop';
const viewId = 'deviceforge_canvas_tools_example.search';
const canvasToolsPoint: PointRef = {
  id: 'deviceforge_devices.canvas-tools',
  version: '1',
};

function canvasContribution(): DeviceCanvasToolContribution {
  return {
    id: 'deviceforge_canvas_tools_example.search-tool',
    point: canvasToolsPoint,
    order: 200,
    mode: 'append',
    data: { kind: 'view', viewId, title: '搜索', icon: 'search', when: 'visible' },
    payload: {
      connect(canvas) {
        const onSnapshot = (snapshot: DeviceCanvasSnapshot) => {
          console.debug('canvas-tools example', snapshot.canvasId, snapshot.visible);
        };
        const unsubscribe = canvas.subscribe(onSnapshot);
        onSnapshot(canvas.snapshot());
        return unsubscribe;
      },
    },
  };
}

function commandCanvasContribution(): DeviceCanvasToolContribution {
  return {
    id: 'deviceforge_canvas_tools_example.check-tool',
    point: canvasToolsPoint,
    order: 100,
    mode: 'append',
    data: { kind: 'command', commandId, title: '检查', icon: 'bolt', when: 'visible' },
  };
}

export default function canvasToolsExample(identity: Identity): WebPlugin {
  return {
    id: identity.id,
    version: identity.version,
    apiVersion: 2,
    panels: [],
    contributions: {
      commands: [{
        id: commandId,
        title: '检查当前画布',
        async execute(input: JsonValue): Promise<HostResult<JsonValue>> {
          const invocation = input as unknown as DeviceCanvasToolInvocation;
          return { data: { ok: true, canvasId: invocation?.canvasId ?? null, received: input }, logId: null };
        },
      }],
    },
    async activate(context) {
      const ui = context.ui;
      const points = context.extensions?.points;
      if (!ui || !points) return;

      const releaseView = ui.register({ views: [{
        id: viewId,
        title: '搜索当前画布',
        async mount(target, _host, instance) {
          const root = target.ownerDocument.createElement('section');
          root.className = 'flex min-h-0 flex-col gap-2 p-3';
          const input = target.ownerDocument.createElement('input');
          input.type = 'search';
          input.placeholder = '搜索示例内容';
          input.setAttribute('aria-label', '搜索示例内容');
          const status = target.ownerDocument.createElement('output');
          status.textContent = '等待画布状态';
          root.append(input, status);
          target.append(root);
          const update = () => {
            const targetSnapshot = instance.snapshot().target;
            status.textContent = instance.signal.aborted
              ? '视图已结束'
              : '实例目标：' + JSON.stringify(targetSnapshot);
          };
          update();
          const timer = target.ownerDocument.defaultView?.setInterval(update, 250);
          return () => {
            if (timer !== undefined) target.ownerDocument.defaultView?.clearInterval(timer);
            root.remove();
          };
        },
      }] });
      const releaseContribution = points.contribute(canvasContribution());
      const releaseCommand = points.contribute(commandCanvasContribution());
      context.onDispose(releaseContribution.dispose);
      context.onDispose(releaseCommand.dispose);
      context.onDispose(releaseView);
    },
  };
}
