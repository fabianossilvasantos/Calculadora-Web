# Calculadora

Uma calculadora de uma página só para contas do dia a dia, feita como projeto de portfólio.

![Tela da calculadora](image.png)

## O que ela faz

- Quatro operações com precedência correta (`2 + 3 × 4 = 14`), decimais com vírgula ou ponto e porcentagem que segue o contexto (`200 + 10% = 220`, `200 × 10% = 20`).
- Troca de sinal, limpar (C/AC), apagar o último dígito, limite de 12 dígitos e arredondamento que esconde o ruído da conta binária (`0,1 + 0,2 = 0,3`).
- Divisão por zero mostra `Erro` em vez de `Infinity`, e todo botão também responde pelo teclado.
- Resultados sempre em decimal comum, nunca em notação científica (`0,0000001`, e não `1e-7`), até 24 dígitos; o que passar dessa faixa mostra `Erro`.
- Teclas digitadas enquanto a página ainda carrega entram numa fila e são aplicadas assim que a calculadora fica pronta.
- Responsiva em 320, 768 e 1280 px, com aviso para leitor de tela, foco visível e contraste AA.

## Tecnologias

React 19, TypeScript em modo estrito, Vite, Tailwind CSS v4 (pelo plugin oficial do Vite), Vitest nos testes e oxlint na checagem de estilo.

## Rodando localmente

Você precisa de Node.js 22.22.2+, 24.15+ ou 26+, com npm. Nesta pasta:

```bash
npm install
npm run dev
```

O Vite mostra o endereço local, normalmente `http://localhost:5173`.

| Comando | O que faz |
| --- | --- |
| `npm run build` | Checa os tipos e gera o site estático em `dist/` |
| `npm run preview` | Serve localmente a versão de produção |
| `npm test` | Roda a suíte do Vitest (unidade e componente) |
| `npm run test:unit` | Testes de unidade da lógica de cálculo |
| `npm run test:component` | Testes de componente da interface |
| `npm run test:e2e` | Testes ponta a ponta e de acessibilidade no Chromium, Firefox e WebKit |
| `npm run test:all` | Testes de unidade, componente e ponta a ponta |
| `npm run lint` | Checa o código com oxlint |
| `npm run typecheck` | Checa os tipos sem gerar arquivos |

## Testes

Testes de unidade e de componente usam Vitest com Testing Library no jsdom. Os testes ponta a ponta usam Playwright no Chromium, Firefox e WebKit: cobrem os fluxos principais, o uso pelo teclado, o layout em 320, 768 e 1280 px e a acessibilidade com axe-core. O script de E2E gera o build e sobe a versão de produção sozinho.

Instale os navegadores do Playwright uma vez antes da primeira rodada de E2E:

```bash
npx playwright install chromium firefox webkit
```

Para rodar a suíte também no Microsoft Edge (usa o Edge instalado no sistema), defina `PW_EDGE=1`:

```bash
PW_EDGE=1 npm run test:e2e          # bash
$env:PW_EDGE=1; npm run test:e2e    # PowerShell
```

## Teclado

`0`–`9` números · `.` ou `,` decimal · `+` `-` `*` `/` operadores (`x` também multiplica) · `Enter` ou `=` resultado · `Backspace` apaga o último dígito · `Esc` ou `Delete` limpa · `%` porcentagem.

## Estrutura

```
src/lib/calculator.ts          lógica de cálculo pura
src/lib/keyboard.ts            mapa de tecla para ação
src/components/Calculator.tsx  tela e botões
e2e/calculator.spec.ts         testes ponta a ponta (Playwright)
docs/regras-de-calculo.md      regras de cálculo detalhadas
```

## Versões

O projeto usa [Versionamento Semântico](https://semver.org/lang/pt-BR/). As mudanças de cada versão estão no [CHANGELOG.md](CHANGELOG.md).

## Licença

MIT. Veja [LICENSE](LICENSE). Autor: Fabiano.
