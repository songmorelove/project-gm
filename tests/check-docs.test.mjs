import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { checkDocs, extractLinks, headingAnchors } from '../scripts/check-docs.mjs';

function fixture(t, docs) {
  const root = mkdtempSync(join(tmpdir(), 'project-gm-docs-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(docs)) {
    const file = join(root, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  return root;
}
const catalog = names => ['[catalog](DOCUMENT_CATALOG.md)', ...names.map(name => `[doc](${name})`)].join('\n');

test('extracts inline images, nested labels, angle paths, titles, balanced and escaped parentheses', () => {
  const markdown = '[ordinary](guide.md#section "Title")\n![image](<assets/a b.png>)\n[nested [label]](a(b).md)\n[escaped](a\\(b\\).md)\n[![thumbnail](a.png)](big.png)';
  assert.deepEqual(extractLinks(markdown), [
    { target: 'guide.md#section', line: 1 }, { target: 'assets/a b.png', line: 2 },
    { target: 'a(b).md', line: 3 }, { target: 'a(b).md', line: 4 },
    { target: 'big.png', line: 5 }, { target: 'a.png', line: 5 },
  ]);
});

test('checks reference definitions once and ignores fences, comments, inline code and escaped brackets', () => {
  const markdown = [
    '[go][ref] and ![ref][]', '[ref]: <guide with spaces.md> "title"',
    '```md', '[fenced](bad.md)', '```', '~~~', '![fenced](bad.png)', '~~~',
    '<!-- [comment](bad.md)', '-->', '`[code](bad.md)` and ``[code](bad.md)``',
    '\\[literal](bad.md)', '[real](good.md)',
  ].join('\n');
  assert.deepEqual(extractLinks(markdown), [
    { target: 'guide with spaces.md', line: 2 }, { target: 'good.md', line: 13 },
  ]);
});

test('ATX anchors preserve Thai, inline code text and duplicates; ignore fenced headings', () => {
  assert.deepEqual([...headingAnchors('# เริ่มอ่าน ที่นี่\n## Save `Line Up`!\n## Save Line Up!\n## Save Line Up-1\n```\n# Hidden\n```')], [
    'เริ่มอ่าน-ที่นี่', 'save-line-up', 'save-line-up-1', 'save-line-up-1-1',
  ]);
});

test('code examples of comments and unequal backticks cannot hide following links', () => {
  assert.deepEqual(extractLinks('```html\n<!--\n```\n[real](a.md)\n`` ` [code](bad.md) ``\n[real](b.md)'), [
    { target: 'a.md', line: 4 }, { target: 'b.md', line: 6 },
  ]);
  assert.deepEqual(extractLinks('<!--\n```\n-->\n[real](a.md)'), [{ target: 'a.md', line: 4 }]);
  assert.deepEqual(extractLinks('`<!--`\n[real](a.md)'), [{ target: 'a.md', line: 2 }]);
});

test('validates relative files, encoded names, same-file and Unicode anchors without network', t => {
  const root = fixture(t, {
    'README.md': '[guide](docs/guide.md#เริ่มอ่าน)\n[external](https://example.invalid/missing#anchor)\n[mail](mailto:test@example.invalid)\n[protocol-relative](//example.invalid/a)',
    'docs/guide.md': '# เริ่มอ่าน\n[local](#เริ่มอ่าน)\n[asset](<a b.png>)\n[encoded](a%20b.png)\n[file](../README.md?view=source)',
    'docs/a b.png': 'fixture',
    'docs/DOCUMENT_CATALOG.md': catalog(['guide.md']),
  });
  const result = checkDocs(root, { activeDocs: ['README.md', 'docs/guide.md'] });
  assert.equal(result.errors, 0);
  assert.equal(result.warnings, 0);
  assert.equal(result.externalCount, 3);
});

test('active broken file/image/anchor links fail; historical failures warn and --all promotes them', t => {
  const root = fixture(t, {
    'docs/current.md': '# Current\n[missing](gone.md)\n![missing](gone.png)\n[anchor](#gone)',
    'docs/history.md': '[artifact](lost.png)\n[anchor](current.md#gone)',
    'docs/DOCUMENT_CATALOG.md': catalog(['current.md', 'history.md']),
  });
  const result = checkDocs(root, { activeDocs: ['docs/current.md'] });
  assert.equal(result.errors, 3);
  assert.equal(result.warnings, 2);
  assert.deepEqual(result.issues.map(issue => issue.code).sort(), ['missing-anchor', 'missing-anchor', 'missing-target', 'missing-target', 'missing-target']);
  const strict = checkDocs(root, { activeDocs: ['docs/current.md'], all: true });
  assert.equal(strict.errors, 5);
  assert.equal(strict.warnings, 0);
});

test('catalog coverage is recursive, deduplicated and required even for historical documents', t => {
  const root = fixture(t, {
    'docs/README.md': '# Index', 'docs/archive/old.md': '# History',
    'docs/DOCUMENT_CATALOG.md': catalog(['README.md', 'README.md#index']),
  });
  const result = checkDocs(root, { activeDocs: [] });
  const omissions = result.issues.filter(issue => issue.code === 'catalog-omission');
  assert.equal(omissions.length, 1);
  assert.match(omissions[0].message, /docs\/archive\/old.md/);
  assert.equal(omissions[0].severity, 'error');
  assert.equal(result.warnings, 0);
});

test('missing catalog reports one cause without duplicate active-file or omission errors', t => {
  const root = fixture(t, { 'docs/README.md': '# Index', 'docs/history.md': '# History' });
  const result = checkDocs(root, { activeDocs: ['docs/DOCUMENT_CATALOG.md'] });
  assert.equal(result.errors, 1);
  assert.equal(result.issues[0].code, 'missing-catalog');
});

test('absolute machine paths warn even in --all mode, without inspecting their targets', t => {
  const root = fixture(t, {
    'docs/guide.md': '[win](C:/Users/example/not-here.md)\n[unix](/mnt/data/not-here.md)\n[file](file:///tmp/not-here.md)\n[win-angle](<C:\\Users\\example\\not-here.md>)\n[encoded](%2Fmnt/data/not-here.md)',
    'docs/DOCUMENT_CATALOG.md': catalog(['guide.md']),
  });
  const result = checkDocs(root, { activeDocs: ['docs/guide.md'], all: true });
  assert.equal(result.errors, 0);
  assert.equal(result.warnings, 5);
  assert.ok(result.issues.every(issue => issue.code === 'absolute-path'));
});

test('missing active docs and invalid percent encoding are visible failures', t => {
  const root = fixture(t, {
    'docs/guide.md': '[bad](bad%xx.md)',
    'docs/DOCUMENT_CATALOG.md': catalog(['guide.md']),
  });
  const result = checkDocs(root, { activeDocs: ['docs/guide.md', 'AGENTS.md'] });
  assert.equal(result.errors, 2);
  assert.deepEqual(result.issues.map(issue => issue.code), ['missing-active-doc', 'invalid-target']);
});
