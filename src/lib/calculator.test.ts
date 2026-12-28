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
} from './calculator'

const digit = (value: Digit): CalculatorAction => ({ type: 'digit', digit: value })
const decimal: CalculatorAction = { type: 'decimal' }
const equals: CalculatorAction = { type: 'equals' }
const percent: CalculatorAction = { type: 'percent' }
const toggleSign: CalculatorAction = { type: 'toggle-sign' }
const backspace: CalculatorAction = { type: 'backspace' }
const clear: CalculatorAction = { type: 'clear' }
const operator = (value: '+' | '-' | '*' | '/'): CalculatorAction => ({
  type: 'operator',
  operator: value,
})

function press(
  actions: CalculatorAction[],
  initial: CalculatorState = createInitialState(),
): CalculatorState {
  return actions.reduce(applyAction, initial)
}

function enter(raw: string, initial: CalculatorState = createInitialState()): CalculatorState {
  return press(
    Array.from(raw, (char) => {
      if (char === '.') return decimal
      if (char === '-') return toggleSign
      return digit(char as Digit)
    }),
    initial,
  )
}

describe('calculator logic', () => {
  it('starts with zero, no expression and AC', () => {
    const state = createInitialState()
    expect(getDisplayValue(state)).toBe('0')
    expect(getExpression(state)).toBe('')
    expect(getClearLabel(state)).toBe('AC')
  })

  it('accepts digits, replaces leading zero and enforces the digit limit', () => {
    expect(enter('0').current).toBe('0')
    expect(enter('00').current).toBe('0')
    expect(enter('007').current).toBe('7')
    expect(enter('123456789012').current).toBe('123456789012')
    expect(enter('1234567890123').current).toBe('123456789012')
  })

  it('accepts only one decimal separator and shows it as comma', () => {
    const state = press([digit('1'), decimal, digit('5'), decimal, digit('2')])
    expect(state.current).toBe('1.52')
    expect(getDisplayValue(state)).toBe('1,52')
    expect(press([decimal, digit('5')]).current).toBe('0.5')
  })

  it('adds 0.1 + 0.2 without floating point noise', () => {
    const state = press([
      ...Array.from('0.1', (char) =>
        char === '.' ? decimal : digit(char as Digit),
      ),
      operator('+'),
      ...Array.from('0.2', (char) =>
        char === '.' ? decimal : digit(char as Digit),
      ),
      equals,
    ])
    expect(getDisplayValue(state)).toBe('0,3')
    expect(getExpression(state)).toBe('0,1 + 0,2 =')
  })

  it('respects operator precedence: 2 + 3 × 4 = 14', () => {
    const state = press([
      digit('2'),
      operator('+'),
      digit('3'),
      operator('*'),
      digit('4'),
      equals,
    ])
    expect(getDisplayValue(state)).toBe('14')
    expect(getExpression(state)).toBe('2 + 3 × 4 =')
  })

  it('evaluates mixed operators left-to-right within the same precedence', () => {
    const state = press([
      digit('2'),
      operator('+'),
      digit('3'),
      operator('*'),
      digit('4'),
      operator('-'),
      digit('5'),
      operator('/'),
      digit('2'),
      equals,
    ])
    expect(getDisplayValue(state)).toBe('11,5')
    expect(getExpression(state)).toBe('2 + 3 × 4 − 5 ÷ 2 =')
  })

  it('shows Erro for division by zero and never exposes Infinity or NaN', () => {
    const state = press([digit('8'), operator('/'), digit('0'), equals])
    expect(state.error).toBe(true)
    expect(getDisplayValue(state)).toBe('Erro')
    expect(getExpression(state)).toBe('8 ÷ 0 =')
    expect(getDisplayValue(state)).not.toMatch(/Infinity|NaN/)

    const locked = press([digit('5')], state)
    expect(locked.error).toBe(true)
    expect(getDisplayValue(locked)).toBe('Erro')

    const cleared = press([clear], locked)
    expect(cleared.error).toBe(false)
    expect(getDisplayValue(cleared)).toBe('0')
    expect(getClearLabel(cleared)).toBe('AC')
  })

  it('returns a failed result from evaluateTokens on division by zero', () => {
    expect(
      evaluateTokens([
        { type: 'number', value: 1 },
        { type: 'operator', value: '/' },
        { type: 'number', value: 0 },
      ]),
    ).toEqual({ ok: false, reason: 'division-by-zero' })
  })

  it('rounds results to 12 significant digits', () => {
    const third = press([digit('1'), operator('/'), digit('3'), equals])
    expect(getDisplayValue(third)).toBe('0,333333333333')
    expect(enter('0.1').current).toBe('0.1')
  })

  it('calculates percentage relative to the accumulated value for + and −', () => {
    const add = press([
      digit('2'),
      digit('0'),
      digit('0'),
      operator('+'),
      digit('1'),
      digit('0'),
      percent,
      equals,
    ])
    expect(getDisplayValue(add)).toBe('220')
    expect(getExpression(add)).toBe('200 + 20 =')

    const subtract = press([
      digit('2'),
      digit('0'),
      digit('0'),
      operator('-'),
      digit('1'),
      digit('0'),
      percent,
      equals,
    ])
    expect(getDisplayValue(subtract)).toBe('180')
  })

  it('divides by 100 for standalone or ×/÷ percentages', () => {
    const standalone = press([digit('5'), digit('0'), percent])
    expect(getDisplayValue(standalone)).toBe('0,5')

    const multiplied = press([
      digit('2'),
      digit('0'),
      digit('0'),
      operator('*'),
      digit('1'),
      digit('0'),
      percent,
      equals,
    ])
    expect(getDisplayValue(multiplied)).toBe('20')
    expect(getExpression(multiplied)).toBe('200 × 0,1 =')
  })

  it('supports negation while typing and before an operand', () => {
    expect(press([digit('5'), toggleSign]).current).toBe('-5')
    expect(press([digit('5'), toggleSign, toggleSign]).current).toBe('5')

    const state = press([digit('5'), operator('+'), toggleSign, digit('3'), equals])
    expect(getDisplayValue(state)).toBe('2')
  })

  it('deletes the last digit and keeps the state valid', () => {
    expect(
      press([
        digit('1'),
        digit('2'),
        digit('3'),
        backspace,
      ]).current,
    ).toBe('12')
    expect(press([digit('1'), decimal, digit('5'), backspace]).current).toBe('1.')
    expect(press([digit('1'), backspace, backspace]).current).toBe('0')
    expect(press([digit('7'), backspace]).current).toBe('0')
    expect(press([digit('7'), backspace, backspace]).current).toBe('0')
  })

  it('clears the entry with C and everything with AC', () => {
    let state = press([digit('5'), operator('+'), digit('3')])
    expect(getClearLabel(state)).toBe('C')
    state = press([clear], state)
    expect(getDisplayValue(state)).toBe('0')
    expect(getClearLabel(state)).toBe('AC')
    expect(getExpression(state)).toBe('5 +')
    state = press([clear], state)
    expect(getExpression(state)).toBe('')
    expect(state.tokens).toEqual([])
  })

  it('replaces the pending operator when another is pressed', () => {
    const state = press([
      digit('5'),
      operator('+'),
      operator('*'),
      digit('2'),
      equals,
    ])
    expect(getDisplayValue(state)).toBe('10')
    expect(getExpression(state)).toBe('5 × 2 =')
  })

  it('continues from a result with an operator and starts fresh with a digit', () => {
    const result = press([digit('2'), operator('+'), digit('3'), equals])
    expect(getDisplayValue(result)).toBe('5')

    const chained = press([operator('*'), digit('4'), equals], result)
    expect(getDisplayValue(chained)).toBe('20')
    expect(getExpression(chained)).toBe('5 × 4 =')

    const fresh = press([digit('7')], result)
    expect(getDisplayValue(fresh)).toBe('7')
    expect(getExpression(fresh)).toBe('')
  })

  it('ignores repeated equals and equals without a pending operation', () => {
    const result = press([digit('2'), operator('+'), digit('3'), equals])
    const repeated = press([equals], result)
    expect(repeated.current).toBe('5')
    expect(repeated.lastExpression).toBe('2 + 3 =')
    expect(press([digit('7'), equals]).current).toBe('7')
  })
})
