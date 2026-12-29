/** 开发清单 dependencies / 完整发布 dependencies / 独立包 dependencies.json。 */
export interface DependencyManifest {
  format_version: 1;
  dependencies: EnvironmentDependency[];
  plugins?: PluginDependency[];
  bundled?: BundledDependency[];
}

export interface EnvironmentDependency {
  id: string;
  name: string;
  version_requirement: string;
  entries: string[];
  required?: boolean;
  requires?: string[];
  discovery?: { kind: 'environment' | 'path' | 'user_directory'; value: string; entries: Record<string, string> }[];
  probe?: { entry: string; args?: string[]; pattern: string; timeout_ms?: number };
  sources?: {
    kind: 'market' | 'official'; url: string; platform: string; version: string;
    sha256: string; size: number; format: 'zip' | 'tgz' | 'file'; entries: Record<string, string>;
  }[];
  bindings?: { component_id?: string; config_pointer: string; entry: string }[];
}

export interface PluginDependency {
  id: string;
  name: string;
  version_requirement?: string;
  required?: boolean;
  purpose: string;
  services?: string[];
  extension_points?: string[];
  fallback?: string;
  source?: 'market' | 'manual';
}

export interface BundledDependency {
  id: string;
  name: string;
  version: string;
  purpose: string;
}
