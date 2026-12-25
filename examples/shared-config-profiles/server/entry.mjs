import { readFile } from 'node:fs/promises';

async function profiles() {
  let configs;
  try {
    const path = process.env.DEVICEFORGE_SHARED_CONFIGS;
    if (path) configs = JSON.parse(await readFile(path, 'utf8'))?.configs;
  } catch {
    // 快照缺失或损坏时仍可离线使用；不要记录快照内容。
  }
  const rows = configs?.demo_device_profiles?.effective?.profiles;
  const packages = configs?.demo_package_mapping?.effective?.packages;
  return {
    profiles: Array.isArray(rows) && rows.every(row =>
      typeof row?.serial === 'string' && row.serial && typeof row.label === 'string')
      ? rows : [{ serial: 'demo-01', label: '模拟设备' }],
    packages: packages && typeof packages === 'object' && !Array.isArray(packages)
      && Object.values(packages).every(value => typeof value === 'string')
      ? packages : { 'org.example.demo': '模拟应用' },
  };
}

try {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const request = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (request?.protocol_version !== 1 || typeof request.request_id !== 'string' || !request.request_id)
    throw new Error('无效请求');
  const response = { protocol_version: 1, request_id: request.request_id };
  if (request.operation === 'profiles' && request.input && typeof request.input === 'object'
      && !Array.isArray(request.input) && !Object.keys(request.input).length)
    response.result = await profiles();
  else response.error = '仅支持 profiles 和空对象输入';
  process.stdout.write(JSON.stringify(response) + '\n');
} catch {
  process.stderr.write('请求格式无效\n');
  process.exitCode = 1;
}
