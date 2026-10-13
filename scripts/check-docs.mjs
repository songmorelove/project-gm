/**
 * Offline, read-only documentation maintenance check (no packages or network).
 * Scope: Markdown under docs and root README.md / AGENTS.md, recursive.
 * Supports inline links/images, angle destinations, reference definitions, and
 * GitHub-style ATX heading anchors (including Thai and duplicate headings).
 * This is a bounded Markdown scanner, not a renderer: HTML links/custom IDs,
 * setext headings, indented code, multiline definitions, and bare/code paths
 * are not checked. Fenced code, comments and inline code are ignored.
 * Absolute paths are portability warnings and are never opened. Relative links
 * outside the checkout are checked for existence only; anchors there are skipped.
 * Link integrity does not validate document claims, runtime state or readiness.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep this explicit: being new or linked from the catalog does not make a
// historical checkpoint current policy. --active can add named current guides.
export const ACTIVE_DOCS = Object.freeze([
  'README.md', 'AGENTS.md', 'docs/README.md', 'docs/DEMO_PLAN.md', 'docs/STACK_HANDOFF.md', 'docs/DOCUMENT_CATALOG.md', 'docs/DEVELOPMENT.md',
  'docs/PROJECT_PM_ROADMAP.md', 'docs/PROJECT_GM_ARCHITECTURE_V1.md',
  'docs/COACH_FACING_UI_RULES.md', 'docs/PROJECT_GM_SYSTEM_GUIDE_2026_10_01.md',
  'docs/PILOT_OWNER_REVIEW.md', 'docs/PILOT_RELEASE_PLAN.md',
  'docs/THAI_FOOTBALL_POST_MATCH_PLAN.md',
  'docs/design-drafts/PROJECT_GM_DESIGN_DRAFT.md',
]);
const catalogPath = 'docs/DOCUMENT_CATALOG.md';
const slash = value => value.replaceAll('\\', '/');
const blank = value => value.replace(/[^\r\n]/g, ' ');
const unescape = value => value.replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~])/g, '$1');

function visibleMarkdown(markdown, stripInline = true) {
  const parts = [];
  let i = 0, last = 0;
  const lineEnd = start => { const end = markdown.indexOf('\n', start); return end < 0 ? markdown.length : end + 1; };
  const mask = end => { parts.push(markdown.slice(last, i), blank(markdown.slice(i, end))); i = last = end; };
  while (i < markdown.length) {
    if (i === 0 || markdown[i - 1] === '\n') {
      const end = lineEnd(i);
      const marker = /^ {0,3}(`{3,}|~{3,})(.*)/.exec(markdown.slice(i, end));
      if (marker && (marker[1][0] !== '`' || !marker[2].includes('`'))) {
        let close = end;
        while (close < markdown.length) {
          const next = lineEnd(close), line = markdown.slice(close, next);
          close = next;
          const closing = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line);
          if (closing && closing[1][0] === marker[1][0] && closing[1].length >= marker[1].length) break;
        }
        mask(close);
        continue;
      }
    }
    if (markdown.startsWith('<!--', i)) {
      const end = markdown.indexOf('-->', i + 4);
      mask(end < 0 ? markdown.length : end + 3);
      continue;
    }
    if (markdown[i] === '\\') { i += 2; continue; }
    if (stripInline && markdown[i] === '`') {
      const run = /^`+/.exec(markdown.slice(i))[0];
      const closer = [...markdown.slice(i + run.length).matchAll(/`+/g)].find(match => match[0].length === run.length);
      if (closer) { mask(i + run.length + closer.index + run.length); continue; }
      i += run.length;
      continue;
    }
    i++;
  }
  return parts.join('') + markdown.slice(last);
}

// Read a destination without swallowing optional titles or balanced parentheses.
function destinationAt(text, start) {
  let i = start;
  while (/\s/.test(text[i] ?? '') && i < text.length) i++;
  const begin = i;
  if (text[i] === '<') {
    for (i++; i < text.length && text[i] !== '\n'; i++) {
      if (text[i] === '\\') { i++; continue; }
      if (text[i] === '>') return { target: unescape(text.slice(begin + 1, i)), end: i + 1 };
    }
    return null;
  }
  let depth = 0;
  for (; i < text.length; i++) {
    if (text[i] === '\\' && /[()\\]/.test(text[i + 1] ?? '')) { i++; continue; }
    if (/\s/.test(text[i])) break;
    if (text[i] === '(') depth++;
    if (text[i] === ')') { if (!depth) break; depth--; }
  }
  return depth ? null : { target: unescape(text.slice(begin, i)), end: i };
}

export function extractLinks(markdown) {
  let text = visibleMarkdown(markdown);
  const links = [];
  const add = (target, index) => links.push({ target, line: markdown.slice(0, index).split('\n').length });
  // A definition's destination is checked once, including when used by many refs.
  text = text.replace(/^ {0,3}\[[^\]\n]+\]:[^\n]*/gm, (definition, offset) => {
    const target = destinationAt(definition, definition.indexOf(']:') + 2);
    if (target?.target) add(target.target, offset);
    return blank(definition);
  });
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\') { i++; continue; }
    if (text[i] !== '[') continue;
    let depth = 1, end = i + 1;
    for (; end < text.length && depth; end++) {
      if (text[end] === '\\') { end++; continue; }
      if (text[end] === '[') depth++;
      if (text[end] === ']') depth--;
    }
    if (depth || text[end] !== '(') continue;
    const destination = destinationAt(text, end + 1);
    if (!destination) continue;
    const tail = text.slice(destination.end);
    if (!/^(?:\s+(?:"[^"\n]*"|'[^'\n]*'|\([^\n]*?\)))?\s*\)/.test(tail)) continue;
    add(destination.target, i);
  }
  return links.sort((a, b) => a.line - b.line);
}

