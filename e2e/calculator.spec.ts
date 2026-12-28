import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const result = (page: Page) => page.getByLabel('Resultado', { exact: true })
const expression = (page: Page) => page.getByLabel('Expressão', { exact: true })
const key = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.describe('Calculadora: fluxos de UI', () => {
  test('1. calcula 2 + 3 × 4 = 14 clicando nas teclas', async ({ page }) => {
    await page.goto('/')
    await expect(result(page)).toHaveText('0')

    await key(page, '2').click()
    await key(page, 'Somar +').click()
    await key(page, '3').click()
    await key(page, 'Multiplicar ×').click()
    await key(page, '4').click()
    await key(page, 'Calcular resultado =').click()

    await expect(result(page)).toHaveText('14')
    await expect(expression(page)).toHaveText('2 + 3 × 4 =')
  })

  test('2. aceita decimais e porcentagem pelo teclado', async ({ page }) => {
    await page.goto('/')
    await page.keyboard.type('0,1+0,2')
    await page.keyboard.press('Enter')
    await expect(result(page)).toHaveText('0,3')
    await expect(expression(page)).toHaveText('0,1 + 0,2 =')

    await page.keyboard.press('Escape')
    await expect(result(page)).toHaveText('0')

    await page.keyboard.type('200+10%')
    await page.keyboard.press('Enter')
    await expect(result(page)).toHaveText('220')
    await expect(expression(page)).toHaveText('200 + 20 =')
  })

  test('3. divisão por zero mostra Erro, bloqueia entradas e recupera com C', async ({ page }) => {
    await page.goto('/')
    await key(page, '8').click()
    await key(page, 'Dividir ÷').click()
    await key(page, '0').click()
    await key(page, 'Calcular resultado =').click()

    await expect(result(page)).toHaveText('Erro')
    await expect(expression(page)).toHaveText('8 ÷ 0 =')
    await expect(page.locator('body')).not.toContainText(/Infinity|NaN/)

    await page.keyboard.type('5')
    await key(page, 'Somar +').click()
    await expect(result(page)).toHaveText('Erro')

    await key(page, 'C: limpar a entrada atual').click()
    await expect(result(page)).toHaveText('0')
    await expect(key(page, 'AC: limpar toda a conta')).toHaveText('AC')
    await expect(expression(page)).toHaveText('')

    await page.keyboard.type('7')
    await expect(result(page)).toHaveText('7')
  })

  test('4. teclado produz o mesmo resultado que o clique na mesma sequência', async ({ page }) => {
    const viaClick = async () => {
      await key(page, '1').click()
      await key(page, '2').click()
      await key(page, 'Separador decimal ,').click()
      await key(page, '5').click()
      await key(page, 'Somar +').click()
      await key(page, '0').click()
      await key(page, 'Separador decimal ,').click()
      await key(page, '5').click()
      await key(page, 'Multiplicar ×').click()
      await key(page, '3').click()
      await key(page, 'Calcular resultado =').click()
    }

    await page.goto('/')
    await viaClick()
    const clickResult = await result(page).textContent()
    const clickExpression = await expression(page).textContent()

    await page.reload()
    await expect(key(page, 'AC: limpar toda a conta')).toBeVisible()
    await page.keyboard.type('12.5+0.5*3')
    await page.keyboard.press('Enter')
    await expect(result(page)).toHaveText(clickResult ?? '')
    await expect(expression(page)).toHaveText(clickExpression ?? '')

    await page.keyboard.type('129')
    await page.keyboard.press('Backspace')
    await expect(result(page)).toHaveText('12')

    await page.keyboard.press('Escape')
    await expect(result(page)).toHaveText('0')
    await expect(expression(page)).toHaveText('')
  })

  test('5. todos os botões são alcançáveis por Tab e mostram anel de foco visível', async ({ page }) => {
    await page.goto('/')
    // WebKit resolves `load` before React commits the first render, so wait for
    // the calculator to be mounted before sending keyboard input.
    await expect(key(page, 'AC: limpar toda a conta')).toBeVisible()
    const seen: string[] = []

    for (let index = 0; index < 20; index += 1) {
      await page.keyboard.press('Tab')
      const focused = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null
        if (!element) return null
        const style = window.getComputedStyle(element)
        return {
          tag: element.tagName,
          name: element.getAttribute('aria-label') ?? element.textContent ?? '',
          boxShadow: style.boxShadow,
          outlineStyle: style.outlineStyle,
          outlineWidth: style.outlineWidth,
        }
      })

      expect(focused, 'deve existir um elemento focado após Tab').not.toBeNull()
      expect(focused?.tag).toBe('BUTTON')
      const hasRing =
        (focused?.boxShadow ?? 'none') !== 'none' ||
        ((focused?.outlineStyle ?? 'none') !== 'none' && (focused?.outlineWidth ?? '0px') !== '0px')
      expect(hasRing, `foco visível em ${focused?.name}`).toBe(true)
      seen.push(focused?.name ?? '')
    }

    expect(new Set(seen).size).toBe(20)
  })

  test('6. regiões vivas e rótulos acessíveis estão expostos', async ({ page }) => {
    await page.goto('/')
    const output = result(page)
    await expect(output).toHaveAttribute('aria-live', 'polite')
    await expect(output).toHaveAttribute('aria-atomic', 'true')
    await expect(output).toHaveRole('status')
    await expect(page.getByRole('region', { name: 'Calculadora' })).toBeVisible()
    await expect(page.getByRole('group', { name: 'Teclado da calculadora' })).toBeVisible()
    await expect(page.getByRole('button')).toHaveCount(20)

    await page.keyboard.type('2+2')
    await page.keyboard.press('Enter')
    await expect(output).toHaveText('4')
    await expect(output).toHaveAttribute('aria-live', 'polite')
  })

  test('9. resultados e expressões usam decimal comum, sem notação científica (BUG-01)', async ({
    page,
  }) => {
    await page.goto('/')

    await page.keyboard.type('0.0000001*2')
    await page.keyboard.press('Enter')
    await expect(expression(page)).toHaveText('0,0000001 × 2 =')
    await expect(result(page)).toHaveText('0,0000002')
    expect(await result(page).textContent()).not.toMatch(/e[+-]/i)
    expect(await expression(page).textContent()).not.toMatch(/e[+-]/i)

    await page.keyboard.press('Escape')
    await page.keyboard.type('999999999999*999999999999')
    await page.keyboard.press('Enter')
    await expect(result(page)).toHaveText('999999999998000000000000')
    expect(await result(page).textContent()).not.toMatch(/e[+-]/i)

    await page.keyboard.press('Escape')
    await page.keyboard.type('1/999999999999')
    await page.keyboard.press('Enter')
    await expect(result(page)).toHaveText('0,000000000001')
    expect(await result(page).textContent()).not.toMatch(/e[+-]/i)

    await page.keyboard.press('Escape')
    await page.keyboard.type('999999999999*999999999999*999999999999')
    await page.keyboard.press('Enter')
    await expect(result(page)).toHaveText('Erro')
    expect(await result(page).textContent()).not.toMatch(/e[+-]|Infinity|NaN/i)
    expect(await expression(page).textContent()).not.toMatch(/e[+-]/i)
  })

  test('10. ± sobre zero nunca exibe -0 (P3)', async ({ page }) => {
    await page.goto('/')
    await key(page, 'Alternar sinal ±').click()
    await expect(result(page)).toHaveText('0')
    expect(await result(page).textContent()).not.toContain('-0')

    await page.keyboard.type('5+')
    await key(page, 'Alternar sinal ±').click()
    await expect(result(page)).toHaveText('0')
    await page.keyboard.type('3')
    await page.keyboard.press('Enter')
    await expect(result(page)).toHaveText('2')
    await expect(expression(page)).toHaveText('5 + -3 =')
  })
})

