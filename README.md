# Flávio Braga Consultoria Imobiliária: prévia do site

**Prévia interna, não é o site final.** Os imóveis são de exemplo (feed fictício), a foto do Flávio e a política de privacidade ainda são provisórias, e a página sai com `noindex` (não aparece em buscadores).

Prévia: https://sarmyento.github.io/flavio-braga-preview/

Astro estático. O deploy desta prévia é o workflow `.github/workflows/deploy-pages.yml` (branch `gh-pages`). O site de produção (domínio próprio, feed real) é publicado à parte.

```bash
npm ci
npm run dev        # http://localhost:4321
npm run build      # gera dist/ (noindex por padrão)
npm run check:seo
npm run check:qa
```
