'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search, X } from 'lucide-react'

export interface CustomSelectOption {
  value: string
  label: string
  sublabel?: string
}

interface CustomSelectProps {
  value: string
  options: CustomSelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  searchable?: boolean
  searchPlaceholder?: string
  disabled?: boolean
  icon?: React.ReactNode
  size?: 'sm' | 'md'
  className?: string
  menuMinWidth?: number
  ariaLabel?: string
}

export function CustomSelect({
  value,
  options,
  onChange,
  placeholder = 'Pilih opsi...',
  searchable = false,
  searchPlaceholder = 'Cari...',
  disabled = false,
  icon,
  size = 'md',
  className = '',
  menuMinWidth,
  ariaLabel,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean } | null>(null)

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  )

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q))
    )
  }, [options, query])

  const updatePosition = () => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const viewportW = window.innerWidth
    const viewportH = window.innerHeight
    const width = Math.max(rect.width, menuMinWidth ?? 0)
    const maxWidth = Math.min(width, viewportW - 16)
    let left = rect.left
    if (left + maxWidth > viewportW - 8) {
      left = Math.max(8, viewportW - 8 - maxWidth)
    }

    const estimatedMenuHeight = Math.min(options.length * 36 + (searchable ? 52 : 12), 280)
    const spaceBelow = viewportH - rect.bottom - 12
    const spaceAbove = rect.top - 12
    const openUp = spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow

    const top = openUp
      ? Math.max(8, rect.top - Math.min(estimatedMenuHeight, spaceAbove) - 6)
      : rect.bottom + 6

    setCoords({ top, left, width: maxWidth, openUp })
  }

  useEffect(() => {
    if (!open) return
    updatePosition()
    const timer = window.setTimeout(() => {
      if (searchable) searchInputRef.current?.focus()
    }, 0)

    const onReposition = () => updatePosition()
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target)) return
      if (menuRef.current?.contains(target)) return
      setOpen(false)
      setQuery('')
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setQuery('')
        triggerRef.current?.focus()
      }
    }

    window.addEventListener('resize', onReposition)
    window.addEventListener('scroll', onReposition, true)
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', onReposition)
      window.removeEventListener('scroll', onReposition, true)
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, searchable, options.length])

  const triggerClasses =
    size === 'sm'
      ? 'px-2.5 py-1.5 text-xs font-semibold rounded-xl bg-[#FAF8F5] border border-[#EFE8DE] hover:border-stone-300 text-stone-800'
      : 'w-full px-3 py-2 text-xs font-medium rounded-xl bg-white border border-[#EFE8DE] hover:border-stone-300 text-stone-800'

  return (
    <div className={`relative ${size === 'md' ? 'w-full' : 'inline-block'} ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return
          setOpen((prev) => !prev)
        }}
        className={`flex items-center justify-between gap-2 transition-colors focus:outline-none focus:border-[#D9480F] ${
          disabled ? 'bg-stone-100 text-stone-500 cursor-not-allowed' : 'cursor-pointer'
        } ${open ? 'border-[#D9480F] ring-2 ring-[#D9480F]/10' : ''} ${triggerClasses}`}
      >
        <span className="flex items-center gap-1.5 min-w-0 flex-1 text-left">
          {icon && <span className="shrink-0">{icon}</span>}
          <span className={`truncate ${selectedOption ? '' : 'text-stone-400'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-stone-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#D9480F]' : ''
          }`}
        />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              zIndex: 9999,
            }}
            className="bg-white border border-[#EFE8DE] rounded-xl shadow-lg overflow-hidden"
          >
            {searchable && (
              <div className="p-2 border-b border-[#EFE8DE] bg-[#FAF8F5]">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-[#EFE8DE] rounded-lg text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#D9480F]"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer"
                      aria-label="Hapus pencarian"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <ul className="max-h-56 overflow-y-auto py-1 divide-y divide-stone-50">
              {filteredOptions.length === 0 ? (
                <li className="px-3 py-4 text-center text-xs text-stone-400">
                  Tidak ada opsi yang cocok
                </li>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value
                  return (
                    <li key={opt.value} role="option" aria-selected={isSelected}>
                      <button
                        type="button"
                        onClick={() => {
                          onChange(opt.value)
                          setOpen(false)
                          setQuery('')
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-orange-50 text-[#D9480F] font-bold'
                            : 'text-stone-700 hover:bg-[#FAF8F5] font-medium'
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block leading-snug">{opt.label}</span>
                          {opt.sublabel && (
                            <span className="block text-[10px] text-stone-400 font-normal">
                              {opt.sublabel}
                            </span>
                          )}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#D9480F] shrink-0" />}
                      </button>
                    </li>
                  )
                })
              )}
            </ul>
          </div>,
          document.body
        )}
    </div>
  )
}
