'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react'

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

const DAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

function parseIsoDate(raw: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim())
  if (!match) return null
  const year = Number.parseInt(match[1], 10)
  const month = Number.parseInt(match[2], 10) - 1
  const day = Number.parseInt(match[3], 10)
  if (month < 0 || month > 11 || day < 1 || day > 31) return null
  return { year, month, day }
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function getLocalTodayIso(): string {
  const now = new Date()
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate())
}

interface CustomDatePickerProps {
  value: string
  onChange: (isoDate: string) => void
  disabled?: boolean
  placeholder?: string
  ariaLabel?: string
}

export function CustomDatePicker({
  value,
  onChange,
  disabled = false,
  placeholder = 'Pilih tanggal',
  ariaLabel = 'Pilih tanggal',
}: CustomDatePickerProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null)

  const parsed = useMemo(() => parseIsoDate(value), [value])
  const todayIso = useMemo(() => getLocalTodayIso(), [])

  const [viewYear, setViewYear] = useState<number>(() => parsed?.year ?? new Date().getFullYear())
  const [viewMonth, setViewMonth] = useState<number>(() => parsed?.month ?? new Date().getMonth())

  useEffect(() => {
    if (open && parsed) {
      setViewYear(parsed.year)
      setViewMonth(parsed.month)
    }
  }, [open, parsed])

  const updatePosition = () => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const popW = 280
    const popH = 310
    const viewportW = window.innerWidth
    const viewportH = window.innerHeight

    let left = rect.left
    if (left + popW > viewportW - 8) {
      left = Math.max(8, viewportW - 8 - popW)
    }

    const spaceBelow = viewportH - rect.bottom - 12
    const top =
      spaceBelow < popH && rect.top > popH
        ? Math.max(8, rect.top - popH - 6)
        : rect.bottom + 6

    setCoords({ top, left })
  }

  useEffect(() => {
    if (!open) return
    updatePosition()

    const onReposition = () => updatePosition()
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target)) return
      if (popoverRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    window.addEventListener('resize', onReposition)
    window.addEventListener('scroll', onReposition, true)
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('resize', onReposition)
      window.removeEventListener('scroll', onReposition, true)
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay()
    // Senin = 0 .. Minggu = 6
    const startOffset = (firstDayOfMonth + 6) % 7
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const cells: Array<{ day: number; iso: string } | null> = []

    for (let i = 0; i < startOffset; i++) {
      cells.push(null)
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: toIsoDate(viewYear, viewMonth, d) })
    }
    return cells
  }, [viewYear, viewMonth])

  const displayValue = parsed
    ? `${String(parsed.day).padStart(2, '0')}/${String(parsed.month + 1).padStart(2, '0')}/${parsed.year}`
    : ''

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return
          setOpen((prev) => !prev)
        }}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-xl border border-[#EFE8DE] transition-colors focus:outline-none focus:border-[#D9480F] ${
          disabled
            ? 'bg-stone-100 text-stone-500 cursor-not-allowed'
            : 'bg-white hover:border-stone-300 text-stone-800 cursor-pointer'
        } ${open ? 'border-[#D9480F] ring-2 ring-[#D9480F]/10' : ''}`}
      >
        <span className={displayValue ? 'font-mono text-stone-800' : 'text-stone-400'}>
          {displayValue || placeholder}
        </span>
        <Calendar className="w-3.5 h-3.5 text-stone-500 shrink-0" />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Kalender pemilih tanggal"
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: '280px',
              zIndex: 9999,
            }}
            className="bg-white border border-[#EFE8DE] rounded-2xl shadow-xl p-3 space-y-2.5"
          >
            {/* Header Bulan & Tahun */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1.5 rounded-lg text-stone-600 hover:bg-[#FAF8F5] hover:text-stone-900 transition-colors cursor-pointer"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-stone-900">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg text-stone-600 hover:bg-[#FAF8F5] hover:text-stone-900 transition-colors cursor-pointer"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Nama Hari */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {DAY_HEADERS.map((d) => (
                <div key={d} className="text-[10px] font-bold text-stone-400 py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Grid Tanggal */}
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="h-8" />
                }
                const isSelected = cell.iso === value
                const isToday = cell.iso === todayIso
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => {
                      onChange(cell.iso)
                      setOpen(false)
                    }}
                    className={`h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#D9480F] text-white font-bold'
                        : isToday
                        ? 'bg-orange-50 text-[#D9480F] border border-orange-200 hover:bg-orange-100'
                        : 'text-stone-700 hover:bg-[#FAF8F5]'
                    }`}
                  >
                    {cell.day}
                  </button>
                )
              })}
            </div>

            {/* Footer Aksi Cepat */}
            <div className="pt-2 border-t border-[#EFE8DE] flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  onChange(todayIso)
                  setOpen(false)
                }}
                className="text-[11px] font-bold text-[#D9480F] hover:underline cursor-pointer"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[11px] font-semibold text-stone-500 hover:text-stone-700 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
