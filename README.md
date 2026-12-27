# regex-railroad-lab

Guia interativo offline para ler, depurar e testar expressões regulares com diagramas railroad em SVG, destaque de grupos de captura, suíte de casos e análise estática de risco de ReDoS.

## Como ler o diagrama railroad

- Da esquerda para a direita: sequência obrigatória de elementos.
- Desvio para cima: o elemento é opcional (quantificadores `?` ou `*`).
- Laço por baixo: repetição (quantificadores `+`, `*` ou `{m,n}`). Laços marcados como `(lazy)` usam o modificador `?`.
- Ramos paralelos: alternância (`|`).
- Molduras tracejadas: grupos de captura (`grupo #N`), grupos nomeados, não-capturantes ou lookarounds.

## Recursos

- Parser recursivo próprio em `js/regex-ast.js` (classes, grupos, alternâncias, quantificadores greedy/lazy e âncoras).
- Renderização vetorial SVG em `js/railroad-svg.js` com zoom e exportação direta.
- Análise estática em `js/redos-check.js` detectando quantificadores aninhados (ex.: `(a+)+`), alternâncias sobrepostas e quantificadores adjacentes sobre classes amplas.
- Destaque de ocorrências e grupos de captura por cor em tempo real.
- Suíte de testes com casos que devem casar e não devem casar.
- 10 presets prontos: SemVer 2.0, Data ISO-8601, UUID v4, IPv4, CPF (formato), Log Nginx, Slug URL, Cor Hexadecimal, E-mail básico e exemplo de ReDoS.

## Prevenção de ReDoS

Quando o analisador classifica o padrão como risco alto, a execução automática sobre o texto e a suíte é pausada para evitar travamento da aba. Reescreva loops aninhados como `(a+)+` em formas determinísticas (`a+`) ou remova ambiguidade entre ramos de alternâncias repetidas.

## Publicação na Vercel e GitHub Pages

O projeto inclui `vercel.json` com headers de segurança prontos (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` e `Cross-Origin-Resource-Policy`).

- Vercel via CLI: `vercel --prod` na raiz do projeto.
- Vercel via GitHub: importe o repositório diretamente no painel da Vercel (site estático sem etapa de build).
- GitHub Pages: publique a branch principal com o diretório raiz (`/`).

## Verificação

```bash
python3 tests/verify.py
```

## Licença

MIT (c) 2026 Carlos.
