/**
 * Configuracao do site Flavio Braga. Nao colocar segredos aqui.
 * Textos publicos: ver clientes/flavio-braga/projetos/flavio-braga-site/copy.md
 */
export const site = {
  name: 'Flávio Braga Consultoria Imobiliária',
  shortName: 'Flávio Braga',
  tagline: 'Seu patrimônio merece critério, discrição e segurança.',
  eyebrow: 'Consultoria Imobiliária · BH Centro-Sul e Nova Lima',
  domain: 'https://flaviobragaimoveis.com.br',
  locale: 'pt-BR',
  creci: 'CRECI-MG 64.193-F',
  areaServed: ['Belo Horizonte', 'Nova Lima'],
  /** meta theme-color nao aceita var(); mesmo valor de --color-primary (brand.json). */
  themeColor: '#0D1936',
  whatsapp: {
    number: '5531995453541',
    message: 'Olá, Flávio. Vim pelo seu site e gostaria de conversar sobre imóveis.',
  },
  contact: {
    email: 'flaviobragaimoveis@gmail.com',
    phone: '(31) 99545-3541',
  },
  social: {
    instagram: 'https://www.instagram.com/flaviobragaimoveis',
    facebook: '',
    linkedin: '',
  },
} as const;

export type SiteConfig = typeof site;
