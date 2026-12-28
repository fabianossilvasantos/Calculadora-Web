import {
  applyAction,
  type CalculatorAction,
  type CalculatorState,
  type Digit,
  type Operator,
} from './calculator'

/**
 * Maps a keyboard key to the same action as a calculator button.
 * Returns null for keys the calculator does not handle.
 */
export function actionForKey(key: string): CalculatorAction | null {
  if (key.length === 1 && key >= '0' && key <= '9') {
    return { type: 'digit', digit: key as Digit }
  }

  if (key === '.' || key === ',') return { type: 'decimal' }

  const operatorMap: Record<string, Operator> = {
    '+': '+',
    '-': '-',
    '*': '*',
    x: '*',
    X: '*',
    '/': '/',
  }

  if (key in operatorMap) {
    return { type: 'operator', operator: operatorMap[key] as Operator }
  }

  switch (key) {
    case 'Enter':
    case '=':
      return { type: 'equals' }
    case 'Backspace':
      return { type: 'backspace' }
    case 'Escape':
    case 'Delete':
      return { type: 'clear' }
    case '%':
      return { type: 'percent' }
    default:
      return null
  }
}

/**
 * Replays a sequence of raw keyboard keys (for example keys pressed before
 * the calculator mounted) over a state, ignoring keys without an action.
 */
export function applyKeys(
  state: CalculatorState,
  keys: Iterable<string>,
): CalculatorState {
  let next = state
  for (const key of keys) {
    const action = actionForKey(key)
    if (action) next = applyAction(next, action)
  }
  return next
}
