/**
 * Gera src/styles/tokens.css a partir de brand.json (schema A22).
 * Uso: node scripts/apply-brand.mjs [caminho/brand.json]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const brandPath = process.argv[2]
  ? resolve(process.argv[2])
  : resolve(root, 'brand.json.example');

const FORBIDDEN = ['#9994CE', '#9994ce', 'Urbanist', '#131517', '#F5F5F5', '#f5f5f5'];

function loadBrand(path) {
  const raw = readFileSync(path, 'utf8');
  const brand = JSON.parse(raw);
  // Confere so o que vira token (cores, tipografia, logo). O brand.json pode CITAR a paleta Sarmy
  // na lista de coisas proibidas (dos_donts) sem que isso seja uso.
  const blob = JSON.stringify({ colors: brand.colors, typography: brand.typography, logo: brand.logo });
  for (const f of FORBIDDEN) {
    if (blob.includes(f)) {
      console.error(`ERRO: brand.json contem token Sarmy proibido (${f}). Corrija antes de aplicar.`);
      process.exit(1);
    }
  }
  return brand;
}

function cssVar(name, value) {
  return `  ${name}: ${value};`;
}

function buildTokens(brand) {
  const c = brand.colors ?? {};
  const t = brand.typography ?? {};
  const scale = t.scale ?? {};
  const base = brand.spacing?.base ?? 8;
  const neutrals = c.neutrals ?? ['#1a1a1a', '#f5f5f5', '#6b7280'];
  const semantic = c.semantic ?? {};

  const lines = [
    '/* Gerado por scripts/apply-brand.mjs — nao editar manualmente */',
    ':root {',
    cssVar('--color-primary', c.primary ?? '#2563eb'),
    cssVar('--color-secondary', c.secondary ?? '#64748b'),
    cssVar('--color-neutral-900', neutrals[0] ?? '#1a1a1a'),
    cssVar('--color-neutral-100', neutrals[1] ?? '#f5f5f5'),
    cssVar('--color-neutral-500', neutrals[2] ?? '#6b7280'),
    cssVar('--color-success', semantic.success ?? '#15803d'),
    cssVar('--color-warning', semantic.warning ?? '#ca8a04'),
    cssVar('--color-danger', semantic.danger ?? '#b91c1c'),
    cssVar('--font-heading', `"${t.heading?.family ?? 'Georgia'}", serif`),
    cssVar('--font-body', `"${t.body?.family ?? 'system-ui'}", sans-serif`),
    cssVar('--text-h1', scale.h1 ?? '2.75rem'),
    cssVar('--text-h2', scale.h2 ?? '2rem'),
    cssVar('--text-h3', scale.h3 ?? '1.5rem'),
    cssVar('--text-body', scale.body ?? '1rem'),
    cssVar('--text-small', scale.small ?? '0.875rem'),
    cssVar('--space-base', `${base}px`),
    cssVar('--space-1', `calc(var(--space-base) * 1)`),
    cssVar('--space-2', `calc(var(--space-base) * 2)`),
    cssVar('--space-3', `calc(var(--space-base) * 3)`),
    cssVar('--space-4', `calc(var(--space-base) * 4)`),
    cssVar('--space-6', `calc(var(--space-base) * 6)`),
    cssVar('--space-8', `calc(var(--space-base) * 8)`),
    cssVar('--radius-sm', '4px'),
    cssVar('--radius-md', '8px'),
    cssVar('--radius-lg', '16px'),
    cssVar('--shadow-soft', '0 4px 24px rgb(0 0 0 / 0.08)'),
    cssVar('--transition-base', '0.25s ease'),
    '}',
    '',
  ];
  return lines.join('\n');
}

/**
 * Tokens do design system do Flavio (MASTER.md): nomes da marca, mono, forma e movimento.
 * Cores vem do brand.json; forma e movimento vem do design system aprovado em 2026-12-01.
 */
function buildExtra(brand) {
  const c = brand.colors ?? {};
  const acc = c.accents ?? {};
  const der = c.derivadas ?? {};
  const byName = (prefix) =>
    Object.keys(der).find((hex) => String(der[hex]).toLowerCase().startsWith(prefix));
  const nevoa = byName('nevoa');
  const hortensiaClaro = byName('hortensia claro');
  const mono = brand.typography?.mono?.family ?? 'IBM Plex Mono';
  const lines = [
    '/* Gerado por scripts/apply-brand.mjs a partir do brand.json e do MASTER.md. Nao editar manualmente. */',
    ':root {',
    '  --marinho: var(--color-primary);',
    '  --linho: var(--color-neutral-100);',
    '  --ardosia: var(--color-neutral-500);',
    '  --hortensia: var(--color-secondary);',
    nevoa ? cssVar('--nevoa', nevoa) : '',
    hortensiaClaro ? cssVar('--hortensia-claro', hortensiaClaro) : '',
    acc.dourado ? cssVar('--dourado', acc.dourado) : '',
    acc.bronze_logo ? cssVar('--bronze', acc.bronze_logo) : '',
    acc.branco_puro ? cssVar('--branco', acc.branco_puro) : '',
    cssVar('--font-mono', `"${mono}", ui-monospace, monospace`),
    '  /* forma: cantos retos e sem sombra (MASTER secao 4) */',
    '  --radius-sm: 2px;',
    '  --radius-md: 2px;',
    '  --radius-lg: 2px;',
    '  --shadow-soft: none;',
    '  /* movimento discreto (MASTER secao 5) */',
    '  --motion-fast: 160ms;',
    '  --motion-base: 240ms;',
    '  --ease: cubic-bezier(0.2, 0.6, 0.2, 1);',
    '}',
    '',
  ].filter((l) => l !== '');
  return lines.join('\n') + '\n';
}

const brand = loadBrand(brandPath);
const out = resolve(root, 'src/styles/tokens.css');
writeFileSync(out, buildTokens(brand), 'utf8');
const outExtra = resolve(root, 'src/styles/tokens-extra.css');
writeFileSync(outExtra, buildExtra(brand), 'utf8');
console.log(`     -> ${outExtra}`);
console.log(`OK: tokens aplicados de ${brandPath}`);
console.log(`     -> ${out}`);
