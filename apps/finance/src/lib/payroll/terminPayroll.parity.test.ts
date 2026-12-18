import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/** terminPayroll.ts finance & HR harus identik (kecuali komentar kepala yang menunjuk salinan lain). */
describe('paritas terminPayroll finance ↔ HR', () => {
  it('badan berkas identik', () => {
    const badan = (p: string) => readFileSync(resolve(__dirname, p), 'utf8').replace(/\r\n/g, '\n').split('*/').slice(1).join('*/')
    expect(badan('../../../../HR/src/lib/payroll/terminPayroll.ts')).toBe(badan('./terminPayroll.ts'))
  })
})
