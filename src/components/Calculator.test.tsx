import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Calculator } from './Calculator'

const result = () => screen.getByLabelText('Resultado')
const expression = () => screen.getByLabelText('Expressão')
const button = (name: string) => screen.getByRole('button', { name })

function renderCalculator() {
  const user = userEvent.setup()
  render(<Calculator />)
  return user
}

describe('Calculator component: initial render', () => {
  it('shows zero, an empty expression and AC on the clear key', () => {
    renderCalculator()
    expect(result()).toHaveTextContent('0')
    expect(expression().textContent?.trim()).toBe('')
    expect(button('AC: limpar toda a conta')).toHaveTextContent('AC')
  })

  it('renders the 20 keys inside a labelled group, all with accessible names', () => {
    renderCalculator()
    const group = screen.getByRole('group', { name: 'Teclado da calculadora' })
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(20)
    for (const key of buttons) {
      expect(group).toContainElement(key)
      expect(key).toHaveAttribute('type', 'button')
      expect(key).toHaveAccessibleName()
    }
  })

  it('keeps every visible key text inside its accessible name (WCAG 2.5.3)', () => {
    renderCalculator()
    for (const key of screen.getAllByRole('button')) {
      const visibleText = key.textContent?.replace(/\s+/g, ' ').trim() ?? ''
      if (!visibleText) continue
      const accessibleName = key.getAttribute('aria-label') ?? visibleText
      expect(accessibleName, `tecla "${visibleText}"`).toContain(visibleText)
    }
  })

  it('announces result changes politely and atomically', () => {
    renderCalculator()
    const output = result()
    expect(output).toHaveAttribute('aria-live', 'polite')
    expect(output).toHaveAttribute('aria-atomic', 'true')
    expect(output.tagName).toBe('OUTPUT')
    expect(expression()).toHaveAttribute('aria-label', 'Expressão')
    expect(expression().tagName).toBe('OUTPUT')
  })
})

describe('Calculator component: clicking the keys', () => {
  it('calculates 2 + 3 × 4 = 14 with operator precedence', async () => {
    const user = renderCalculator()
    await user.click(button('2'))
    await user.click(button('Somar +'))
    await user.click(button('3'))
    await user.click(button('Multiplicar ×'))
    await user.click(button('4'))
    await user.click(button('Calcular resultado ='))
    expect(result()).toHaveTextContent('14')
    expect(expression()).toHaveTextContent('2 + 3 × 4 =')
  })

  it('enters decimals with the comma key and rounds 0,1 + 0,2 to 0,3', async () => {
    const user = renderCalculator()
    await user.click(button('0'))
    await user.click(button('Separador decimal ,'))
    await user.click(button('1'))
    await user.click(button('Somar +'))
    await user.click(button('0'))
    await user.click(button('Separador decimal ,'))
    await user.click(button('2'))
    await user.click(button('Calcular resultado ='))
    expect(result()).toHaveTextContent('0,3')
  })

  it('uses percentage relative to the accumulated value', async () => {
    const user = renderCalculator()
    await user.click(button('2'))
    await user.click(button('0'))
    await user.click(button('0'))
    await user.click(button('Somar +'))
    await user.click(button('1'))
    await user.click(button('0'))
    await user.click(button('Porcentagem %'))
    await user.click(button('Calcular resultado ='))
    expect(result()).toHaveTextContent('220')
  })

  it('starts a negative operand with the sign key', async () => {
    const user = renderCalculator()
    await user.click(button('5'))
    await user.click(button('Multiplicar ×'))
    await user.click(button('Alternar sinal ±'))
    await user.click(button('2'))
    await user.click(button('Calcular resultado ='))
    expect(result()).toHaveTextContent('-10')
    expect(expression()).toHaveTextContent('5 × -2 =')
  })

  it('never shows negative zero when toggling the sign on zero', async () => {
    const user = renderCalculator()
    await user.click(button('Alternar sinal ±'))
    expect(result()).toHaveTextContent('0')
    expect(result().textContent).not.toContain('-0')
    await user.click(button('Alternar sinal ±'))
    expect(result().textContent).not.toContain('-0')
  })

  it('shows Erro on division by zero, ignores further digits and recovers with C', async () => {
    const user = renderCalculator()
    await user.click(button('8'))
    await user.click(button('Dividir ÷'))
    await user.click(button('0'))
    await user.click(button('Calcular resultado ='))
    expect(result()).toHaveTextContent('Erro')
    expect(result().textContent).not.toMatch(/Infinity|NaN/)
    expect(expression()).toHaveTextContent('8 ÷ 0 =')

    await user.click(button('7'))
    expect(result()).toHaveTextContent('Erro')

    await user.click(button('C: limpar a entrada atual'))
    expect(result()).toHaveTextContent('0')
    expect(screen.getByRole('button', { name: 'AC: limpar toda a conta' })).toHaveTextContent('AC')
  })
})

