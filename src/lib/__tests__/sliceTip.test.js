import { it, expect } from 'vitest'
import { sliceAt } from '../sliceTip.js'

it('picks the donut slice under the pointer', () => {
  const list = [{ name: 'Food', amount: 75 }, { name: 'Travel', amount: 25 }]
  expect(sliceAt(list, 100, 0.5, String)).toBe('Food: 75 (75%)')
  expect(sliceAt(list, 100, 0.9, String)).toBe('Travel: 25 (25%)')
})
