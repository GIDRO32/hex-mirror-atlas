import { describe, expect, it } from 'vitest'
import { atlasData } from '../data'
import { buildRegistry, validateAtlas } from '../lib/entries'

describe('JSON data', () => {
  it('passes validation (unique IDs, valid references and dates)', () => {
    const report = validateAtlas(atlasData)
    expect(report.errors).toEqual([])
    expect(report.warnings).toEqual([])
  })

  it('detects duplicate IDs and broken references', () => {
    const broken = {
      ...atlasData,
      logs: [...atlasData.logs, { id: 'blue-planet', title: 'Duplicate', related: ['nope'] }],
    }
    const report = validateAtlas(broken)
    expect(report.errors.some((e) => e.includes('duplicate id "blue-planet"'))).toBe(true)
    expect(report.errors.some((e) => e.includes('"nope"'))).toBe(true)
  })

  it('registers every entry by ID with its category', () => {
    const registry = buildRegistry(atlasData)
    expect(registry.get('blue-planet')?.category).toBe('location')
    expect(registry.get('black-eye-matter')?.collection).toBe('bodies')
    expect(registry.get('evt-collision')?.category).toBe('event')
  })
})
