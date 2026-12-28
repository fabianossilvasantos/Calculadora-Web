import { useCallback, useLayoutEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  applyAction,
  createInitialState,
  getClearLabel,
  getDisplayValue,
  getExpression,
  type CalculatorAction,
} from '../lib/calculator'
import { actionForKey, applyKeys } from '../lib/keyboard'

declare global {
  interface Window {
    /**
     * Raw keys captured by the inline script in index.html before React
     * mounted. The calculator consumes and clears this queue on mount.
     */
    __calculatorPendingKeys?: string[]
  }
}

function takePendingKeys(): string[] {
  const pending = window.__calculatorPendingKeys
  if (!pending) return []
  window.__calculatorPendingKeys = undefined
  return pending.splice(0)
}

type KeyVariant = 'number' | 'utility' | 'operator' | 'equals'

const KEY_BASE_CLASSES =
  'flex min-h-14 touch-manipulation select-none items-center justify-center rounded-2xl border px-2 text-xl font-semibold transition duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 sm:min-h-16 sm:text-2xl motion-reduce:transition-none motion-reduce:active:scale-100'

const KEY_VARIANT_CLASSES: Record<KeyVariant, string> = {
  number:
    'border-slate-700/80 bg-slate-800 text-slate-50 shadow-sm shadow-slate-950/20 hover:bg-slate-700 active:bg-slate-700',
  utility:
    'border-slate-600/70 bg-slate-700 text-slate-50 hover:bg-slate-600 active:bg-slate-600',
  operator:
    'border-slate-700/80 bg-slate-800 text-indigo-300 hover:bg-slate-700 hover:text-indigo-200 active:bg-slate-700',
  equals:
    'border-indigo-400/30 bg-indigo-600 text-white shadow-lg shadow-indigo-950/40 hover:bg-indigo-500 active:bg-indigo-500',
}

interface KeyButtonProps {
  action: CalculatorAction
  /**
   * Accessible name for keys whose visible label is a symbol, an icon or a
   * state-dependent word. It must contain the visible text (WCAG 2.5.3).
   * Digits omit it so their accessible name is the visible digit itself.
   */
  ariaLabel?: string
  children: ReactNode
  onPress: (action: CalculatorAction) => void
  title?: string
  variant?: KeyVariant
}

function KeyButton({
  action,
  ariaLabel,
  children,
  onPress,
  title,
  variant = 'number',
}: KeyButtonProps) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title={title}
      onClick={() => onPress(action)}
      className={`${KEY_BASE_CLASSES} ${KEY_VARIANT_CLASSES[variant]}`}
    >
      {children}
    </button>
  )
}

function BackspaceIcon() {
  return (
    <svg
      className="h-5 w-5 sm:h-6 sm:w-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Z" />
      <path d="m16 9-6 6" />
      <path d="m10 9 6 6" />
    </svg>
  )
}

function getValueSizeClass(length: number): string {
  if (length >= 20) return 'text-lg sm:text-xl'
  if (length >= 16) return 'text-xl sm:text-2xl'
  if (length >= 13) return 'text-2xl sm:text-3xl'
  if (length >= 10) return 'text-[1.75rem] sm:text-4xl'
  return 'text-4xl sm:text-5xl'
}