test.describe('Calculadora: teclas digitadas antes da montagem', () => {
  test('11. teclas pressionadas antes do React montar são aplicadas em ordem (P3)', async ({
    page,
  }) => {
    let releaseModule!: () => void
    const moduleGate = new Promise<void>((resolve) => {
      releaseModule = resolve
    })

    await page.route(/\/assets\/.*\.js$/, async (route) => {
      await moduleGate
      await route.continue()
    })

    await page.goto('/', { waitUntil: 'commit' })
    await page.waitForFunction(
      () =>
        Array.isArray((window as unknown as { __calculatorPendingKeys?: unknown }).__calculatorPendingKeys) &&
        Boolean(document.body),
    )

    // The app bundle is still held back, so these keys are captured by the
    // early buffer in index.html and replayed once React mounts.
    await page.keyboard.type('7*8')
    await page.keyboard.press('Enter')
    releaseModule()

    await expect(key(page, '7')).toBeVisible()
    await expect(result(page)).toHaveText('56')
    await expect(expression(page)).toHaveText('7 × 8 =')
  })
})

test.describe('Calculadora: responsividade', () => {
  for (const width of [320, 768, 1280]) {
    test(`7. sem scroll horizontal em ${width}px, inclusive com expressão longa`, async ({ page }) => {
      await page.setViewportSize({ width, height: 720 })
      await page.goto('/')
      // WebKit resolves `load` before React commits the first render; wait for
      // the calculator region to exist before measuring the layout.
      await expect(key(page, 'AC: limpar toda a conta')).toBeVisible()

      const collectLayout = () =>
        page.evaluate(() => {
          const root = document.documentElement
          const section = document.querySelector('section[aria-label="Calculadora"]')
          const boxes = Array.from(document.querySelectorAll('button')).map((button) => {
            const rect = button.getBoundingClientRect()
            return { left: rect.left, right: rect.right, width: rect.width, height: rect.height }
          })
          const sectionRect = section?.getBoundingClientRect()
          return {
            innerWidth: window.innerWidth,
            rootScrollWidth: root.scrollWidth,
            bodyScrollWidth: document.body.scrollWidth,
            section: sectionRect
              ? {
                  left: sectionRect.left,
                  right: sectionRect.right,
                  width: sectionRect.width,
                }
              : null,
            boxes,
          }
        })

      const initial = await collectLayout()
      expect(initial.section).not.toBeNull()
      expect(initial.rootScrollWidth).toBeLessThanOrEqual(initial.innerWidth)
      expect(initial.bodyScrollWidth).toBeLessThanOrEqual(initial.innerWidth)
      expect(initial.section?.left ?? -1).toBeGreaterThanOrEqual(0)
      expect(initial.section?.right ?? 9999).toBeLessThanOrEqual(width)
      for (const box of initial.boxes) {
        expect(box.left).toBeGreaterThanOrEqual(0)
        expect(box.right).toBeLessThanOrEqual(width)
        expect(box.height).toBeGreaterThanOrEqual(44)
      }

      await expect(key(page, 'AC: limpar toda a conta')).toBeVisible()

      await page.keyboard.type('123456789012+123456789012+123456789012')
      await page.keyboard.press('Enter')
      const after = await collectLayout()
      expect(after.rootScrollWidth).toBeLessThanOrEqual(after.innerWidth)
      expect(after.bodyScrollWidth).toBeLessThanOrEqual(after.innerWidth)
      expect(after.section?.right ?? 9999).toBeLessThanOrEqual(width)
      for (const box of after.boxes) {
        expect(box.right).toBeLessThanOrEqual(width)
      }

      // The longest plain result (24 digits) must also fit without horizontal scroll.
      await page.keyboard.press('Escape')
      await page.keyboard.type('999999999999*999999999999')
      await page.keyboard.press('Enter')
      await expect(result(page)).toHaveText('999999999998000000000000')
      const longest = await collectLayout()
      expect(longest.rootScrollWidth).toBeLessThanOrEqual(longest.innerWidth)
      expect(longest.bodyScrollWidth).toBeLessThanOrEqual(longest.innerWidth)
      expect(longest.section?.right ?? 9999).toBeLessThanOrEqual(width)
    })
  }

  test('12. resultado de 24 dígitos fica em uma única linha em 320px (P3)', async ({ page }) => {
    test.fail(
      true,
      'P3: em 320px o resultado de 24 dígitos quebra a última casa para uma segunda linha',
    )
    await page.setViewportSize({ width: 320, height: 720 })
    await page.goto('/')
    await expect(key(page, 'AC: limpar toda a conta')).toBeVisible()

    await page.keyboard.type('999999999999*999999999999')
    await page.keyboard.press('Enter')
    await expect(result(page)).toHaveText('999999999998000000000000')

    const lineCount = await result(page).evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const tops = new Set(
        Array.from(range.getClientRects())
          .filter((rect) => rect.width > 0.5 && rect.height > 0.5)
          .map((rect) => Math.round(rect.top)),
      )
      return tops.size
    })
    expect(lineCount, 'resultado não deve quebrar em duas linhas').toBe(1)
  })
})

