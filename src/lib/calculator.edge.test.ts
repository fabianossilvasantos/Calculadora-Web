import { describe, expect, it } from 'vitest'
import {
  applyAction,
  createInitialState,
  evaluateTokens,
  getClearLabel,
  getDisplayValue,
  getExpression,
  type CalculatorAction,
  type CalculatorState,
  type Digit,
  type Operator,
} from './calculator'

const digit = (value: Digit): CalculatorAction => ({ type: 'digit', digit: value })
const decimal: CalculatorAction = { type: 'decimal' }
const equals: CalculatorAction = { type: 'equals' }
const percent: CalculatorAction = { type: 'percent' }
const toggleSign: CalculatorAction = { type: 'toggle-sign' }
const backspace: CalculatorAction = { type: 'backspace' }
const clear: CalculatorAction = { type: 'clear' }
const operator = (value: Operator): CalculatorAction => ({ type: 'operator', operator: value })

function press(
  actions: CalculatorAction[],
  initial: CalculatorState = createInitialState(),
): CalculatorState {
  return actions.reduce(applyAction, initial)
}

/** Types a raw string: digits, '.', '-' (toggle sign), '%', 'b' (backspace), 'c' (clear). */
function type(raw: string, initial: CalculatorState = createInitialState()): CalculatorState {
  return press(
    Array.from(raw, (char) => {
      if (char === '.') return decimal
      if (char === '-') return toggleSign
      if (char === '%') return percent
      if (char === 'b') return backspace
      if (char === 'c') return clear
      if (char === '~') return toggleSign
      return digit(char as Digit)
    }),
    initial,
  )
}

/** Runs a typed expression with + - * /, '~' for sign toggle and a final '='. */
function calc(expression: string): CalculatorState {
  let state = createInitialState()
  for (const char of expression) {
    if ('+-*/'.includes(char)) state = applyAction(state, operator(char as Operator))
    else if (char === '=') state = applyAction(state, equals)
    else state = type(char, state)
  }
  return state
}

describe('calculator logic: the four operations', () => {
  it('adds, subtracts, multiplies and divides integers', () => {
    expect(getDisplayValue(calc('9+4='))).toBe('13')
    expect(getDisplayValue(calc('9-14='))).toBe('-5')
    expect(getDisplayValue(calc('9*7='))).toBe('63')
    expect(getDisplayValue(calc('84/7='))).toBe('12')
  })

  it('handles zero in each operation', () => {
    expect(getDisplayValue(calc('0+0='))).toBe('0')
    expect(getDisplayValue(calc('0-7='))).toBe('-7')
    expect(getDisplayValue(calc('999999999999*0='))).toBe('0')
    expect(getDisplayValue(calc('0/5='))).toBe('0')
  })

  it('resolves multiplication and division before addition and subtraction', () => {
    expect(getDisplayValue(calc('10-6/2='))).toBe('7')
    expect(getDisplayValue(calc('2*3+4*5='))).toBe('26')
    expect(getDisplayValue(calc('100/5+6*2='))).toBe('32')
  })

  it('evaluates operators of the same precedence left to right', () => {
    expect(getDisplayValue(calc('20/5*2='))).toBe('8')
    expect(getDisplayValue(calc('10-3-2='))).toBe('5')
    expect(getDisplayValue(calc('8/4/2='))).toBe('1')
    expect(getDisplayValue(calc('100-20+5='))).toBe('85')
  })

  it('replaces the pending operator instead of stacking two in a row', () => {
    expect(getDisplayValue(calc('5*+2='))).toBe('7')
    expect(getDisplayValue(calc('5/*2='))).toBe('10')
    expect(getDisplayValue(calc('5-*2='))).toBe('10')
    expect(getExpression(calc('5*+2='))).toBe('5 + 2 =')
  })

  it('uses the displayed value as the second operand when equals follows an operator', () => {
    expect(getDisplayValue(calc('5+='))).toBe('10')
    expect(getExpression(calc('5+='))).toBe('5 + 5 =')
    expect(getDisplayValue(calc('2+3*4+='))).toBe('18')
  })

  it('chains operations starting from a result', () => {
    const six = calc('10-4=')
    const divided = press([operator('/'), digit('3'), equals], six)
    expect(getDisplayValue(divided)).toBe('2')
    expect(getExpression(divided)).toBe('6 ÷ 3 =')

    const multiplied = press([operator('*'), digit('4'), equals], six)
    expect(getDisplayValue(multiplied)).toBe('24')
  })

  it('starts a brand new calculation when a digit is typed after a result', () => {
    const result = calc('2+3=')
    const fresh = press([digit('9')], result)
    expect(getDisplayValue(fresh)).toBe('9')
    expect(getExpression(fresh)).toBe('')
    expect(fresh.tokens).toEqual([])
  })
})

