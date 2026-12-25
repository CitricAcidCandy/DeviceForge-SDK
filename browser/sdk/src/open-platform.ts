import type { Dispose, JsonValue } from './models.ts';
import type { HostContext } from './index.ts';

export type PermissionDuration = 'once' | 'session' | 'always';
export interface TargetPermission {
  readonly capability: 'navigation.geometry';
  readonly scope: { readonly pluginId: string; readonly locationId: string };
}
export interface PermissionAccess {
  readonly version: 1;
  /** Only catalogued targets, never arbitrary selectors. Once is consumed by the next matching locate. */
  request(permission: TargetPermission): Promise<PermissionDuration | 'denied'>;
  query(permission: TargetPermission): PermissionDuration | 'denied';
  revoke(permission: TargetPermission): void;
}
export interface CapabilityDefinition {
  readonly id: string;
  readonly version: number;
  readonly inputSchema?: JsonValue;
  readonly outputSchema?: JsonValue;
  invoke(input: JsonValue, context: HostContext, signal: AbortSignal): JsonValue | Promise<JsonValue>;
}
export interface CapabilityInfo {
  readonly id: string; readonly version: number; readonly providerId: string; readonly generation: string;
}
export interface CapabilityHandle extends CapabilityInfo {
  invoke(input: JsonValue, signal?: AbortSignal): Promise<JsonValue>;
}
export interface CapabilityAccess {
  readonly version: 1;
  provide(definition: CapabilityDefinition): Dispose;
  list(id?: string): readonly CapabilityInfo[];
  /** Highest matching integer version; ambiguous providers must be selected explicitly. */
  resolve(id: string, options?: { readonly version?: number; readonly minVersion?: number; readonly maxVersion?: number; readonly providerId?: string }): CapabilityHandle | undefined;
}
