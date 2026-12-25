import test from 'node:test';
import assert from 'node:assert/strict';
import {extractControls} from './extract-controls.mjs';

test('只从明确公开的静态属性生成视图索引，不执行代码或收录动态数据', () => {
  const result = extractControls(`throw Error("不能执行"); const page = <>
    <Button data-df-control-id="new" data-df-title="新建" data-df-keywords="添加,创建" />
    <input data-df-control-id="pwd" type="password" aria-label="密码" />
    <section data-df-search="off"><Button data-df-control-id="hidden" aria-label="隐藏" /></section>
    <Button data-df-control-id="record" aria-label={name} />
    <Button {...props} data-df-control-id="conditional" aria-label="有条件" />
  </>`, 'main');
  assert.deepEqual(result, [{id:'new',title:'新建',type:'button',viewId:'main',keywords:['添加','创建']}]);
});
test('拒绝重复锚点', () => {
  const button = '<button data-df-control-id="x" aria-label="操作" />';
  assert.throws(() => extractControls('<>' + button + button + '</>', 'main'), /重复/);
});
