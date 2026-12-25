// 可选构建步骤。仅处理作者指定的公开 TSX，不导入或执行插件。
import ts from 'typescript';

const types = new Map([
  ['button','button'], ['Button','button'], ['IconButton','button'], ['SplitButton','button'],
  ['input','input'], ['Input','input'], ['textarea','textarea'], ['Textarea','textarea'],
  ['select','select'], ['Select','combobox'], ['Switch','switch'], ['Checkbox','checkbox'],
  ['Radio','radio'], ['MenuItem','menuitem'], ['TabsTrigger','tab'],
]);

export function extractControls(tsx, viewId) {
  if (!/^[\w.-]{1,180}$/.test(viewId ?? '')) throw Error('必须指定公开视图 ID');
  const file = ts.createSourceFile('controls.tsx', tsx, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  if (file.parseDiagnostics.length) throw Error('无法安全解析 TSX');
  const entries = new Map();
  function visit(node) {
    const tag = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
    if (tag) {
      const props = new Map();
      for (const prop of tag.attributes.properties) {
        if (!ts.isJsxAttribute(prop)) return;
        const value = prop.initializer;
        props.set(prop.name.getText(file), value && ts.isStringLiteral(value) ? value.text.trim() : null);
      }
      const name = tag.tagName.getText(file);
      if (['pre','code','table','datalist','script','style'].includes(name) ||
          ['data-df-search','hidden','contentEditable','aria-hidden','inert'].some(k => props.has(k)) ||
          props.has('role') && (!props.get('role') || /log|status|alert|row|cell/.test(props.get('role')))) return;
      const inputType = props.get('type');
      if (inputType === null || /^(password|hidden|file)$/i.test(inputType ?? '')) return;
      const id = props.get('data-df-control-id');
      const title = props.get('data-df-title') || props.get('aria-label');
      const type = props.get('role') || (['radio','checkbox'].includes(inputType) ? inputType : types.get(name));
      if (type && title && /^[\w.-]{1,180}$/.test(id ?? '')) {
        if (entries.has(id)) throw Error('公开控件 ID 重复：' + id);
        const keywords = (props.get('data-df-keywords') || '').split(/[,，;；\s]+/).filter(Boolean);
        entries.set(id, {id, title, type, viewId, keywords});
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return [...entries.values()];
}
