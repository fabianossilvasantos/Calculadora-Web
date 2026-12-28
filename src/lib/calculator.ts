/**
 * Pure calculator logic. No React or DOM dependencies.
 *
 * Documented rules (also available in docs/regras-de-calculo.md):
 * - Operators follow standard precedence: × and ÷ before + and −, left-to-right.
 *   Example: 2 + 3 × 4 = 14.
 * - The decimal separator is entered as comma or dot and shown as comma.
 * - Results are rounded to 12 significant digits, removing float noise
 *   (0.1 + 0.2 = 0.3), and always shown as plain decimals, never with
 *   scientific notation. Finite results outside the display range
 *   (0 < |value| < 10^-12 or |value| >= 10^24) show "Erro".
 * - Division by zero enters a locked error state ("Erro") until cleared.
 * - Negative zero is never shown as "-0".
 * - % divides the current entry by 100; after + or − it is relative to the
 *   accumulated value on the left (200 + 10% = 220).
 * - C clears the current entry; AC clears the whole calculation.
 */

export type Operator = '+' | '-' | '*' | '/'
export type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'

export type OperatorToken = {
  type: 'operator'
  value: Operator
}

export type NumberToken = {
  type: 'number'
  value: number
}

export type Token = NumberToken | OperatorToken

export interface CalculatorState {
  /** Current entry, using dot as the internal decimal separator. */
  current: string
  /** Completed operands and operators before the current entry. */
  tokens: Token[]
  /** True right after an operator was pressed. */
  awaitingOperand: boolean
  /** True when `current` is the result of an equals operation. */
  resultShown: boolean
  /** True after %, so the next digit replaces the converted entry. */
  overwriteEntry: boolean
  error: boolean
  /** Expression shown on the top line after equals/error. */
  lastExpression: string
}

export type CalculatorAction =
  | { type: 'digit'; digit: Digit }
  | { type: 'decimal' }
  | { type: 'operator'; operator: Operator }
  | { type: 'equals' }
  | { type: 'percent' }
  | { type: 'toggle-sign' }
  | { type: 'backspace' }
  | { type: 'clear' }

export const MAX_DIGITS = 12
export const RESULT_PRECISION = 12
/** Smallest non-zero result magnitude that can be displayed (inclusive). */
export const MIN_RESULT_MAGNITUDE = 1e-12
/** Results with this magnitude or more cannot be displayed (exclusive upper bound). */
export const MAX_RESULT_MAGNITUDE = 1e24

/**
 * Results are shown in plain decimal when they are zero or their magnitude
 * fits in [10^-12, 10^24). Everything else becomes "Erro" instead of being
 * shown with exponent notation or as Infinity/NaN.
 */
export function isDisplayableResult(value: number): boolean {
  if (!Number.isFinite(value)) return false
  const magnitude = Math.abs(value)
  return (
    magnitude === 0 ||
    (magnitude >= MIN_RESULT_MAGNITUDE && magnitude < MAX_RESULT_MAGNITUDE)
  )
}

const OPERATOR_SYMBOLS: Record<Operator, string> = {
  '+': '+',
  '-': '−',
  '*': '×',
  '/': '÷',
}

function createInitialState(): CalculatorState {
  return {
    current: '0',
    tokens: [],
    awaitingOperand: false,
    resultShown: false,
    overwriteEntry: false,
    error: false,
    lastExpression: '',
  }
}

export { createInitialState }

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value
}

/** Rounds a result to 12 significant digits and removes float noise. */
export function roundResult(value: number): number {
  if (!Number.isFinite(value)) return Number.NaN
  if (value === 0) return 0
  return normalizeZero(Number(value.toPrecision(RESULT_PRECISION)))
}

/**
 * Formats a finite number as a plain decimal string (dot separator, no
 * exponent), with at most RESULT_PRECISION significant digits.
 * Returns null for non-finite values.
 */
function toPlainDecimal(value: number): string | null {
  if (!Number.isFinite(value)) return null
  if (value === 0) return '0'

  const negative = value < 0
  const [mantissa = '0', exponentRaw = '0'] = Math.abs(value)
    .toExponential(RESULT_PRECISION - 1)
    .split('e')
  const digits = mantissa.replace('.', '').replace(/0+$/, '') || '0'
  const exponent = Number(exponentRaw)
  const decimalPosition = exponent + 1

  let plain: string
  if (decimalPosition <= 0) {
    plain = `0.${'0'.repeat(-decimalPosition)}${digits}`
  } else if (decimalPosition >= digits.length) {
    plain = `${digits}${'0'.repeat(decimalPosition - digits.length)}`
  } else {
    plain = `${digits.slice(0, decimalPosition)}.${digits.slice(decimalPosition)}`
  }

  return negative ? `-${plain}` : plain
}

