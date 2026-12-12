import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const ROOTS = ['src', 'packages'];
const ALLOWED_EXT = new Set(['.js', '.jsx']);
const RESOLVE_EXTS = ['', '.js', '.jsx', '.json', '/index.js', '/index.jsx'];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.next-dev' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (ALLOWED_EXT.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

let errors = 0;

// Enforce zero TypeScript files in project
function findTsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.next-dev' || entry.name === 'dist' || entry.name === '.git' || entry.name === '.aistudio') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) findTsFiles(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const tsFiles = findTsFiles('.');
if (tsFiles.length > 0) {
  console.error('Disallowed TypeScript files found:', tsFiles);
  errors += tsFiles.length;
}

const files = ROOTS.flatMap((r) => walk(r));
const importRegex = /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]/g;

for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  const loader = file.endsWith('.jsx') ? 'jsx' : 'js';
  try {
    esbuild.transformSync(source, { loader, format: 'esm', target: 'esnext' });
  } catch (err) {
    console.error(`Syntax error in ${file}:`, err.message);
    errors++;
    continue;
  }

  let match;
  importRegex.lastIndex = 0;
  while ((match = importRegex.exec(source)) !== null) {
    const spec = match[1];
    if (spec.endsWith('.css') || spec.endsWith('.svg') || spec.endsWith('.png') || spec.endsWith('.jpg')) {
      const assetPath = path.resolve(path.dirname(file), spec);
      if (!fs.existsSync(assetPath)) {
        console.error(`Missing asset import in ${file}: ${spec}`);
        errors++;
      }
      continue;
    }
    const base = path.resolve(path.dirname(file), spec);
    const resolved = RESOLVE_EXTS.some((ext) => {
      const candidate = base + ext;
      return fs.existsSync(candidate) && fs.statSync(candidate).isFile();
    });
    if (!resolved) {
      console.error(`Unresolved import in ${file}: ${spec}`);
      errors++;
    }
  }
}

if (errors > 0) {
  console.error(`JS lint failed with ${errors} issue(s).`);
  process.exit(1);
}

console.log(`JS lint passed cleanly across ${files.length} JavaScript files (0 TypeScript files).`);
