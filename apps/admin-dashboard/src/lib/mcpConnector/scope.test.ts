import {
  bolehHrRinci,
  formatScopeString,
  MCP_DEFAULT_SCOPES,
  MCP_SCOPES,
  peranDiizinkanConnector,
  saringScopeUntukRole,
  scopeMaksimalUntukRole,
  uraiScopeString,
} from './scope'

describe('mcpConnector scope & role policy', () => {
  it('hanya mengizinkan role owner, admin, dan developer', () => {
    expect(peranDiizinkanConnector('owner')).toBe(true)
    expect(peranDiizinkanConnector('admin')).toBe(true)
    expect(peranDiizinkanConnector('developer')).toBe(true)
    expect(peranDiizinkanConnector('spv')).toBe(false)
    expect(peranDiizinkanConnector('admin_hr')).toBe(false)
    expect(peranDiizinkanConnector('mitra')).toBe(false)
    expect(peranDiizinkanConnector(null)).toBe(false)
  })

  it('hr_rinci hanya boleh untuk owner dan developer (BUKAN admin)', () => {
    expect(bolehHrRinci('owner')).toBe(true)
    expect(bolehHrRinci('developer')).toBe(true)
    expect(bolehHrRinci('admin')).toBe(false)
    expect(scopeMaksimalUntukRole('admin')).toEqual([...MCP_DEFAULT_SCOPES])
    expect(scopeMaksimalUntukRole('owner')).toEqual([...MCP_SCOPES])
  })

  it('saringScopeUntukRole menolak hr_rinci jika diminta oleh admin dan membuang scope asing/duplikat', () => {
    expect(saringScopeUntukRole(['penjualan', 'hr_rinci', 'penjualan', 'asing', 'marcom'], 'admin')).toEqual([
      'penjualan',
      'marcom',
    ])
    expect(saringScopeUntukRole(['penjualan', 'hr_rinci'], 'owner')).toEqual(['penjualan', 'hr_rinci'])
    expect(saringScopeUntukRole(['penjualan', 'hr_rinci'], 'developer')).toEqual(['penjualan', 'hr_rinci'])
    expect(saringScopeUntukRole(['penjualan'], 'kasir')).toEqual([])
  })

  it('uraiScopeString dan formatScopeString bekerja konsisten', () => {
    const parsed = uraiScopeString('penjualan marcom, unknown stok penjualan')
    expect(parsed).toEqual(['penjualan', 'marcom', 'stok'])
    expect(formatScopeString(parsed)).toBe('penjualan marcom stok')
  })
})