export function headingAnchors(markdown) {
  const anchors = new Set();
  for (const match of visibleMarkdown(markdown, false).matchAll(/^ {0,3}#{1,6}[ \t]+(.+?)\s*#*\s*$/gm)) {
    const heading = match[1].replace(/!?\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<[^>]*>/g, '');
    const base = unescape(heading).toLowerCase().replace(/[^\p{L}\p{M}\p{N}_\-\s]/gu, '').replace(/\s/g, '-');
    let anchor = base, suffix = 0;
    while (anchors.has(anchor)) anchor = `${base}-${++suffix}`;
    anchors.add(anchor);
  }
  return anchors;
}

function classifyTarget(target) {
  const absolute = /^(?:[a-z]:[\\/]|\\\\|file:|\/(?!\/)|~[\\/])/i;
  if (absolute.test(target)) return { kind: 'absolute' };
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) return { kind: 'external' };
  const hash = target.indexOf('#');
  const pathname = (hash < 0 ? target : target.slice(0, hash)).split('?')[0];
  try {
    const decoded = decodeURIComponent(pathname);
    if (absolute.test(decoded)) return { kind: 'absolute' };
    return { kind: 'local', pathname: decoded, anchor: hash < 0 ? '' : decodeURIComponent(target.slice(hash + 1)) };
  } catch { return { kind: 'invalid' }; }
}

function exists(path) {
  try { return statSync(path); }
  catch (error) { if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null; throw error; }
}