function numberToRaw(value: number): string {
  return toPlainDecimal(roundResult(value)) ?? '0'
}

function parseCurrent(state: CalculatorState): number {
  const value = Number.parseFloat(state.current)
  return Number.isFinite(value) ? normalizeZero(value) : 0
}

function numberToken(value: number): NumberToken {
  return { type: 'number', value: normalizeZero(roundResult(value)) }
}

function operatorToken(value: Operator): OperatorToken {
  return { type: 'operator', value }
}

function countDigits(raw: string): number {
  return raw.replace(/[-.]/g, '').length
}

function formatRaw(raw: string): string {
  return raw.replace('.', ',')
}

function formatToken(token: Token): string {
  return token.type === 'number'
    ? formatRaw(numberToRaw(token.value))
    : OPERATOR_SYMBOLS[token.value]
}

export function formatTokens(tokens: Token[]): string {
  return tokens.map(formatToken).join(' ')
}

export type EvaluationResult =
  | { ok: true; value: number }
  | {
      ok: false
      reason: 'division-by-zero' | 'invalid-result' | 'out-of-range'
    }

/**
 * Evaluates a complete token sequence (numbers and operators only, starting
 * and ending with numbers). Returns an error for division by zero or when the
 * result is not finite.
 */
export function evaluateTokens(tokens: Token[]): EvaluationResult {
  const numbers: number[] = []
  const operators: Operator[] = []

  for (const token of tokens) {
    if (token.type === 'number') {
      numbers.push(token.value)
    } else {
      operators.push(token.value)
    }
  }

  if (numbers.length === 0 || numbers.length !== operators.length + 1) {
    return { ok: false, reason: 'invalid-result' }
  }

  // First pass: × and ÷, left-to-right.
  const additiveTerms: number[] = []
  const additiveOperators: Operator[] = []
  let term = numbers[0] as number

  for (let index = 0; index < operators.length; index += 1) {
    const operator = operators[index] as Operator
    const right = numbers[index + 1] as number

    if (operator === '*') {
      term *= right
    } else if (operator === '/') {
      if (right === 0) return { ok: false, reason: 'division-by-zero' }
      term /= right
    } else {
      additiveTerms.push(term)
      additiveOperators.push(operator)
      term = right
    }
  }
  additiveTerms.push(term)

  // Second pass: + and −, left-to-right.
  let total = additiveTerms[0] as number
  for (let index = 0; index < additiveOperators.length; index += 1) {
    const operator = additiveOperators[index] as Operator
    const right = additiveTerms[index + 1] as number
    total = operator === '+' ? total + right : total - right
  }

  if (!Number.isFinite(total)) return { ok: false, reason: 'invalid-result' }
  const rounded = roundResult(total)
  if (!isDisplayableResult(rounded)) return { ok: false, reason: 'out-of-range' }
  return { ok: true, value: rounded }
}

export function getDisplayValue(state: CalculatorState): string {
  if (state.error) return 'Erro'
  // "-0" is kept internally only to accept a negative operand after an
  // operator; it is never shown as negative zero.
  if (state.current === '-0') return '0'
  return formatRaw(state.current)
}

export function getExpression(state: CalculatorState): string {
  if (state.lastExpression) return state.lastExpression
  if (state.tokens.length === 0) return ''
  return formatTokens(state.tokens)
}

/** The clear button shows AC when the current entry is already empty. */
export function getClearLabel(state: CalculatorState): 'AC' | 'C' {
  if (state.error || state.resultShown || state.awaitingOperand) return 'C'
  return state.current === '0' || state.current === '-0' ? 'AC' : 'C'
}

function inputDigit(state: CalculatorState, digit: Digit): CalculatorState {
  if (state.error) return state

  if (state.resultShown) {
    return { ...createInitialState(), current: digit }
  }

  if (state.awaitingOperand || state.overwriteEntry) {
    return {
      ...state,
      current: digit,
      awaitingOperand: false,
      overwriteEntry: false,
    }
  }

  if (state.current === '0') {
    return { ...state, current: digit }
  }

  if (state.current === '-0') {
    return { ...state, current: `-${digit}` }
  }

  if (countDigits(state.current) >= MAX_DIGITS) return state
  return { ...state, current: `${state.current}${digit}` }
}

function inputDecimal(state: CalculatorState): CalculatorState {
  if (state.error) return state

  if (state.resultShown) {
    return { ...createInitialState(), current: '0.' }
  }

  if (state.awaitingOperand || state.overwriteEntry) {
    return {
      ...state,
      current: '0.',
      awaitingOperand: false,
      overwriteEntry: false,
    }
  }

  if (state.current.includes('.')) return state
  return { ...state, current: `${state.current}.` }
}