export function Calculator() {
  const [state, setState] = useState(createInitialState)

  const dispatch = useCallback((action: CalculatorAction) => {
    setState((previous) => applyAction(previous, action))
  }, [])

  useLayoutEffect(() => {
    // Keys typed before React mounted were queued by the inline script in
    // index.html; replay them once so no early keystroke is lost.
    const pendingKeys = takePendingKeys()
    if (pendingKeys.length > 0) {
      setState((previous) => applyKeys(previous, pendingKeys))
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return

      const action = actionForKey(event.key)
      if (!action) return

      event.preventDefault()
      dispatch(action)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [dispatch])

  const displayValue = getDisplayValue(state)
  const expression = getExpression(state)
  const clearLabel = getClearLabel(state)
  // The accessible name starts with the visible text so WCAG 2.5.3 checks
  // (including axe, which ignores parenthetical text) see them aligned.
  const clearAriaLabel =
    clearLabel === 'AC'
      ? 'AC: limpar toda a conta'
      : 'C: limpar a entrada atual'

  return (
    <section
      aria-label="Calculadora"
      className="mx-auto w-full max-w-[400px] rounded-[2rem] border border-slate-800 bg-slate-900 p-4 shadow-2xl shadow-slate-950/25 sm:p-6 lg:max-w-none"
    >
      <div className="rounded-3xl border border-slate-800 bg-slate-950/80 px-4 py-4 text-right shadow-inner sm:px-5 sm:py-5">
        <output
          aria-label="Expressão"
          aria-live="off"
          className="block min-h-5 break-all text-xs font-medium tracking-wide text-slate-400 sm:text-sm"
        >
          {expression || '\u00A0'}
        </output>
        <output
          aria-label="Resultado"
          aria-live="polite"
          aria-atomic="true"
          className={`mt-2 block min-h-[2.5rem] break-all font-semibold leading-none tracking-tight tabular-nums sm:min-h-[3rem] ${getValueSizeClass(displayValue.length)} ${
            state.error ? 'text-rose-300' : 'text-slate-50'
          }`}
        >
          {displayValue}
        </output>
      </div>

      <div
        role="group"
        aria-label="Teclado da calculadora"
        className="mt-4 grid grid-cols-4 gap-2 sm:mt-5 sm:gap-3"
      >
        <KeyButton
          action={{ type: 'clear' }}
          ariaLabel={clearAriaLabel}
          onPress={dispatch}
          title="Limpar (Esc)"
          variant="utility"
        >
          {clearLabel}
        </KeyButton>
        <KeyButton
          action={{ type: 'toggle-sign' }}
          ariaLabel="Alternar sinal ±"
          onPress={dispatch}
          variant="utility"
        >
          ±
        </KeyButton>
        <KeyButton
          action={{ type: 'percent' }}
          ariaLabel="Porcentagem %"
          onPress={dispatch}
          title="Porcentagem (%)"
          variant="utility"
        >
          %
        </KeyButton>
        <KeyButton
          action={{ type: 'operator', operator: '/' }}
          ariaLabel="Dividir ÷"
          onPress={dispatch}
          title="Dividir (/)"
          variant="operator"
        >
          ÷
        </KeyButton>

        <KeyButton action={{ type: 'digit', digit: '7' }} onPress={dispatch}>
          7
        </KeyButton>
        <KeyButton action={{ type: 'digit', digit: '8' }} onPress={dispatch}>
          8
        </KeyButton>
        <KeyButton action={{ type: 'digit', digit: '9' }} onPress={dispatch}>
          9
        </KeyButton>
        <KeyButton
          action={{ type: 'operator', operator: '*' }}
          ariaLabel="Multiplicar ×"
          onPress={dispatch}
          title="Multiplicar (*)"
          variant="operator"
        >
          ×
        </KeyButton>

        <KeyButton action={{ type: 'digit', digit: '4' }} onPress={dispatch}>
          4
        </KeyButton>
        <KeyButton action={{ type: 'digit', digit: '5' }} onPress={dispatch}>
          5
        </KeyButton>
        <KeyButton action={{ type: 'digit', digit: '6' }} onPress={dispatch}>
          6
        </KeyButton>
        <KeyButton
          action={{ type: 'operator', operator: '-' }}
          ariaLabel="Subtrair −"
          onPress={dispatch}
          title="Subtrair (-)"
          variant="operator"
        >
          −
        </KeyButton>

        <KeyButton action={{ type: 'digit', digit: '1' }} onPress={dispatch}>
          1
        </KeyButton>
        <KeyButton action={{ type: 'digit', digit: '2' }} onPress={dispatch}>
          2
        </KeyButton>
        <KeyButton action={{ type: 'digit', digit: '3' }} onPress={dispatch}>
          3
        </KeyButton>
        <KeyButton
          action={{ type: 'operator', operator: '+' }}
          ariaLabel="Somar +"
          onPress={dispatch}
          title="Somar (+)"
          variant="operator"
        >
          +
        </KeyButton>

        <KeyButton action={{ type: 'digit', digit: '0' }} onPress={dispatch}>
          0
        </KeyButton>
        <KeyButton
          action={{ type: 'decimal' }}
          ariaLabel="Separador decimal ,"
          onPress={dispatch}
          title="Separador decimal (, ou .)"
        >
          ,
        </KeyButton>
        <KeyButton
          action={{ type: 'backspace' }}
          ariaLabel="Apagar último dígito"
          onPress={dispatch}
          title="Apagar último dígito (Backspace)"
          variant="utility"
        >
          <BackspaceIcon />
        </KeyButton>
        <KeyButton
          action={{ type: 'equals' }}
          ariaLabel="Calcular resultado ="
          onPress={dispatch}
          title="Calcular (Enter)"
          variant="equals"
        >
          =
        </KeyButton>
      </div>

      <p className="mt-4 text-center text-xs leading-relaxed text-slate-400">
        Teclado: 0–9, + − × ÷, Enter, Backspace e Esc.
      </p>
    </section>
  )
}