describe('calculator logic: decimals and rounding', () => {
  it('starts a decimal with a leading zero after an operator', () => {
    const state = press([digit('5'), operator('+'), decimal, digit('5'), equals])
    expect(getDisplayValue(state)).toBe('5,5')
    expect(getExpression(state)).toBe('5 + 0,5 =')
  })

  it('accepts a leading decimal separator on a fresh entry', () => {
    const state = press([decimal, digit('5'), operator('+'), decimal, digit('5'), equals])
    expect(state.current).toBe('1')
    expect(getDisplayValue(state)).toBe('1')
  })

  it('ignores a second separator and keeps trailing dots usable', () => {
    expect(calc('1.2.3').current).toBe('1.23')
    expect(getDisplayValue(calc('5.+2='))).toBe('7')
    expect(getExpression(calc('5.+2='))).toBe('5 + 2 =')
  })

  it('rounds binary floating point noise away', () => {
    expect(getDisplayValue(calc('0.1+0.2='))).toBe('0,3')
    expect(getDisplayValue(calc('0.1*3='))).toBe('0,3')
    expect(getDisplayValue(calc('0.3-0.1='))).toBe('0,2')
    expect(getDisplayValue(calc('1.005*100='))).toBe('100,5')
  })

  it('rounds recurring decimals to 12 significant digits', () => {
    expect(getDisplayValue(calc('1/3='))).toBe('0,333333333333')
    expect(getDisplayValue(calc('2/3='))).toBe('0,666666666667')
    expect(getDisplayValue(calc('100/3='))).toBe('33,3333333333')
  })

  it('rounds results that grow beyond the 12 digit input limit', () => {
    expect(getDisplayValue(calc('123456789012+1='))).toBe('123456789013')
    expect(getDisplayValue(calc('999999999999+1='))).toBe('1000000000000')
  })
})

describe('calculator logic: digit limit', () => {
  it('blocks the 13th digit of an integer', () => {
    expect(type('1234567890123').current).toBe('123456789012')
  })

  it('counts the leading zero and decimal digits toward the limit', () => {
    expect(type('0.1234567890123').current).toBe('0.12345678901')
  })

  it('allows the separator after 12 digits but blocks further digits', () => {
    expect(type('123456789012.').current).toBe('123456789012.')
    expect(type('123456789012.5').current).toBe('123456789012.')
  })

  it('resets the counter for each new operand', () => {
    const state = calc('123456789012+123456789012=')
    expect(getDisplayValue(state)).toBe('246913578024')
  })
})