function handleOperator(state: CalculatorState, operator: Operator): CalculatorState {
  if (state.error) return state

  const nextOperator = operatorToken(operator)

  // Continue a calculation from a result shown by equals.
  if (state.resultShown) {
    const resultToken = numberToken(parseCurrent(state))
    return {
      ...createInitialState(),
      current: numberToRaw(resultToken.value),
      tokens: [resultToken, nextOperator],
      awaitingOperand: true,
    }
  }

  // Pressing another operator before typing an operand replaces the operator.
  if (state.awaitingOperand) {
    const previousTokens = state.tokens.slice(0, -1)
    return {
      ...state,
      tokens: [...previousTokens, nextOperator],
      lastExpression: '',
    }
  }

  const operand = numberToken(parseCurrent(state))
  return {
    ...state,
    current: numberToRaw(operand.value),
    tokens: [...state.tokens, operand, nextOperator],
    awaitingOperand: true,
    resultShown: false,
    overwriteEntry: false,
    error: false,
    lastExpression: '',
  }
}

function errorState(tokens: Token[]): CalculatorState {
  return {
    ...createInitialState(),
    error: true,
    lastExpression: tokens.length > 0 ? `${formatTokens(tokens)} =` : '',
  }
}

function evaluate(state: CalculatorState): CalculatorState {
  if (state.error || state.resultShown || state.tokens.length === 0) {
    return state
  }

  const operand = numberToken(parseCurrent(state))
  const completedTokens = [...state.tokens, operand]
  const expression = `${formatTokens(completedTokens)} =`
  const result = evaluateTokens(completedTokens)

  if (!result.ok) {
    return errorState(completedTokens)
  }

  return {
    ...createInitialState(),
    current: numberToRaw(result.value),
    resultShown: true,
    lastExpression: expression,
  }
}

function toggleSign(state: CalculatorState): CalculatorState {
  if (state.error) return state

  if (state.awaitingOperand) {
    return {
      ...state,
      current: '-0',
      awaitingOperand: false,
      overwriteEntry: false,
      resultShown: false,
    }
  }

  // Zero has no sign: flipping it is a no-op so "-0" is never shown.
  if (state.current === '0') return state
  if (state.current === '-0') return { ...state, current: '0' }

  const nextCurrent = state.current.startsWith('-')
    ? state.current.slice(1)
    : `-${state.current}`

  if (state.resultShown) {
    return { ...state, current: nextCurrent, lastExpression: '' }
  }

  return { ...state, current: nextCurrent }
}

function percent(state: CalculatorState): CalculatorState {
  if (state.error || state.awaitingOperand) return state

  const value = parseCurrent(state)
  const lastToken = state.tokens[state.tokens.length - 1]
  const pendingOperator = lastToken?.type === 'operator' ? lastToken.value : null
  let converted = value / 100

  // For + and −, percentage is relative to the expression before the operator.
  if (pendingOperator === '+' || pendingOperator === '-') {
    const prefix = state.tokens.slice(0, -1)
    const base = evaluateTokens(prefix)
    if (!base.ok) {
      return errorState([...state.tokens, numberToken(value)])
    }
    converted = base.value * (value / 100)
  }

  const rounded = roundResult(converted)
  if (!isDisplayableResult(rounded)) {
    return errorState([...state.tokens, numberToken(value)])
  }

  return {
    ...state,
    current: numberToRaw(rounded),
    awaitingOperand: false,
    resultShown: false,
    overwriteEntry: true,
    lastExpression: '',
  }
}

function backspace(state: CalculatorState): CalculatorState {
  if (state.error || state.resultShown) return createInitialState()

  if (state.awaitingOperand || state.overwriteEntry) {
    return {
      ...state,
      current: '0',
      awaitingOperand: false,
      overwriteEntry: false,
    }
  }

  const next = state.current.slice(0, -1)
  if (next === '' || next === '-' || next === '-0') {
    return { ...state, current: '0' }
  }
  return { ...state, current: next }
}

function clear(state: CalculatorState): CalculatorState {
  if (getClearLabel(state) === 'AC') return createInitialState()

  return {
    ...state,
    current: '0',
    awaitingOperand: false,
    resultShown: false,
    overwriteEntry: false,
    error: false,
    lastExpression: '',
  }
}

export function applyAction(
  state: CalculatorState,
  action: CalculatorAction,
): CalculatorState {
  switch (action.type) {
    case 'digit':
      return inputDigit(state, action.digit)
    case 'decimal':
      return inputDecimal(state)
    case 'operator':
      return handleOperator(state, action.operator)
    case 'equals':
      return evaluate(state)
    case 'percent':
      return percent(state)
    case 'toggle-sign':
      return toggleSign(state)
    case 'backspace':
      return backspace(state)
    case 'clear':
      return clear(state)
    default:
      return state
  }
}
