# Regras de cálculo

Este documento define o comportamento da lógica pura em `src/lib/calculator.ts`.

- **Ordem das operações:** multiplicação e divisão têm precedência sobre soma e subtração; operadores de mesma precedência são resolvidos da esquerda para a direita. Exemplo: `2 + 3 × 4 = 14` e `2 + 3 × 4 − 5 ÷ 2 = 11,5`.
- **Encadeamento:** o operador pressionado na sequência monta a expressão; o cálculo é resolvido em `=`. Exemplo: `2 + 3 × 4 =` resulta em `14`.
- **Decimais:** é aceito um único separador por número, digitado como vírgula ou ponto e exibido como vírgula. Exemplo: `0,5`.
- **Entrada:** até 12 dígitos por número; zeros à esquerda são substituídos naturalmente (`007` vira `7`). Após `=`, digitar um número começa uma nova conta; digitar um operador continua a partir do resultado.
- **Resultados:** arredondamento para 12 algarismos significativos para remover ruído de ponto flutuante. Exemplo: `0,1 + 0,2 = 0,3`.
- **Exibição sem notação científica:** resultados e expressões usam sempre notação decimal comum, com vírgula e sem expoente (`0,0000001`, nunca `1e-7`).
  - Faixa exibível: zero ou módulo entre `10^-12` (inclusive) e `10^24` (exclusive).
  - Exemplos dentro da faixa: `999999999999 × 999999999999 = 999999999998000000000000` e `1 ÷ 999999999999 = 0,000000000001`.
  - Resultados finitos fora da faixa (módulo menor que `10^-12` e diferente de zero, ou maior ou igual a `10^24`) mostram `Erro` e bloqueiam novas entradas até limpar (C/AC) ou apagar. O mesmo vale quando `%` ou uma porcentagem relativa leva a um valor fora da faixa.
  - Resultados não finitos (estouro da conta binária) também mostram `Erro`; `Infinity`, `NaN` e expoentes nunca aparecem na tela.
- **Divisão por zero:** mostra `Erro` e bloqueia novas entradas até o usuário limpar (C/AC) ou usar apagar. Nunca exibe `Infinity` ou `NaN`.
- **Porcentagem (`%`):**
  - sem operador pendente, ou com `×` ou `÷`, o valor atual é dividido por 100 (`50% = 0,5`; `200 × 10% = 20`);
  - após `+` ou `−`, a porcentagem é calculada sobre o valor acumulado à esquerda (`200 + 10% = 220`; `200 − 10% = 180`).
- **Trocar sinal (`±`):** inverte o sinal do número atual; após um operador, inicia um operando negativo (`5 × ± 2 = -10`). Zero nunca aparece como `-0`: `±` sobre `0` não altera a entrada (continua `0`).
- **Apagar último dígito:** remove o último caractere do número em edição; após um operador ou resultado, zera a entrada atual. Durante um erro, volta ao estado inicial.
- **Limpar (`C`/`AC`):** mostra `AC` quando a entrada atual já está zerada, e `C` caso contrário. `C` limpa apenas a entrada atual, mantendo a expressão pendente; `AC` limpa toda a conta. Após `C`, o botão passa a `AC`.
- **Igual (`=`):** com um operador pendente e sem novo operando digitado, usa o valor exibido como segundo operando. Pressionar `=` novamente mantém o resultado e não repete a operação.
- **Teclado:** dígitos `0–9`, `.` ou `,`, `+`, `-`, `*` (ou `x`/`X`), `/`, `Enter`/`=`, `Backspace`, `Esc`/`Delete` e `%` acionam as mesmas ações dos botões. Atalhos com Ctrl, Alt ou Meta são ignorados. Teclas pressionadas antes de o React montar ficam em uma fila curta (até 100 teclas, capturadas por um script em `index.html`) e são aplicadas em ordem assim que a calculadora monta.
- **Acessibilidade das teclas:** o nome acessível de cada botão contém o texto visível (WCAG 2.5.3). Dígitos usam o próprio número como nome; teclas de símbolo e a tecla C/AC usam nomes como `Somar +`, `Multiplicar ×`, `Porcentagem %`, `Calcular resultado =`, `AC: limpar toda a conta` e `C: limpar a entrada atual`.
