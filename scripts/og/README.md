# Imagem de compartilhamento (OG)

`og.html` gera `public/og-default.png` (1200 x 630) com as fontes e cores da marca (Marinho, Dourado, Linho). Sem logo: a logo original so vale em fundo claro.

Para regerar depois de mudar o texto ou a marca (Windows, Chrome instalado):

```powershell
$html = (Resolve-Path scripts\og\og.html).Path
$tmp = "$env:TEMP\flavio-og-raw.png"
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,630 "--user-data-dir=$env:TEMP\flavio-og-profile" "--screenshot=$tmp" "file:///$($html -replace '\','/')"
node -e "require('sharp')(process.argv[1]).resize(1200,630,{fit:'cover',position:'top'}).png({compressionLevel:9,palette:true,quality:92}).toFile('public/og-default.png')" $tmp
```

Depois confira o resultado e rode `npm run build && npm run check:seo`.
