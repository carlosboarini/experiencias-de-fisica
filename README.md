# Experiências de Física — Professor Mateus

Nova versão estática, rápida, responsiva e **100% gratuita para hospedar** do acervo **Experiências de Física**, reunindo todos os **86 experimentos** originais com busca instantânea, filtros por área e subtema, roteiros estruturados com checklist de materiais, modo escuro, impressão limpa e visualização integrada dos PDFs originais no Google Drive.

---

## O que foi aprimorado em relação ao Google Sites

- **Ortografia e créditos revisados:** corrigidos *"Experiências e Descobertas com Professor Mateus"* e *"Todos os créditos originais ao G.E.F. — Grupo de Experimentação em Física (UNESP)"*.
- **Identidade visual coesa e sem marcas d'água:** brasão limpo e 6 ilustrações temáticas em alta definição no mesmo estilo editorial azul-marinho e âmbar, sem cortes de banner nem faixas cinzas.
- **Navegação unificada e responsiva:** barra superior limpa (sem menu lateral truncado), com menu deslizante no celular e ordem consistente entre áreas e cards (`Mecânica`, `Óptica`, `Eletricidade`, `Magnetismo`, `Eletromagnetismo`, `Termodinâmica`).
- **Busca inteligente e organização de Mecânica:** busca sem acento por título, código (`M13`), objetivo, explicação ou **material** (ex.: `garrafa pet`, `bexiga`, `ímã`); Mecânica dividida em 6 subtemas (*Inércia e Atrito*, *Leis de Newton*, *Queda Livre*, *Rotação e Máquinas Simples*, *Energia e Colisões*, *Hidrostática*).
- **Roteiros completos direto no site:** checklist interativo de materiais, passo a passo numerado, explicação física recolhível, anexos (ex.: Dinamômetro e Lamparinas), botão de impressão e aba com o PDF original embutido.
- **Seções de apoio:** guia **Orientações de Segurança** (com filtro rápido *"Sem fogo/calor"*) e seção **Sobre o Projeto & Professor Mateus**.

---

## Como hospedar gratuitamente (custo zero)

Por ser um site **100% estático** (HTML, CSS, JavaScript e JSON/imagens locais, sem servidor nem banco de dados), ele pode ser publicado sem custo em qualquer uma destas plataformas:

### Opção 1: GitHub Pages (Recomendado — workflow já incluído)

1. Crie um repositório público no GitHub (por exemplo, `experiencias-de-fisica`).
2. Envie os arquivos desta pasta para a branch `main`.
3. No repositório do GitHub, acesse **Settings → Pages → Build and deployment → Source** e selecione **GitHub Actions**.
4. O arquivo `.github/workflows/deploy-pages.yml` já incluído publicará o site automaticamente em:
   `https://<seu-usuario>.github.io/experiencias-de-fisica/`

### Opção 2: Cloudflare Pages (Largura de banda ilimitada grátis)

1. Acesse [pages.cloudflare.com](https://pages.cloudflare.com/) e conecte seu repositório do GitHub (ou faça upload direto da pasta).
2. Deixe **Build command** em branco e **Build output directory** como `/`.
3. Publique gratuitamente com HTTPS automático.

### Opção 3: Netlify Drop (Publicação sem usar Git)

1. Acesse [app.netlify.com/drop](https://app.netlify.com/drop).
2. Arraste a pasta `experiencias-de-fisica` inteira para a página.
3. O site fica online imediatamente com URL gratuita e HTTPS.

---

## Como atualizar ou adicionar experimentos

1. Os dados estruturados estão em [`data/experiments.json`](data/experiments.json) e [`data/experiments.js`](data/experiments.js).
2. Para regerar a partir da pasta original do Google Drive (`SITE DE EXPERIÊNCIAS`), execute:

```bash
python3 scripts/extract_catalog.py
```

3. Caso adicione ou edite experimentos manualmente, mantenha `data/experiments.json` e `data/experiments.js` sincronizados (ou rode o script de extração novamente).
