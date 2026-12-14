/**
 * Imoveis do site: le public/data/listings.xml (copiado do feed XML-FEED-v1 do Sarmy CRM no prebuild).
 * Contrato: sarmy-crm/docs/XML-FEED-v1.md. Parser derivado de sites-clientes/tete-santos/src/lib/listings.ts,
 * com decodificacao de entidades XML (o da Tete nao decodifica `&amp;` nas URLs).
 *
 * Decisoes do site do Flavio (2026-12-01):
 * - preco sempre visivel (campo `price`);
 * - rua e mapa nunca sao exibidos (discricao): so bairro e cidade;
 * - sem campo de operacao no feed v1, entao os filtros sao cidade, bairro e tipo.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { withBase } from './url';

export interface Listing {
  id: string;
  slug: string;
  title: string;
  neighborhood: string;
  city: string;
  state: string;
  price: string;
  priceValue: number;
  bedrooms: number;
  suites: number;
  area: number;
  parking: number;
  type: string;
  image: string;
  images: string[];
  description: string;
  features: string[];
  featured: boolean;
}

export interface FeedMeta {
  source: string;
  generated: string;
  isMock: boolean;
}

function decodeXml(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function getTag(block: string, tag: string): string {
  const raw = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1] ?? '';
  const cdata = raw.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
  return (cdata ? cdata[1] : decodeXml(raw)).trim();
}

function splitPipe(value: string): string[] {
  return value ? value.split('|').map((item) => item.trim()).filter(Boolean) : [];
}

interface Parsed {
  meta: FeedMeta;
  listings: Listing[];
}

let cache: Parsed | null = null;

function load(): Parsed {
  if (cache) return cache;

  const path = resolve(process.cwd(), 'public/data/listings.xml');
  const xml = existsSync(path) ? readFileSync(path, 'utf8') : '';
  const source = xml.match(/<listings[^>]*\ssource="([^"]*)"/)?.[1] ?? 'desconhecido';
  const generated = xml.match(/<listings[^>]*\sgenerated="([^"]*)"/)?.[1] ?? '';
  const meta: FeedMeta = { source, generated, isMock: source !== 'sarmy-crm' };

  // Trava de seguranca: producao nunca sai com feed de exemplo.
  if (import.meta.env.PUBLIC_ENV === 'production' && meta.isMock) {
    throw new Error(
      `[listings] Build de producao com feed que nao e do CRM (source="${source}"). ` +
        'Defina LISTINGS_FEED_URL com o feed real do Sarmy CRM antes de PUBLIC_ENV=production.',
    );
  }

  const listings = [...xml.matchAll(/<listing>([\s\S]*?)<\/listing>/g)].map((match) => {
    const block = match[1];
    const id = getTag(block, 'id');
    const image = getTag(block, 'image');
    const gallery = splitPipe(getTag(block, 'images'));
    const images = gallery.length ? gallery : image ? [image] : [];
    const price = getTag(block, 'price');
    const priceValue = Number(getTag(block, 'price_value')) || 0;

    return {
      id,
      slug: id.toLowerCase(),
      title: getTag(block, 'title'),
      neighborhood: getTag(block, 'neighborhood'),
      city: getTag(block, 'city'),
      state: getTag(block, 'state') || 'MG',
      price: price || (priceValue ? formatPrice(priceValue) : ''),
      priceValue,
      bedrooms: Number(getTag(block, 'bedrooms')) || 0,
      suites: Number(getTag(block, 'suites')) || 0,
      area: Number(getTag(block, 'area')) || 0,
      parking: Number(getTag(block, 'parking')) || 0,
      type: getTag(block, 'type'),
      image,
      images,
      description: getTag(block, 'description'),
      features: splitPipe(getTag(block, 'features')),
      featured: getTag(block, 'featured') === 'true',
    } satisfies Listing;
  });

  cache = { meta, listings: listings.filter((item) => item.id && item.slug) };
  return cache;
}

export function formatPrice(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value);
}

export function getFeedMeta(): FeedMeta {
  return load().meta;
}

/**
 * Ordem do site: a ordem do feed, sem reordenar. O CRM entrega o feed por `updated_at DESC`
 * (mais recente primeiro; site-feed.service.ts, fetchFeedProperties). O XML-FEED-v1 nao tem campo de data
 * nem de origem (proprio ou comunidade). Decisao (02/12/2026): o Flavio participa da comunidade e os imoveis
 * dele tem prioridade. O site nao reordena: quem garante "proprios primeiro" e o CRM, ordenando o feed por
 * origem e depois por updated_at DESC (pendente no CRM; ate la a ordem do feed mistura os dois grupos).
 */
export function getListings(options?: { limit?: number; featuredOnly?: boolean; excludeSlug?: string }): Listing[] {
  let items = [...load().listings];
  if (options?.featuredOnly) items = items.filter((item) => item.featured);
  if (options?.excludeSlug) items = items.filter((item) => item.slug !== options.excludeSlug);
  return options?.limit ? items.slice(0, options.limit) : items;
}

