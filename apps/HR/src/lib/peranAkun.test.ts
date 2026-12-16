import { describe, expect, it } from 'vitest'
import { alasanTolakKelolaAkun } from './peranAkun'

const hr = { pemanggilId: 'hr1', pemanggilPeran: 'admin_hr' }

describe('alasanTolakKelolaAkun', () => {
  it('admin_hr tidak boleh menyentuh akun owner/admin', () => {
    expect(alasanTolakKelolaAkun({ ...hr, targetId: 'o1', targetPeranLama: 'owner', aksiAkses: true })).toMatch(/owner/)
    expect(alasanTolakKelolaAkun({ ...hr, targetId: 'a1', targetPeranLama: 'admin' })).toMatch(/admin/)
  })

  it('admin_hr tidak boleh memberi peran owner/admin/developer', () => {
    expect(alasanTolakKelolaAkun({ ...hr, targetPeranBaru: 'owner' })).toMatch(/owner/)
    expect(alasanTolakKelolaAkun({ ...hr, targetId: 'c1', targetPeranLama: 'crew', targetPeranBaru: 'developer' })).toMatch(/developer/)
  })

  it('admin_hr boleh mengelola crew dan memberi peran leader', () => {
    expect(alasanTolakKelolaAkun({ ...hr, targetId: 'c1', targetPeranLama: 'crew', targetPeranBaru: 'leader', aksiAkses: true })).toBeNull()
  })

  it('tidak ada yang boleh mengubah peran/status akun sendiri', () => {
    expect(alasanTolakKelolaAkun({ pemanggilId: 'o1', pemanggilPeran: 'owner', targetId: 'o1', targetPeranLama: 'owner', aksiAkses: true })).not.toBeNull()
    expect(alasanTolakKelolaAkun({ ...hr, targetId: 'hr1', targetPeranLama: 'admin_hr', targetPeranBaru: 'spv' })).not.toBeNull()
  })

  it('boleh mengedit data diri sendiri tanpa mengubah peran', () => {
    expect(alasanTolakKelolaAkun({ ...hr, targetId: 'hr1', targetPeranLama: 'admin_hr', targetPeranBaru: 'admin_hr' })).toBeNull()
  })

  it('peran lain (spv) tidak boleh menyentuh admin_hr, boleh crew', () => {
    expect(alasanTolakKelolaAkun({ pemanggilId: 's1', pemanggilPeran: 'spv', targetId: 'h1', targetPeranLama: 'admin_hr', aksiAkses: true })).not.toBeNull()
    expect(alasanTolakKelolaAkun({ pemanggilId: 's1', pemanggilPeran: 'spv', targetId: 'c1', targetPeranLama: 'crew', aksiAkses: true })).toBeNull()
  })

  it('admin tidak boleh menyentuh owner, owner boleh menyentuh admin', () => {
    expect(alasanTolakKelolaAkun({ pemanggilId: 'a1', pemanggilPeran: 'admin', targetId: 'o1', targetPeranLama: 'owner' })).not.toBeNull()
    expect(alasanTolakKelolaAkun({ pemanggilId: 'o1', pemanggilPeran: 'owner', targetId: 'a1', targetPeranLama: 'admin', aksiAkses: true })).toBeNull()
  })
})