describe('calculator logic: percent', () => {
  it('divides by 100 with no pending operator', () => {
    expect(getDisplayValue(type('50%'))).toBe('0,5')
    expect(getDisplayValue(type('100%'))).toBe('1')
    expect(getDisplayValue(type('0%'))).toBe('0')
    expect(getDisplayValue(type('0.5%'))).toBe('0,005')
  })

  it('takes the percentage of the accumulated value after + and -', () => {
    expect(getDisplayValue(calc('50+10%='))).toBe('55')
    expect(getDisplayValue(calc('200+10%='))).toBe('220')
    expect(getDisplayValue(calc('200-10%='))).toBe('180')
  })

  it('divides by 100 after x and ÷', () => {
    expect(getDisplayValue(calc('200*10%='))).toBe('20')
    expect(getDisplayValue(calc('200/10%='))).toBe('2000')
  })

  it('does nothing while an operand is still awaited', () => {
    const state = press([digit('5'), operator('+'), percent])
    expect(getDisplayValue(state)).toBe('5')
    expect(getExpression(state)).toBe('5 +')
    expect(state.awaitingOperand).toBe(true)
    expect(getDisplayValue(press([digit('2'), equals], state))).toBe('7')
  })

  it('replaces the converted entry when a digit is typed next', () => {
    expect(type('50%7').current).toBe('7')
    expect(getDisplayValue(type('200+10%7'))).toBe('7')
  })

  it('keeps the sign when converting a negative value', () => {
    expect(getDisplayValue(type('50-%'))).toBe('-0,5')
  })
})

describe('calculator logic: sign toggle', () => {
  it('negates and restores a typed number', () => {
    expect(type('5-').current).toBe('-5')
    expect(type('5--').current).toBe('5')
    expect(getDisplayValue(type('0.5-'))).toBe('-0,5')
  })

  it('starts a negative operand right after an operator', () => {
    expect(getDisplayValue(calc('5*~2='))).toBe('-10')
    expect(getDisplayValue(calc('5+~3='))).toBe('2')
    expect(getExpression(calc('5*~2='))).toBe('5 × -2 =')
  })

  it('negates a result and keeps calculating with it', () => {
    const result = calc('5+3=')
    const negated = press([toggleSign], result)
    expect(getDisplayValue(negated)).toBe('-8')
    const continued = press([operator('*'), digit('2'), equals], negated)
    expect(getDisplayValue(continued)).toBe('-16')
    expect(getExpression(continued)).toBe('-8 × 2 =')
  })

  it('treats a negated zero as a numeric zero in operations', () => {
    expect(getDisplayValue(calc('~0+5='))).toBe('5')
    expect(getDisplayValue(calc('5*~0='))).toBe('0')
  })

  it('never displays negative zero after toggling the sign on zero', () => {
    expect(getDisplayValue(type('-'))).toBe('0')
    expect(getDisplayValue(type('--'))).toBe('0')
    expect(getDisplayValue(calc('5+~0='))).toBe('5')
  })
})

describe('calculator logic: clear, AC and backspace', () => {
  it('toggles between C and AC according to the entry', () => {
    expect(getClearLabel(createInitialState())).toBe('AC')
    expect(getClearLabel(type('5'))).toBe('C')
    expect(getClearLabel(type('5c'))).toBe('AC')
    expect(getClearLabel(type('0'))).toBe('AC')
  })

  it('C clears only the current entry and keeps the pending expression', () => {
    const cleared = calc('5+3c')
    expect(getDisplayValue(cleared)).toBe('0')
    expect(getExpression(cleared)).toBe('5 +')
    expect(getClearLabel(cleared)).toBe('AC')
    expect(getDisplayValue(press([digit('4'), equals], cleared))).toBe('9')
  })

  it('C pressed twice becomes AC and wipes the whole calculation', () => {
    const state = press([clear], press([clear], calc('5+3')))
    expect(getExpression(state)).toBe('')
    expect(state.tokens).toEqual([])
    expect(getDisplayValue(state)).toBe('0')
  })

  it('clears after an operator and keeps the operator pending', () => {
    const state = press([clear], press([digit('5'), operator('+')]))
    expect(state.awaitingOperand).toBe(false)
    expect(getExpression(state)).toBe('5 +')
    expect(getClearLabel(state)).toBe('AC')
    expect(getDisplayValue(press([digit('3'), equals], state))).toBe('8')
  })

  it('backspace removes one character at a time and floors at zero', () => {
    expect(type('123b').current).toBe('12')
    expect(type('1.5b').current).toBe('1.')
    expect(type('7b').current).toBe('0')
    expect(type('7bb').current).toBe('0')
    expect(type('5-b').current).toBe('0')
  })

  it('backspace after an operator zeroes the pending entry', () => {
    const state = press([backspace], press([digit('7'), operator('+')]))
    expect(getDisplayValue(state)).toBe('0')
    expect(state.awaitingOperand).toBe(false)
    expect(getDisplayValue(press([digit('3'), equals], state))).toBe('10')
  })

  it('backspace after a result returns to a clean zero', () => {
    const state = press([backspace], calc('2+3='))
    expect(getDisplayValue(state)).toBe('0')
    expect(getExpression(state)).toBe('')
    expect(getClearLabel(state)).toBe('AC')
  })
})

