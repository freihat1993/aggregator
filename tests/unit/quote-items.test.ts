import { describe, expect, it } from 'vitest'
import { displayItems } from '@/lib/quote-items'

describe('displayItems (S-09)', () => {
  it('drops anything that is not a plain object', () => {
    expect(displayItems([null, undefined, 'x', 3, ['a'], { label: 'ok' }])).toHaveLength(1)
    expect(displayItems(null)).toEqual([])
    expect(displayItems('not json')).toEqual([])
  })

  it('never passes a non-string or non-number through to React', () => {
    const [item] = displayItems([{ label: { evil: true }, price: 'NaN', model: ['x'], tierLabel: 5 }])
    expect(item).toEqual({ label: '—', tierLabel: null, price: null, kind: null })
  })

  it('reads server-built lines as they are stored today', () => {
    expect(displayItems([{ tierId: 't', model: 'managed-annual', label: 'Website — Basic', tierLabel: 'Basic', type: 'monthly', price: 300 }])).toEqual([
      { label: 'Website — Basic', tierLabel: 'Basic', price: 300, kind: 'managed-annual' },
    ])
  })

  it('B-11: derives the tier from "Service — Tier" labels on old quotes', () => {
    expect(displayItems([{ label: 'SEO — Premium', price: 1, type: 'monthly' }])[0].tierLabel).toBe('Premium')
    expect(displayItems([{ label: 'Strategic Consulting', price: 0, type: 'hourly' }])[0].tierLabel).toBeNull()
  })

  it('accepts the object form some old rows used and caps runaway arrays', () => {
    expect(displayItems({ a: { label: 'A' }, b: { label: 'B' } }).map((i) => i.label)).toEqual(['A', 'B'])
    expect(displayItems(Array(500).fill({ label: 'x' }))).toHaveLength(100)
  })
})