describe('Calculator component: AC versus C', () => {
  it('switches the clear label as the entry changes', async () => {
    const user = renderCalculator()
    expect(button('AC: limpar toda a conta')).toHaveTextContent('AC')

    await user.click(button('5'))
    expect(button('C: limpar a entrada atual')).toHaveTextContent('C')

    await user.click(button('C: limpar a entrada atual'))
    expect(result()).toHaveTextContent('0')
    expect(button('AC: limpar toda a conta')).toHaveTextContent('AC')
  })

  it('C clears only the current entry and keeps the pending expression', async () => {
    const user = renderCalculator()
    await user.click(button('5'))
    await user.click(button('Somar +'))
    await user.click(button('3'))
    await user.click(button('C: limpar a entrada atual'))

    expect(result()).toHaveTextContent('0')
    expect(expression()).toHaveTextContent('5 +')

    await user.click(button('4'))
    await user.click(button('Calcular resultado ='))
    expect(result()).toHaveTextContent('9')
    expect(expression()).toHaveTextContent('5 + 4 =')
  })

  it('AC after C wipes the whole calculation', async () => {
    const user = renderCalculator()
    await user.click(button('5'))
    await user.click(button('Somar +'))
    await user.click(button('3'))
    await user.click(button('C: limpar a entrada atual'))
    await user.click(button('AC: limpar toda a conta'))

    expect(result()).toHaveTextContent('0')
    expect(expression().textContent?.trim()).toBe('')
  })
})

describe('Calculator component: keyboard input', () => {
  it('calculates 7 × 8 = 56 from the keyboard', async () => {
    const user = renderCalculator()
    await user.keyboard('7*8{Enter}')
    expect(result()).toHaveTextContent('56')
    expect(expression()).toHaveTextContent('7 × 8 =')
  })

  it('matches clicking for the same sequence', async () => {
    const user = renderCalculator()
    await user.keyboard('12.5+0.5{Enter}')
    expect(result()).toHaveTextContent('13')

    await user.keyboard('{Escape}')
    expect(result()).toHaveTextContent('0')

    await user.click(button('1'))
    await user.click(button('2'))
    await user.click(button('Separador decimal ,'))
    await user.click(button('5'))
    await user.click(button('Somar +'))
    await user.click(button('0'))
    await user.click(button('Separador decimal ,'))
    await user.click(button('5'))
    await user.click(button('Calcular resultado ='))
    expect(result()).toHaveTextContent('13')
  })

  it('accepts comma and dot as decimal separators from the keyboard', async () => {
    const user = renderCalculator()
    await user.keyboard('0,5+0.25{Enter}')
    expect(result()).toHaveTextContent('0,75')
  })

  it('supports Backspace, Escape, Delete and = from the keyboard', async () => {
    const user = renderCalculator()
    await user.keyboard('123{Backspace}')
    expect(result()).toHaveTextContent('12')

    await user.keyboard('{Escape}')
    expect(result()).toHaveTextContent('0')

    await user.keyboard('9*9=')
    expect(result()).toHaveTextContent('81')

    await user.keyboard('{Delete}')
    expect(result()).toHaveTextContent('0')
  })

  it('maps % and x/X to percent and multiplication', async () => {
    const user = renderCalculator()
    await user.keyboard('200x10%{Enter}')
    expect(result()).toHaveTextContent('20')

    await user.keyboard('{Escape}50%')
    expect(result()).toHaveTextContent('0,5')
  })

  it('ignores keys that are not calculator shortcuts', async () => {
    const user = renderCalculator()
    await user.keyboard('abcEnter')
    expect(result()).toHaveTextContent('0')
  })

  it('ignores shortcuts combined with Ctrl, Alt or Meta', async () => {
    const user = renderCalculator()
    await user.keyboard('{Control>}7{/Control}')
    await user.keyboard('{Alt>}8{/Alt}')
    expect(result()).toHaveTextContent('0')
  })

  it('keeps accepting digits while a key button has focus', async () => {
    const user = renderCalculator()
    await user.click(button('7'))
    expect(result()).toHaveTextContent('7')
    await user.keyboard('5')
    expect(result()).toHaveTextContent('75')
  })

  it('does not double-fire the focused key when Enter is pressed', async () => {
    const user = renderCalculator()
    await user.click(button('7'))
    expect(result()).toHaveTextContent('7')
    await user.keyboard('{Enter}')
    expect(result()).toHaveTextContent('7')
  })

  it('replays keys captured before React mounted', () => {
    window.__calculatorPendingKeys = ['7', '*', '8', 'Enter']
    renderCalculator()
    expect(result()).toHaveTextContent('56')
    expect(expression()).toHaveTextContent('7 × 8 =')
    expect(window.__calculatorPendingKeys).toBeUndefined()
  })
})

describe('Calculator component: plain decimal display (BUG-01)', () => {
  it('shows tiny operands and results without exponent notation', async () => {
    const user = renderCalculator()
    await user.keyboard('0.0000001*2{Enter}')
    expect(expression()).toHaveTextContent('0,0000001 × 2 =')
    expect(result()).toHaveTextContent('0,0000002')
    expect(result().textContent).not.toMatch(/e[+-]/i)
    expect(expression().textContent).not.toMatch(/e[+-]/i)
  })

  it('shows a very large result as a plain integer', async () => {
    const user = renderCalculator()
    await user.keyboard('999999999999*999999999999{Enter}')
    expect(result()).toHaveTextContent('999999999998000000000000')
    expect(result().textContent).not.toMatch(/e[+-]/i)
  })
})