test.describe('Calculadora: acessibilidade com axe', () => {
  test('8a. nenhuma violação do axe (inicial, após cálculo e em erro)', async ({ page }) => {
    await page.goto('/')

    const initial = await new AxeBuilder({ page }).analyze()
    expect(initial.violations, JSON.stringify(initial.violations, null, 2)).toEqual([])

    await page.keyboard.type('2+3*4')
    await page.keyboard.press('Enter')
    await expect(result(page)).toHaveText('14')

    const afterCalc = await new AxeBuilder({ page }).analyze()
    expect(afterCalc.violations, JSON.stringify(afterCalc.violations, null, 2)).toEqual([])

    await page.keyboard.press('Escape')
    await page.keyboard.type('8/0')
    await page.keyboard.press('Enter')
    await expect(result(page)).toHaveText('Erro')

    const errorState = await new AxeBuilder({ page }).analyze()
    expect(errorState.violations, JSON.stringify(errorState.violations, null, 2)).toEqual([])
  })

  test('8b. nome acessível contém o texto visível de cada tecla (WCAG 2.5.3)', async ({
    page,
  }) => {
    await page.goto('/')

    const analyzeMismatch = async () => {
      const analysis = await new AxeBuilder({ page }).analyze()
      return analysis.violations.filter((v) => v.id === 'label-content-name-mismatch')
    }

    const initial = await analyzeMismatch()
    expect(initial, JSON.stringify(initial, null, 2)).toEqual([])

    // The clear key changes its visible text and accessible name together.
    await key(page, '2').click()
    await expect(key(page, 'C: limpar a entrada atual')).toHaveText('C')
    const typing = await analyzeMismatch()
    expect(typing, JSON.stringify(typing, null, 2)).toEqual([])

    await page.keyboard.type('+3')
    await page.keyboard.press('Enter')
    await expect(result(page)).toHaveText('5')
    const afterResult = await analyzeMismatch()
    expect(afterResult, JSON.stringify(afterResult, null, 2)).toEqual([])
  })

  test('8c. o rótulo da expressão usa atributo permitido e é acessível', async ({ page }) => {
    await page.goto('/')
    await expect(expression(page)).toHaveAttribute('aria-label', 'Expressão')

    const initial = await new AxeBuilder({ page }).analyze()
    const prohibitedInitial = initial.violations.filter((v) => v.id === 'aria-prohibited-attr')
    expect(prohibitedInitial, JSON.stringify(prohibitedInitial, null, 2)).toEqual([])

    await page.keyboard.type('2+3*4')
    await page.keyboard.press('Enter')
    await expect(expression(page)).toHaveText('2 + 3 × 4 =')
    const afterCalc = await new AxeBuilder({ page }).analyze()
    const prohibitedAfter = afterCalc.violations.filter((v) => v.id === 'aria-prohibited-attr')
    expect(prohibitedAfter, JSON.stringify(prohibitedAfter, null, 2)).toEqual([])
  })
})
