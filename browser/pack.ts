import { access, mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const repository = resolve(import.meta.dirname, '..');
type PackageAsset = { name: string; version: string; archive: string; sha256: string };
const digest = async (file: string) => createHash('sha256').update(await readFile(file)).digest('hex');
const versionPattern = /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/;

async function packWorkspace(project: string, name: string, npm: string): Promise<PackageAsset> {
  const directory = join(repository, 'browser', project);
  const pkg = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
  if (pkg.name !== '@deviceforge/' + name || !versionPattern.test(pkg.version))
    throw new Error('无效的浏览器包身份：' + name);
  const destination = join(directory, 'dist');
  const archive = join(destination, `deviceforge-${name}-${pkg.version}.tgz`);
  if (project !== 'sdk') {
    await mkdir(destination, { recursive: true });
    execFileSync(process.execPath,
      [npm, 'pack', '--workspace', pkg.name, '--pack-destination', destination, '--ignore-scripts', '--silent'],
      { cwd: repository, stdio: 'inherit', windowsHide: true });
  }
  return { name: pkg.name, version: pkg.version, archive, sha256: await digest(archive) };
}

async function packCore() {
  const npm = process.env['npm_execpath'];
  if (!npm) throw new Error('请通过 npm run pack:browser 或 npm run prepare:release 执行');
  const sdk = await packWorkspace('sdk', 'plugin-sdk', npm);
  const contracts = await packWorkspace('contracts', 'contracts', npm);
  const tools = await packWorkspace('tools', 'plugin-tools', npm);
  return { sdk, tools, contracts };
}

export async function packBrowser() {
  const host = resolve(process.env['DEVICEFORGE_HOST_ROOT'] || join(repository, '../DeviceForge'));
  const builder = join(host, 'frontend/scripts/pack-business-kit.ts');
  try { await access(builder); }
  catch (cause) {
    throw new Error('未找到组件库打包入口，请配置 DEVICEFORGE_HOST_ROOT 指向配套宿主仓库。仅开发核心包可用 npm run pack:browser -- --core-only', { cause });
  }
  const { sdk, tools, contracts } = await packCore();
  const out = join(repository, 'artifacts/business-kit');
  // 只交换 TGZ 和构建回执。组件源码、编译器与依赖解析由宿主仓库维护。
  const receipt = JSON.parse(execFileSync(process.execPath, [
    builder, sdk.archive, contracts.archive, out,
  ], { cwd: host, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] }));
  if (!versionPattern.test(receipt.version) || receipt.filename !== `deviceforge-business-kit-${receipt.version}.tgz` ||
      receipt.inputs?.[sdk.name] !== sdk.sha256 || receipt.inputs?.[contracts.name] !== contracts.sha256)
    throw new Error('组件库版本或输入摘要与本批 SDK 不一致');
  const archive = join(out, receipt.filename);
  const sha256 = await digest(archive);
  if (sha256 !== receipt.sha256) throw new Error('组件库归档校验失败');
  const kit: PackageAsset = { name: '@deviceforge/business-kit', version: receipt.version, archive, sha256 };
  return [sdk, tools, contracts, kit];
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url)
  console.log(JSON.stringify(process.argv.includes('--core-only') ? await packCore() : await packBrowser(), null, 2));