/** "Veja tambem": mesmo tipo e mesma cidade primeiro, depois o preco mais proximo (curadoria, nao lista fixa). */
export function getRelatedListings(listing: Listing, limit = 3): Listing[] {
  return load()
    .listings.filter((item) => item.slug !== listing.slug)
    .map((item) => ({
      item,
      score: (item.type === listing.type ? 2 : 0) + (item.city === listing.city ? 1 : 0),
      gap: Math.abs(item.priceValue - listing.priceValue),
    }))
    .sort((a, b) => b.score - a.score || a.gap - b.gap)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function getListingBySlug(slug: string): Listing | undefined {
  return load().listings.find((item) => item.slug === slug.toLowerCase());
}

export function getFilterOptions(items: Listing[]) {
  const uniq = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return {
    cities: uniq(items.map((i) => i.city)),
    neighborhoods: uniq(items.map((i) => i.neighborhood)),
    types: uniq(items.map((i) => i.type)),
  };
}

/** Nome da foto na transicao entre paginas (card e detalhe usam o mesmo). Identificador CSS valido. */
export function fotoTransitionName(slug: string): string {
  return `foto-${slug.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
}

export function listingHref(listing: Listing): string {
  return withBase(`/imoveis/${listing.slug}`);
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Linha tecnica do cartao e da ficha: so o que existe no feed. */
export function listingFacts(listing: Listing): string[] {
  return [
    listing.area ? `${listing.area} m²` : '',
    listing.bedrooms ? plural(listing.bedrooms, 'quarto', 'quartos') : '',
    listing.suites ? plural(listing.suites, 'suíte', 'suítes') : '',
    listing.parking ? plural(listing.parking, 'vaga', 'vagas') : '',
  ].filter(Boolean);
}

export function listingLocation(listing: Listing): string {
  return [listing.neighborhood, listing.city].filter(Boolean).join(' · ');
}

function publicAssetExists(webPath: string): boolean {
  if (!webPath.startsWith('/')) return false;
  try {
    return existsSync(join(process.cwd(), 'public', webPath.slice(1)));
  } catch {
    return false;
  }
}

export interface CardImage {
  src: string;
  srcSm: string;
  avif: string;
  avifSm: string;
  optimized: boolean;
}

/** Variantes geradas por scripts/optimize-listing-images.mjs: -card (800), -card-sm (400), AVIF quando existir. */
export function cardImage(listing: Listing): CardImage | null {
  if (!listing.image) return null;
  const optimized = listing.image.includes('-card.webp');
  if (!optimized) return { src: listing.image, srcSm: listing.image, avif: '', avifSm: '', optimized: false };
  const srcSm = listing.image.replace('-card.webp', '-card-sm.webp');
  const avif = listing.image.replace('-card.webp', '-card.avif');
  const avifSm = listing.image.replace('-card.webp', '-card-sm.avif');
  return {
    src: listing.image,
    srcSm,
    avif: publicAssetExists(avif) ? avif : '',
    avifSm: publicAssetExists(avifSm) ? avifSm : '',
    optimized: true,
  };
}

/** Miniatura da galeria a partir da URL de detalhe otimizada. */
export function thumbOf(src: string): string {
  return src.includes('-detail.webp') ? src.replace('-detail.webp', '-card-sm.webp') : src;
}

export function descriptionParagraphs(listing: Listing): string[] {
  return listing.description.split(/\n{1,}/).map((p) => p.trim()).filter(Boolean);
}

/** Titulo da pagina do imovel com ate 60 caracteres (A23 seo-tecnico.md). */
export function listingSeoTitle(listing: Listing): string {
  const brand = 'Flávio Braga';
  const candidates = [
    `${listing.title} em ${listing.neighborhood}, ${listing.city} | ${brand}`,
    `${listing.title} em ${listing.neighborhood} | ${brand}`,
    `${listing.title} | ${brand}`,
  ];
  const fit = candidates.find((c) => c.length <= 60);
  if (fit) return fit;
  const base = listing.title;
  return base.length <= 60 ? base : `${base.slice(0, 57).trimEnd()}...`;
}

/**
 * Meta description de 140 a 160 caracteres, montada so com dado real do imovel:
 * tipo e local, fatos tecnicos e o primeiro paragrafo da descricao do CRM; se ficar curta, ganha a assinatura.
 */
export function metaDescription(listing: Listing): string {
  const facts = listingFacts(listing).join(', ');
  const first = descriptionParagraphs(listing)[0] ?? '';
  let text = [`${listing.type} em ${listing.neighborhood}, ${listing.city}.`, facts && `${facts}.`, first]
    .filter(Boolean)
    .join(' ');
  for (const extra of ['Atendimento de Flávio Braga, CRECI-MG 64.193-F.', 'Fale com o Flávio pelo WhatsApp.']) {
    if (text.length >= 140) break;
    text = `${text} ${extra}`;
  }
  if (text.length <= 160) return text;
  const cut = text.slice(0, 157);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 120)).trimEnd()}...`;
}