export function checkDocs(root, { all = false, activeDocs = ACTIVE_DOCS } = {}) {
  root = resolve(root);
  const active = new Set(activeDocs.map(file => slash(relative(root, resolve(root, file)))));
  const files = [], issues = [], cache = new Map();
  const add = (severity, code, file, line, message) => issues.push({ severity, code, file, line, message });
  function walk(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && /\.md$/i.test(entry.name)) files.push(slash(relative(root, path)));
      else if (entry.isSymbolicLink()) add('warning', 'symlink-skipped', slash(relative(root, path)), 1, 'Symlink not traversed.');
    }
  }
  if (exists(resolve(root, 'docs'))?.isDirectory()) walk(resolve(root, 'docs'));
  else add('error', 'missing-docs', 'docs', 1, 'Documentation directory is missing.');
  for (const file of ['README.md', 'AGENTS.md']) if (exists(resolve(root, file))?.isFile()) files.push(file);
  files.sort();
  for (const file of active) if (file !== catalogPath && !files.includes(file)) add('error', 'missing-active-doc', file, 1, 'Configured active document is missing or outside the scan.');
  const contents = file => {
    if (!cache.has(file)) cache.set(file, readFileSync(resolve(root, file), 'utf8'));
    return cache.get(file);
  };
  const anchors = new Map(), catalogTargets = new Set();
  let linkCount = 0, externalCount = 0;
  for (const file of files) {
    const severity = all || active.has(file) ? 'error' : 'warning';
    for (const link of extractLinks(contents(file))) {
      linkCount++;
      const target = classifyTarget(link.target);
      if (target.kind === 'external') { externalCount++; continue; }
      if (target.kind === 'absolute') {
        add('warning', 'absolute-path', file, link.line, `Non-portable absolute target (not inspected): ${link.target}`);
        continue;
      }
      if (target.kind === 'invalid') {
        add(severity, 'invalid-target', file, link.line, `Invalid percent encoding: ${link.target}`);
        continue;
      }
      const fullPath = target.pathname ? resolve(root, dirname(file), slash(target.pathname)) : resolve(root, file);
      const targetFile = slash(relative(root, fullPath));
      const outside = targetFile === '..' || targetFile.startsWith('../') || isAbsolute(targetFile);
      if (file === catalogPath && !outside && targetFile.startsWith('docs/') && /\.md$/i.test(targetFile)) catalogTargets.add(targetFile);
      const stat = exists(fullPath);
      if (!stat) { add(severity, 'missing-target', file, link.line, `Missing target: ${link.target}`); continue; }
      if (outside) { add('warning', 'outside-checkout', file, link.line, `Target exists outside checkout; anchor not inspected: ${link.target}`); continue; }
      if (target.anchor && stat.isFile() && extname(fullPath).toLowerCase() === '.md') {
        if (!anchors.has(targetFile)) anchors.set(targetFile, headingAnchors(contents(targetFile)));
        if (!anchors.get(targetFile).has(target.anchor)) add(severity, 'missing-anchor', file, link.line, `Missing ATX heading anchor: ${link.target}`);
      }
    }
  }
  if (!files.includes(catalogPath)) {
    add('error', 'missing-catalog', catalogPath, 1, 'Catalog is required for inventory coverage.');
  } else {
    for (const file of files.filter(file => file.startsWith('docs/'))) {
      if (!catalogTargets.has(file)) add('error', 'catalog-omission', catalogPath, 1, `Document not linked in catalog: ${file}`);
    }
  }
  return {
    files, activeDocs: files.filter(file => active.has(file)), linkCount, externalCount, issues,
    errors: issues.filter(issue => issue.severity === 'error').length,
    warnings: issues.filter(issue => issue.severity === 'warning').length,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('Usage: node scripts/check-docs.mjs [--all] [--active=docs/FILE.md]\nDefault: active guidance link failures + catalog omissions are errors; other docs link failures are warnings.\n--all promotes historical link failures to errors. --active adds a current document (repeatable).\nAll runs scan docs/**/*.md + root README.md / AGENTS.md. Absolute paths warn only. No network or writes.');
  } else if (args.some(arg => arg !== '--all' && !/^--active=.+\.md$/i.test(arg))) {
    console.error('Unknown option. Use --help.');
    process.exitCode = 2;
  } else {
    try {
      const result = checkDocs(fileURLToPath(new URL('../', import.meta.url)), {
        all: args.includes('--all'), activeDocs: [...ACTIVE_DOCS, ...args.filter(arg => arg.startsWith('--active=')).map(arg => arg.slice(9))],
      });
      console.log(`Docs check (offline/read-only): ${result.files.length} Markdown files, ${result.activeDocs.length} active, ${result.linkCount} links (${result.externalCount} external skipped).`);
      console.log(`Scope: docs/**/*.md + root README.md / AGENTS.md; catalog coverage always required; ${args.includes('--all') ? 'all link failures are errors' : 'historical link failures are warnings'}.`);
      for (const issue of result.issues) console.log(`${issue.severity.toUpperCase()} ${issue.file}:${issue.line} [${issue.code}] ${issue.message}`);
      console.log(`Result: ${result.errors} error(s), ${result.warnings} warning(s). Checks links/inventory only, not factual accuracy or production readiness.`);
      process.exitCode = result.errors ? 1 : 0;
    } catch (error) {
      console.error(`Docs check failed: ${error.message}`);
      process.exitCode = 2;
    }
  }
}
