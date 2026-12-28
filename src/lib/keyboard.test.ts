import { describe, expect, it } from 'vitest'
import { actionForKey } from './keyboard'

describe('actionForKey', () => {
  it('maps digits to digit actions', () => {
    expect(actionForKey('0')).toEqual({ type: 'digit', digit: '0' })
    expect(actionForKey('7')).toEqual({ type: 'digit', digit: '7' })
    expect(actionForKey('9')).toEqual({ type: 'digit', digit: '9' })
  })

  it('maps decimal and arithmetic keys', () => {
    expect(actionForKey('.')).toEqual({ type: 'decimal' })
    expect(actionForKey(',')).toEqual({ type: 'decimal' })
    expect(actionForKey('+')).toEqual({ type: 'operator', operator: '+' })
    expect(actionForKey('-')).toEqual({ type: 'operator', operator: '-' })
    expect(actionForKey('*')).toEqual({ type: 'operator', operator: '*' })
    expect(actionForKey('/')).toEqual({ type: 'operator', operator: '/' })
    expect(actionForKey('x')).toEqual({ type: 'operator', operator: '*' })
    expect(actionForKey('X')).toEqual({ type: 'operator', operator: '*' })
  })

  it('maps control keys', () => {
    expect(actionForKey('Enter')).toEqual({ type: 'equals' })
    expect(actionForKey('=')).toEqual({ type: 'equals' })
    expect(actionForKey('Backspace')).toEqual({ type: 'backspace' })
    expect(actionForKey('Escape')).toEqual({ type: 'clear' })
    expect(actionForKey('Delete')).toEqual({ type: 'clear' })
    expect(actionForKey('%')).toEqual({ type: 'percent' })
  })

  it('ignores keys without a calculator action', () => {
    expect(actionForKey('a')).toBeNull()
    expect(actionForKey(' ')).toBeNull()
    expect(actionForKey('F1')).toBeNull()
    expect(actionForKey('Tab')).toBeNull()
  })
})