describe('calculator logic: division by zero and error state', () => {
  it('locks the calculator after dividing by zero', () => {
    const state = calc('8/0=')
    expect(state.error).toBe(true)
    expect(getDisplayValue(state)).toBe('Erro')
    expect(getExpression(state)).toBe('8 ÷ 0 =')
    expect(getClearLabel(state)).toBe('C')
  })

  it('ignores every entry while in error except clear and backspace', () => {
    const error = calc('8/0=')
    for (const action of [
      digit('7'),
      decimal,
      operator('+'),
      operator('/'),
      equals,
      percent,
      toggleSign,
    ] satisfies CalculatorAction[]) {
      const next = press([action], error)
      expect(next.error).toBe(true)
      expect(getDisplayValue(next)).toBe('Erro')
    }
  })

  it('recovers with a single C press', () => {
    const cleared = press([clear], calc('8/0='))
    expect(cleared.error).toBe(false)
    expect(getDisplayValue(cleared)).toBe('0')
    expect(getExpression(cleared)).toBe('')
    expect(getClearLabel(cleared)).toBe('AC')
  })

  it('recovers with backspace', () => {
    const state = press([backspace], calc('8/0='))
    expect(state.error).toBe(false)
    expect(getDisplayValue(state)).toBe('0')
    expect(getExpression(state)).toBe('')
  })

  it('detects division by zero in any position of the expression', () => {
    const state = calc('5/0+10=')
    expect(state.error).toBe(true)
    expect(getDisplayValue(state)).toBe('Erro')

    const nested = calc('2+3*4/0=')
    expect(nested.error).toBe(true)
    expect(getDisplayValue(nested)).toBe('Erro')
  })
})

describe('evaluateTokens guards', () => {
  it('rejects empty, incomplete or malformed token lists', () => {
    expect(evaluateTokens([])).toEqual({ ok: false, reason: 'invalid-result' })
    expect(
      evaluateTokens([
        { type: 'number', value: 5 },
        { type: 'operator', value: '+' },
      ]),
    ).toEqual({ ok: false, reason: 'invalid-result' })
    expect(
      evaluateTokens([
        { type: 'operator', value: '+' },
        { type: 'number', value: 5 },
      ]),
    ).toEqual({ ok: false, reason: 'invalid-result' })
    expect(
      evaluateTokens([
        { type: 'number', value: 1 },
        { type: 'operator', value: '+' },
        { type: 'operator', value: '+' },
        { type: 'number', value: 2 },
      ]),
    ).toEqual({ ok: false, reason: 'invalid-result' })
  })

  it('reports a non-finite result instead of returning Infinity', () => {
    expect(
      evaluateTokens([
        { type: 'number', value: 1e308 },
        { type: 'operator', value: '*' },
        { type: 'number', value: 10 },
      ]),
    ).toEqual({ ok: false, reason: 'invalid-result' })
  })

  it('never produces negative zero from a calculation', () => {
    expect(
      evaluateTokens([
        { type: 'number', value: 0 },
        { type: 'operator', value: '-' },
        { type: 'number', value: 0 },
      ]),
    ).toEqual({ ok: true, value: 0 })
  })
})

