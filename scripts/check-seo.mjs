/**
 * Confere o SEO tecnico do build em dist/ (A23 seo-tecnico.md). Uso:
 *   npm run build && npm run check:seo               (preview: espera noindex em tudo)
 *   PUBLIC_ENV=production ... npm run check:seo -- --production   (go-live: espera paginas indexaveis)
 * Sai com codigo 1 se houver erro. Avisos nao reprovam.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const dist = resolve(process.cwd(), 'dist');
const production = process.argv.includes('--production');
const site = (process.env.PUBLIC_SITE_URL ?? 'https://flaviobragaimoveis.com.br').replace(/\/$/, '');

const problems = [];
const fail = (page, msg) => problems.push({ level: 'erro', page, msg });
const warn = (page, msg) => problems.push({ level: 'aviso', page, msg });

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

if (!existsSync(dist)) {
  console.error('dist/ nao existe. Rode npm run build antes.');
  process.exit(1);
}

const files = walk(dist);
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const routeOf = (file) => {
  const rel = relative(dist, file).split(sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel === '404.html') return '/404';
  return '/' + rel.replace(/\/index\.html$/, '');
};
const exists = (path) => {
  const clean = path.split('#')[0].split('?')[0];
  if (clean === '/' || clean === '') return true;
  const rel = clean.replace(/^\//, '');
  return existsSync(join(dist, rel)) || existsSync(join(dist, rel, 'index.html')) || existsSync(join(dist, `${rel}.html`));
};
const meta = (html, attr, name) =>
  html.match(new RegExp(`<meta[^>]*${attr}="${name}"[^>]*content="([^"]*)"`))?.[1] ??
  html.match(new RegExp(`<meta[^>]*content="([^"]*)"[^>]*${attr}="${name}"`))?.[1] ??
  '';
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
const types = (node) => (Array.isArray(node) ? node.flatMap(types) : node && typeof node === 'object' ? [].concat(node['@type'] ?? []) : []);

const routes = [];
for (const file of htmlFiles) {
  const route = routeOf(file);
  const page = route;
  const html = readFileSync(file, 'utf8');
  const is404 = route === '/404';
  routes.push({ route, noindex: /name="robots" content="noindex/.test(html) });

  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '').trim();
  if (!title) fail(page, 'sem <title>');
  else if (title.length > 60) fail(page, `title com ${title.length} caracteres (maximo 60)`);

  const desc = decode(meta(html, 'name', 'description'));
  if (!desc) fail(page, 'sem meta description');
  else if (desc.length < 140 || desc.length > 160) fail(page, `description com ${desc.length} caracteres (de 140 a 160)`);

  if (!/<html[^>]*lang="pt-BR"/.test(html)) fail(page, 'html sem lang="pt-BR"');
  if (!/<meta name="viewport"/.test(html)) fail(page, 'sem viewport');

  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '';
  const expected = `${site}${route === '/' ? '/' : route}`;
  if (!canonical) fail(page, 'sem canonical');
  else if (!is404 && canonical.replace(/\/$/, '') !== expected.replace(/\/$/, '')) fail(page, `canonical ${canonical} diferente de ${expected}`);

  const noindex = /name="robots" content="noindex/.test(html);
  if (production && !is404 && noindex) fail(page, 'noindex em pagina publica (producao)');
  if (production && is404 && !noindex) fail(page, '404 deveria ter noindex');
  if (!production && !noindex) fail(page, 'preview sem noindex');
  // Itens provisorios marcados no codigo com data-golive-blocker impedem o go-live (foto, politica de privacidade...)
  for (const m of html.matchAll(/data-golive-blocker="([^"]*)"/g)) {
    if (production) fail(page, `item provisorio que bloqueia o go-live: ${m[1]}`);
  }

  for (const prop of ['og:title', 'og:description', 'og:type', 'og:url', 'og:site_name', 'og:image', 'og:image:alt']) {
    if (!meta(html, 'property', prop)) fail(page, `sem ${prop}`);
  }
  if (!meta(html, 'name', 'twitter:card')) fail(page, 'sem twitter:card');
  const ogImage = meta(html, 'property', 'og:image');
  if (ogImage && !ogImage.startsWith('http')) fail(page, 'og:image nao e URL absoluta');
  if (ogImage && !exists(new URL(ogImage).pathname)) fail(page, `og:image ${ogImage} nao existe no dist`);

  const body = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
  const h1s = (body.match(/<h1[\s>]/g) ?? []).length;
  if (h1s !== 1) fail(page, `${h1s} elementos h1 (esperado 1)`);
  const imgNoAlt = (body.match(/<img\b(?![^>]*\balt=)[^>]*>/g) ?? []).length;
  if (imgNoAlt) fail(page, `${imgNoAlt} imagem(ns) sem alt`);
  const text = decode(body.replace(/<[^>]+>/g, ' '));
  if (/[—–]/.test(text)) fail(page, 'travessao no texto publico');
  if (/exemplo\.com/.test(html)) fail(page, 'dominio de exemplo no HTML');

  // JSON-LD
  const ldBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  let ld = [];
  for (const raw of ldBlocks) {
    try {
      ld = ld.concat(JSON.parse(raw));
    } catch {
      fail(page, 'JSON-LD invalido (nao faz parse)');
    }
  }
  const have = new Set(types(ld));
  const need = (t) => {
    if (!have.has(t)) fail(page, `JSON-LD sem ${t}`);
  };
  need('RealEstateAgent');
  need('WebSite');
  const cards = (body.match(/class="card[ "]/g) ?? []).length;
  if (route === '/') {
    if (cards > 0) need('ItemList');
  } else if (route === '/imoveis') {
    need('BreadcrumbList');
    if (cards > 0) need('ItemList');
  } else if (route.startsWith('/imoveis/')) {
    need('BreadcrumbList');
    need('Product');
    const product = ld.find((n) => n['@type'] === 'Product');
    const price = html.match(/class="detail__price[^>]*>([^<]*)</)?.[1]?.trim();
    if (product && price && !(product.offers && typeof product.offers.price === 'number' && product.offers.priceCurrency === 'BRL')) {
      fail(page, 'Product sem Offer valida (preco numerico e BRL)');
    }
  } else if (!is404) {
    need('BreadcrumbList');
    if (route === '/vender') need('FAQPage');
  }
  if (/streetAddress|"geo"|latitude|longitude/.test(ldBlocks.join(' '))) fail(page, 'JSON-LD com endereco de rua ou coordenadas (proibido)');

  // links internos
  for (const m of body.matchAll(/<a\b[^>]*\bhref="(\/[^"]*)"/g)) {
    const href = m[1];
    if (href.startsWith('//') || href.startsWith('/_astro') || /\.(png|jpe?g|webp|avif|svg|xml|txt|ico)$/.test(href)) continue;
    if (!exists(href)) fail(page, `link interno quebrado: ${href}`);
  }
}

// Sitemap
const sitemapIndex = join(dist, 'sitemap-index.xml');
if (!existsSync(sitemapIndex)) fail('/sitemap-index.xml', 'ausente');
const sitemapFile = join(dist, 'sitemap-0.xml');
if (existsSync(sitemapFile)) {
  const urls = [...readFileSync(sitemapFile, 'utf8').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  const publicRoutes = routes.filter((r) => r.route !== '/404' && !r.route.startsWith('/decisoes-'));
  if (urls.length !== publicRoutes.length) fail('/sitemap-0.xml', `${urls.length} URLs para ${publicRoutes.length} paginas publicas`);
  for (const u of urls) if (!u.startsWith(site)) fail('/sitemap-0.xml', `URL fora do dominio: ${u}`);
}

// robots.txt
const robotsPath = join(dist, 'robots.txt');
if (!existsSync(robotsPath)) fail('/robots.txt', 'ausente');
else {
  const robots = readFileSync(robotsPath, 'utf8');
  if (/Content-Signal/i.test(robots)) fail('/robots.txt', 'Content-Signal presente (quebra o Lighthouse SEO)');
  if (/exemplo\.com/.test(robots)) fail('/robots.txt', 'dominio de exemplo');
  if (production) {
    if (!/Allow: \//.test(robots) || /Disallow: \/\s*$/m.test(robots)) fail('/robots.txt', 'producao deve liberar o site');
    if (!robots.includes(`Sitemap: ${site}/sitemap-index.xml`)) fail('/robots.txt', 'Sitemap real ausente');
    if (!/Disallow: \/data\//.test(robots)) warn('/robots.txt', 'sem Disallow: /data/');
  } else if (!/Disallow: \/\s*$/m.test(robots)) fail('/robots.txt', 'preview deve bloquear buscadores');
}

// llms.txt
const llmsPath = join(dist, 'llms.txt');
if (!existsSync(llmsPath)) fail('/llms.txt', 'ausente');
else {
  const llms = readFileSync(llmsPath, 'utf8');
  if (!/^# .+/m.test(llms)) fail('/llms.txt', 'sem H1');
  if (llms.trim().length < 50) fail('/llms.txt', 'menos de 50 caracteres');
  const links = [...llms.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map((m) => m[1]);
  if (!links.length) fail('/llms.txt', 'sem link em Markdown');
  for (const link of links) {
    if (!link.startsWith(site)) fail('/llms.txt', `link fora do dominio: ${link}`);
    else if (!exists(new URL(link).pathname)) fail('/llms.txt', `link para pagina inexistente: ${link}`);
  }
}

const erros = problems.filter((p) => p.level === 'erro');
const avisos = problems.filter((p) => p.level === 'aviso');
console.log(`[check-seo] modo ${production ? 'PRODUCAO' : 'PREVIEW'} · ${htmlFiles.length} paginas · site ${site}`);
for (const p of problems) console.log(`  ${p.level === 'erro' ? 'ERRO ' : 'aviso'} ${p.page}: ${p.msg}`);
console.log(`[check-seo] ${erros.length} erro(s), ${avisos.length} aviso(s)`);
process.exit(erros.length ? 1 : 0);
