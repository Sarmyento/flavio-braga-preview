/**
 * Dados estruturados (JSON-LD) do site do Flavio. Regras (A23 seo-tecnico.md):
 * - nunca inventar endereco: so area de atuacao (cidades), sem rua;
 * - propriedade ausente e omitida, nunca preenchida com placeholder;
 * - itens de lista e fichas vem do feed real (nunca texto solto).
 */
import type { SiteConfig } from '../config/site';
import type { Listing } from './listings';
import { metaDescription } from './listings';

const CONTEXT = 'https://schema.org';

export interface Crumb {
  name: string;
  path: string;
}

export const agentId = (origin: string) => `${origin}/#corretor`;
export const websiteId = (origin: string) => `${origin}/#site`;

const abs = (origin: string, value: string) => (value.startsWith('/') ? `${origin}${value}` : value);

export function agentJsonLd(site: SiteConfig, origin: string) {
  const sameAs = Object.values(site.social).filter(Boolean);
  return {
    '@context': CONTEXT,
    '@type': 'RealEstateAgent',
    '@id': agentId(origin),
    name: site.name,
    url: origin,
    logo: `${origin}/logo-flavio-braga.png`,
    slogan: site.tagline,
    telephone: '+55 31 99545-3541',
    email: site.contact.email,
    identifier: { '@type': 'PropertyValue', name: 'CRECI', value: 'MG 64.193-F' },
    areaServed: site.areaServed.map((name) => ({ '@type': 'City', name })),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

export function websiteJsonLd(site: SiteConfig, origin: string) {
  return {
    '@context': CONTEXT,
    '@type': 'WebSite',
    '@id': websiteId(origin),
    name: site.name,
    url: origin,
    inLanguage: site.locale,
    publisher: { '@id': agentId(origin) },
  };
}

export function breadcrumbJsonLd(crumbs: Crumb[], origin: string) {
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: `${origin}${crumb.path}`,
    })),
  };
}

/** Lista dos imoveis reais exibidos na pagina (Home e catalogo). */
export function itemListJsonLd(listings: Listing[], origin: string, name: string) {
  return {
    '@context': CONTEXT,
    '@type': 'ItemList',
    name,
    itemListElement: listings.map((listing, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: `${origin}/imoveis/${listing.slug}`,
      name: listing.title,
    })),
  };
}

/** Ficha de imovel: Product + Offer. Sem rua, sem coordenadas (discricao e LGPD). */
export function listingJsonLd(listing: Listing, origin: string) {
  const url = `${origin}/imoveis/${listing.slug}`;
  const props = [
    listing.area ? { name: 'Área', value: listing.area, unitCode: 'MTK' } : null,
    listing.bedrooms ? { name: 'Quartos', value: listing.bedrooms } : null,
    listing.suites ? { name: 'Suítes', value: listing.suites } : null,
    listing.parking ? { name: 'Vagas', value: listing.parking } : null,
    listing.neighborhood ? { name: 'Bairro', value: listing.neighborhood } : null,
    listing.city ? { name: 'Cidade', value: listing.city } : null,
  ].filter(Boolean) as Record<string, unknown>[];

  return {
    '@context': CONTEXT,
    '@type': 'Product',
    '@id': `${url}#imovel`,
    name: listing.title,
    sku: listing.id,
    category: listing.type,
    description: metaDescription(listing),
    url,
    ...(listing.images.length ? { image: listing.images.map((src) => abs(origin, src)) } : {}),
    ...(props.length ? { additionalProperty: props.map((p) => ({ '@type': 'PropertyValue', ...p })) } : {}),
    ...(listing.priceValue > 0
      ? {
          offers: {
            '@type': 'Offer',
            price: listing.priceValue,
            priceCurrency: 'BRL',
            url,
            availability: 'https://schema.org/InStock',
            seller: { '@id': agentId(origin) },
          },
        }
      : {}),
  };
}

export function faqJsonLd(items: { question: string; answer: string }[]) {
  return {
    '@context': CONTEXT,
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}
