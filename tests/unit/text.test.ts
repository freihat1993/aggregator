import { describe, expect, it } from 'vitest'
import { containsUnstorableText, isStorableText, isUsableId } from '@/lib/validation/text'

describe('isStorableText', () => {
  it('accepts normal, Arabic, emoji and control-character text', () => {
    for (const s of ['hello', 'سلام عليكم', '😀 ok', '\u0001\u001f', '']) expect(isStorableText(s)).toBe(true)
  })

  it('rejects NUL and lone surrogates (the fuzz-test 500s)', () => {
    for (const s of ['a\u0000b', '\ud800', 'x\udfffy']) expect(isStorableText(s)).toBe(false)
  })
})

describe('containsUnstorableText', () => {
  it('finds bad strings in nested values and in object keys', () => {
    expect(containsUnstorableText({ a: [{ b: 'ok' }, { c: ['fine', 'bad\u0000'] }] })).toBe(true)
    expect(containsUnstorableText({ ['k\ud800']: 1 })).toBe(true)
    expect(containsUnstorableText({ a: [1, true, null, { b: 'ok' }] })).toBe(false)
  })

  it('copes with very deep nesting without overflowing the stack', () => {
    let deep: unknown = 'bottom\u0000'
    for (let i = 0; i < 50_000; i++) deep = [deep]
    expect(containsUnstorableText(deep)).toBe(true)
  })
})

describe('isUsableId', () => {
  it('accepts cuid-style ids and rejects empty, oversized or unstorable ones', () => {
    expect(isUsableId('cmuy1xapy00fna77wa709uk6x')).toBe(true)
    expect(isUsableId('')).toBe(false)
    expect(isUsableId('x'.repeat(101))).toBe(false)
    expect(isUsableId('\u0000')).toBe(false)
  })
})
