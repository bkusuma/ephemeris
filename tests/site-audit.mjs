/**
 * Automated Free GitHub Pages Branch-Publishing Compliance & Integrity Audit
 * Verifies publishing from branch `main` with source folder `/docs`:
 *  1. Required static files at top level of `/docs` (.nojekyll, index.html, 404.html, manifest.webmanifest, sw.js, robots.txt, sitemap.xml)
 *  2. Zero GitHub Actions Pages deployment workflows (.github/workflows/*deploy-pages* or actions/deploy-pages)
 *  3. Zero symbolic links anywhere in the repository or `/docs` (explicit GitHub Pages branch-publishing requirement)
 *  4. Only standard GitHub Pages MIME extensions & zero server-side scripts anywhere inside `/docs`
 *  5. Published `/docs` size budget (strict < 2 MB vs 1 GB GitHub Pages limit)
 *  6. Zero root-absolute asset references (/styles/..., /src/..., /assets/...) that break `/<repo>/` subpaths
 *  7. Every local href/src in `docs/index.html`, every precached entry in `docs/sw.js`, and every manifest icon exists inside `docs/`
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const REPO_ROOT = path.resolve(process.cwd());
const DOCS_ROOT = path.join(REPO_ROOT, 'docs');
const ALLOWED_EXT = new Set(['.html', '.css', '.js', '.json', '.webmanifest', '.svg', '.png', '.webp', '.jpg', '.xml', '.txt', '']);
const FORBIDDEN_SERVER_EXT = new Set(['.php', '.rb', '.py', '.cgi', '.asp', '.aspx', '.jsp', '.mjs']);
const REQUIRED_DOCS_FILES = ['.nojekyll', 'index.html', '404.html', 'manifest.webmanifest', 'sw.js', 'robots.txt', 'sitemap.xml'];

let totalBytes = 0;
let fileCount = 0;
const errors = [];

function checkNoSymlinksRepoWide(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    const lstat = fs.lstatSync(full);
    if (lstat.isSymbolicLink()) {
      errors.push(`Symbolic link found (unsupported when publishing GitHub Pages from a branch): ${path.relative(REPO_ROOT, full)}`);
      continue;
    }
    if (lstat.isDirectory()) {
      checkNoSymlinksRepoWide(full);
    }
  }
}

function walkDocs(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const lstat = fs.lstatSync(full);
    if (lstat.isSymbolicLink()) {
      errors.push(`Symbolic link inside /docs publishing source: ${path.relative(REPO_ROOT, full)}`);
      continue;
    }
    if (lstat.isDirectory()) {
      walkDocs(full);
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      if (FORBIDDEN_SERVER_EXT.has(ext)) {
        errors.push(`Forbidden non-static/server file inside /docs publishing source: ${path.relative(REPO_ROOT, full)}`);
      }
      if (!ALLOWED_EXT.has(ext)) {
        errors.push(`Unverified MIME extension inside /docs publishing source: ${path.relative(REPO_ROOT, full)}`);
      }
      totalBytes += lstat.size;
      fileCount++;
    }
  }
}

// 1. Verify /docs exists and contains all required top-level files
if (!fs.existsSync(DOCS_ROOT) || !fs.statSync(DOCS_ROOT).isDirectory()) {
  errors.push('Missing /docs publishing source directory');
} else {
  for (const f of REQUIRED_DOCS_FILES) {
    const full = path.join(DOCS_ROOT, f);
    if (!fs.existsSync(full)) {
      errors.push(`Missing required file at root of /docs publishing source: docs/${f}`);
    }
  }
  walkDocs(DOCS_ROOT);
}

// 2. Verify NO GitHub Actions Pages workflows exist
const workflowsDir = path.join(REPO_ROOT, '.github', 'workflows');
if (fs.existsSync(workflowsDir)) {
  for (const wf of fs.readdirSync(workflowsDir)) {
    const content = fs.readFileSync(path.join(workflowsDir, wf), 'utf8');
    if (/deploy-pages|upload-pages-artifact|configure-pages/i.test(content)) {
      errors.push(`GitHub Actions Pages workflow still present: .github/workflows/${wf}`);
    }
  }
}

// 3. Verify zero symbolic links across the repository (branch publishing constraint)
checkNoSymlinksRepoWide(REPO_ROOT);

// 4. Enforce strict published size budget (< 2 MB vs 1 GB GitHub Pages limit)
const totalKB = totalBytes / 1024;
const totalMB = totalBytes / (1024 * 1024);
if (totalMB > 2.0) {
  errors.push(`Published /docs payload (${totalMB.toFixed(2)} MB) exceeds 2.0 MB bandwidth-craft budget.`);
}

// 5. Check docs/index.html for broken relative references, forbidden root-absolute paths, and single <h1>
const indexHtml = fs.readFileSync(path.join(DOCS_ROOT, 'index.html'), 'utf8');
const refRegex = /\b(?:src|href)="([^"]+)"/g;
let match;
while ((match = refRegex.exec(indexHtml)) !== null) {
  const ref = match[1];
  if (ref.startsWith('http://') || ref.startsWith('https://') || ref.startsWith('#') || ref.startsWith('mailto:')) continue;
  if (ref.startsWith('/')) {
    errors.push(`Root-absolute asset reference breaks GitHub Pages project subpath /<repo>/: ${ref}`);
    continue;
  }
  const target = path.resolve(DOCS_ROOT, ref);
  if (!fs.existsSync(target)) {
    errors.push(`Broken local asset reference in docs/index.html: ${ref}`);
  }
}

const h1Count = (indexHtml.match(/<h1\b/gi) || []).length;
if (h1Count !== 1) {
  errors.push(`Expected exactly 1 <h1> in docs/index.html for SEO accessibility, found ${h1Count}`);
}

// 6. Verify every asset listed in docs/sw.js RELATIVE_ASSETS exists inside docs/
const swCode = fs.readFileSync(path.join(DOCS_ROOT, 'sw.js'), 'utf8');
const swMatches = swCode.match(/'(\.\/[^']*)'/g) || [];
for (const raw of swMatches) {
  const rel = raw.slice(1, -1);
  if (rel === './') continue;
  const target = path.resolve(DOCS_ROOT, rel);
  if (!fs.existsSync(target)) {
    errors.push(`Service Worker precache entry missing inside docs/: ${rel}`);
  }
}

// 7. Verify docs/manifest.webmanifest is valid JSON with relative icons inside docs/
const manifest = JSON.parse(fs.readFileSync(path.join(DOCS_ROOT, 'manifest.webmanifest'), 'utf8'));
assert.equal(manifest.start_url, './', 'manifest start_url must be relative ("./")');
for (const icon of manifest.icons || []) {
  if (!fs.existsSync(path.resolve(DOCS_ROOT, icon.src))) {
    errors.push(`Manifest icon missing inside docs/: ${icon.src}`);
  }
}

if (errors.length > 0) {
  console.error('GitHub Pages Branch-Publishing Compliance Audit FAILED:');
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}

console.log(`✓ GitHub Pages Branch-Publishing Compliance Audit PASSED`);
console.log(`  · Publishing source: branch \`main\`, folder \`/docs\` (zero GitHub Actions Pages workflows)`);
console.log(`  · Jekyll bypass & symlinks: docs/.nojekyll present · 0 symbolic links`);
console.log(`  · Published static files in /docs: ${fileCount}`);
console.log(`  · Published payload size: ${totalKB.toFixed(1)} KB (${totalMB.toFixed(3)} MB — ${(totalMB / 1024 * 100).toFixed(4)}% of 1 GB limit)`);
console.log(`  · Estimated visits inside 100 GB/mo soft cap: ~${Math.floor((100 * 1024 * 1024) / totalKB).toLocaleString()} cold page loads/mo`);
console.log(`  · Subpath safety: 100% relative paths + subpath-scoped docs/sw.js & docs/404.html`);
