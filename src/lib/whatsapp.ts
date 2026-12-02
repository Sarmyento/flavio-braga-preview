import { site } from '../config/site';

/** Link do WhatsApp com mensagem pre-preenchida (copy.md, secao "Mensagens do WhatsApp"). */
export function whatsappUrl(message: string = site.whatsapp.message): string {
  return `https://wa.me/${site.whatsapp.number}?text=${encodeURIComponent(message)}`;
}

export const whatsappMessages = {
  padrao: site.whatsapp.message,
  vender: 'Olá, Flávio. Tenho um imóvel e gostaria de conversar sobre vendê-lo com discrição e segurança.',
  imovel: (codigo: string, titulo: string) =>
    `Olá, Flávio. Vi o imóvel ${codigo} (${titulo}) no seu site e gostaria de conversar.`,
} as const;
