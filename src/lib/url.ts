/**
 * Prefixa caminhos internos com o `base` do Astro (BASE_URL).
 * Em producao (dominio proprio) o base e "/" e nada muda; na previa em GitHub Pages
 * o site vive em /<repo>/, entao todo link interno precisa do prefixo.
 * Valores que nao comecam com "/" (URLs externas, mailto:, tel:) passam sem alteracao.
 */
export function withBase(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}${path}`;
}

/** Remove o base do pathname atual (para comparar com os hrefs da navegacao). */
export function stripBase(pathname: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const rest = base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname;
  return rest.replace(/\/$/, '') || '/';
}