describe('calculator logic: plain decimal display without scientific notation (BUG-01)', () => {
  it('shows a very large result without exponent notation', () => {
    const state = calc('999999999999*999999999999=')
    expect(state.error).toBe(false)
    expect(getDisplayValue(state)).toBe('999999999998000000000000')
    expect(getDisplayValue(state)).not.toMatch(/e[+-]/i)
  })

  it('shows a very small result without exponent notation', () => {
    const state = calc('1/999999999999=')
    expect(state.error).toBe(false)
    expect(getDisplayValue(state)).toBe('0,000000000001')
    expect(getDisplayValue(state)).not.toMatch(/e[+-]/i)
  })

  it('echoes tiny typed operands and results in the expression without exponent notation', () => {
    const state = calc('0.0000001*2=')
    expect(getExpression(state)).toBe('0,0000001 × 2 =')
    expect(getExpression(state)).not.toMatch(/e[+-]/i)
    expect(getDisplayValue(state)).toBe('0,0000002')
  })

  it('keeps the plain value usable when chaining from a very large or very small result', () => {
    const large = press(
      [operator('/'), digit('9'), equals],
      calc('999999999999*999999999999='),
    )
    expect(large.error).toBe(false)
    expect(getDisplayValue(large)).toBe('111111111111000000000000')

    const small = press(
      [operator('*'), digit('1'), digit('0'), equals],
      calc('1/999999999999='),
    )
    expect(small.error).toBe(false)
    expect(getDisplayValue(small)).toBe('0,00000000001')
  })

  it('shows Erro for finite results above the display range', () => {
    const state = calc('999999999999*999999999999*999999999999=')
    expect(state.error).toBe(true)
    expect(getDisplayValue(state)).toBe('Erro')
    expect(getExpression(state)).not.toMatch(/e[+-]/i)
    expect(getDisplayValue(state)).not.toMatch(/e[+-]|Infinity|NaN/i)
  })

  it('shows Erro for non-zero finite results below the display range', () => {
    const state = calc('0.00000000001*0.1*0.1=')
    expect(state.error).toBe(true)
    expect(getDisplayValue(state)).toBe('Erro')
  })

  it('accepts the inclusive lower bound of the display range', () => {
    const state = calc('0.00000000001*0.1=')
    expect(state.error).toBe(false)
    expect(getDisplayValue(state)).toBe('0,000000000001')
  })

  it('recovers from range errors with clear or backspace like other errors', () => {
    const error = calc('0.00000000001*0.1*0.1=')
    expect(getClearLabel(error)).toBe('C')
    const cleared = press([clear], error)
    expect(cleared.error).toBe(false)
    expect(getDisplayValue(cleared)).toBe('0')
    expect(getClearLabel(cleared)).toBe('AC')
    const erased = press([backspace], error)
    expect(erased.error).toBe(false)
    expect(getDisplayValue(erased)).toBe('0')
  })

  it('shows Erro when percent or a relative percentage leaves the display range', () => {
    const standalone = type('0.00000000001%')
    expect(standalone.error).toBe(true)
    expect(getDisplayValue(standalone)).toBe('Erro')

    const relative = calc('999999999999*999999999999*999999999999+10%=')
    expect(relative.error).toBe(true)
    expect(getDisplayValue(relative)).toBe('Erro')
    expect(getDisplayValue(relative)).not.toMatch(/e[+-]|Infinity|NaN/i)
  })

  it('reports out-of-range from evaluateTokens instead of returning exponent-sized values', () => {
    expect(
      evaluateTokens([
        { type: 'number', value: 999999999999 },
        { type: 'operator', value: '*' },
        { type: 'number', value: 999999999999 },
        { type: 'operator', value: '*' },
        { type: 'number', value: 999999999999 },
      ]),
    ).toEqual({ ok: false, reason: 'out-of-range' })

    expect(
      evaluateTokens([
        { type: 'number', value: 0.00000000001 },
        { type: 'operator', value: '*' },
        { type: 'number', value: 0.1 },
        { type: 'operator', value: '*' },
        { type: 'number', value: 0.1 },
      ]),
    ).toEqual({ ok: false, reason: 'out-of-range' })
  })
})
