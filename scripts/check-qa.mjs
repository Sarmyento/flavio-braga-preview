/**
 * Varreduras de marca, custo e higiene do build em dist/ (A13 + A23 qa-gates). Uso: npm run build && npm run check:qa
 * Cobre: identidade do cliente (zero Sarmy), anti-custo (nenhum valor de producao nem ferramenta), anti-travessao,
 * comentarios internos no HTML, links do WhatsApp, Google Fonts e padroes de segredo. Sai com 1 se houver erro.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const dist = resolve(process.cwd(), 'dist');
if (!existsSync(dist)) {
  console.error('dist/ nao existe. Rode npm run build antes.');
  process.exit(1);
}
const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    const f = join(d, n);
    return statSync(f).isDirectory() ? walk(f) : [f];
  });
const files = walk(dist);
const pages = files.filter((f) => f.endsWith('.html'));
const texts = files.filter((f) => /\.(html|css|js|txt|svg|json|webmanifest)$/.test(f));
const erros = [];
const err = (file, msg) => erros.push(`${relative(dist, file)}: ${msg}`);

const WA_NUMBER = '5531995453541';

for (const file of pages) {
  const html = readFileSync(file, 'utf8');

  // Anti-custo: tira os precos de imovel (listagem real) e procura qualquer outro valor em R$ ou US$.
  const semPrecos = html
    .replace(/<(p|span|div)[^>]*class="[^"]*(card__price|detail__price)[^"]*"[^>]*>[\s\S]*?<\/\1>/g, '')
    .replace(/<script[\s\S]*?<\/script>/g, '');
  const valor = semPrecos.match(/(R\$|US\$)\s?\d[\d.,]*/);
  if (valor) err(file, `valor monetario fora de preco de imovel: "${valor[0]}"`);

  const ferramenta = html.match(/\b(elevenlabs|heygen|higgsfield|kling|aiml|freepik|runway|midjourney|gemini|remotion)\b/i);
  if (ferramenta) err(file, `nome de ferramenta de producao: "${ferramenta[0]}"`);
  const custo = html.match(/\b(cr[eé]ditos? de ia|centavos|custou|gastei|gerei \d+|tentativas?)\b/i);
  if (custo) err(file, `termo de custo ou consumo: "${custo[0]}"`);

  // Identidade do cliente
  const sarmy = html.match(/sarmy/i);
  if (sarmy) err(file, 'mencao a Sarmy no HTML publico');

  if (/[—–]/.test(html)) err(file, 'travessao (inclui atributos e JSON-LD)');

  for (const m of html.matchAll(/<!--([\s\S]*?)-->/g)) {
    if (!/^\s*email_o(ff|n)\s*$/.test(m[1])) err(file, `comentario HTML publico: "${m[1].trim().slice(0, 50)}"`);
  }

  // WhatsApp: numero unico e abertura segura
  for (const m of html.matchAll(/https:\/\/wa\.me\/(\d+)/g)) {
    if (m[1] !== WA_NUMBER) err(file, `numero de WhatsApp inesperado: ${m[1]}`);
  }
  for (const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    if (!/rel="[^"]*noopener/.test(m[0])) err(file, 'link target=_blank sem rel=noopener');
  }
}

for (const file of texts) {
  const rel = relative(dist, file).replace(/\\/g, '/');
  if (rel.startsWith('data/')) continue; // copia do feed (no go-live e o feed real do CRM)
  const txt = readFileSync(file, 'utf8');
  const marca = txt.match(/9994CE|131517|F5F5F5|Urbanist/i);
  if (marca) err(file, `identidade proibida: ${marca[0]}`);
  if (/fonts\.(googleapis|gstatic)\.com/.test(txt)) err(file, 'Google Fonts por CDN');
  const segredo = txt.match(/(api[_-]?key|secret|passw(or)?d|BEGIN (RSA|OPENSSH|PRIVATE)|sk-[a-z0-9]{16}|AKIA[0-9A-Z]{12}|ghp_[A-Za-z0-9]{16}|bearer\s+[a-z0-9._-]{12})/i);
  if (segredo) err(file, `padrao de segredo: ${segredo[0]}`);
}

console.log(`[check-qa] ${pages.length} paginas, ${texts.length} arquivos de texto varridos`);
for (const e of erros) console.log(`  ERRO ${e}`);
console.log(`[check-qa] ${erros.length} erro(s)`);
process.exit(erros.length ? 1 : 0);
