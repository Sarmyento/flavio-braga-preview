/**
 * Gera public/robots.txt conforme PUBLIC_ENV.
 * - Padrao (sem PUBLIC_ENV ou diferente de "production"): preview, bloqueia buscadores.
 * - PUBLIC_ENV=production: libera tudo e aponta o sitemap real.
 *
 * Trava de seguranca: enquanto o feed for mock ou o go-live nao tiver sido autorizado pelo Cristiano,
 * o build sai com Disallow e noindex. Producao exige PUBLIC_ENV=production de forma explicita.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const production = process.env.PUBLIC_ENV === 'production';
const site = (process.env.PUBLIC_SITE_URL ?? 'https://flaviobragaimoveis.com.br').replace(/\/$/, '');

const body = production
  ? `User-agent: *\nAllow: /\nDisallow: /data/\n\nSitemap: ${site}/sitemap-index.xml\n`
  : `# PREVIEW: nao indexar. Producao exige PUBLIC_ENV=production.\nUser-agent: *\nDisallow: /\n`;

writeFileSync(resolve(process.cwd(), 'public/robots.txt'), body, 'utf8');
console.log(`[robots] ${production ? 'PRODUCAO (indexavel)' : 'PREVIEW (Disallow: /)'} -> public/robots.txt`);
