/**
 * Dropdown "Khoảng ngày" trên thanh công cụ.
 *
 * Cùng ý tưởng với chế độ Tuần — một khoảng ngày để XEM lịch — nhưng độ dài
 * tuỳ ý: 4 ngày, 5 ngày, 10 ngày, cả tháng… Nhập Từ/Đến rồi bấm Lưu là khoảng
 * được ghi vào danh sách bên dưới và bật lên xem ngay; bấm lại một mục trong
 * danh sách để bật lại bất cứ lúc nào.
 *
 * Xoá một khoảng chỉ bỏ lối tắt khỏi danh sách. Sự kiện nằm trong khoảng đó
 * KHÔNG bị xoá — đây chỉ là khung nhìn, không phải dữ liệu.
 */

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { cn } from '@/lib/cn'
import {
  addDays,
  countDaysBetween,
  formatRangeLabel,
  fromDateString,
  toDateString,
} from '@/lib/date'
import { useCalendarUi } from '@/stores/calendarUiStore'
import { useSavedRanges, type SavedRange } from '@/stores/savedRangesStore'

export function RangeMenu() {
  const { t } = useTranslation()
  const cursor = useCalendarUi((s) => s.cursor)
  const view = useCalendarUi((s) => s.view)
  const setCursor = useCalendarUi((s) => s.setCursor)
  const setView = useCalendarUi((s) => s.setView)
  const closeDay = useCalendarUi((s) => s.closeDay)
  const pushToast = useCalendarUi((s) => s.pushToast)

  const ranges = useSavedRanges((s) => s.ranges)
  const active = useSavedRanges((s) => s.active)
  const activeId = useSavedRanges((s) => s.activeId)
  const isRangeView = view === 'range'
  const save = useSavedRanges((s) => s.save)
  const activate = useSavedRanges((s) => s.activate)
  const remove = useSavedRanges((s) => s.remove)
  const deactivate = useSavedRanges((s) => s.deactivate)

  const [open, setOpen] = useState(false)
  const [start, setStart] = useState(() => toDateString(cursor))
  const [end, setEnd] = useState(() => toDateString(addDays(cursor, 4)))
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  // Esc đóng dropdown, giống các menu khác trên thanh công cụ.
  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  const invalidRange = end < start
  const dayCount = invalidRange ? 0 : countDaysBetween(start, end)

  function rangeLabel(range: SavedRange): string {
    return range.name ?? formatRangeLabel(fromDateString(range.start), fromDateString(range.end))
  }

  function showRange(range: SavedRange) {
    activate(range.id)
    // Con trỏ về đầu khoảng để thoát khung khoảng thì đang đứng đúng chỗ.
    setCursor(fromDateString(range.start))
    setView('range')
    closeDay()
    setOpen(false)
  }

  function handleSave() {
    setError(null)
    if (invalidRange) {
      setError(t('range.invalidRange'))
      return
    }
    const saved = save(start, end, name)
    setName('')
    showRange(saved)
    pushToast({ messageKey: 'range.savedToast', params: { range: rangeLabel(saved) } })
  }

  function handleDelete(range: SavedRange) {
    // Đang xem đúng khoảng vừa xoá thì quay về tháng. Sự kiện bên trong vẫn
    // nguyên vẹn — chỉ bỏ lối tắt khung nhìn.
    const wasActive = activeId === range.id
    remove(range.id)
    if (wasActive) setView('month')
    pushToast({ messageKey: 'range.deletedToast' })
  }

  return (
    <div className="relative">
      <Button
        size="icon"
        variant={isRangeView ? 'secondary' : 'ghost'}
        onClick={() => {
          // Mở dropdown thì nạp sẵn khoảng đang xem vào ô nhập.
          if (!open) {
            setStart(active?.start ?? toDateString(cursor))
            setEnd(active?.end ?? toDateString(addDays(cursor, 4)))
            setError(null)
          }
          setOpen((v) => !v)
        }}
        aria-expanded={open}
        aria-label={t('range.button')}
        title={t('range.button')}
      >
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect
            x="1.75"
            y="3.25"
            width="12.5"
            height="11"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path d="M1.75 6.75h12.5" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M4.5 1.75v3M11.5 1.75v3"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M5.25 9.5h2.5M5.25 11.75h5.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </Button>

      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-30 cursor-default"
            aria-label={t('common.close')}
            onClick={() => setOpen(false)}
            tabIndex={-1}
          />
          <div
            role="dialog"
            aria-label={t('range.title')}
            className="animate-fade-in absolute right-0 z-40 mt-1 w-72 rounded-[var(--radius-note)] border border-[var(--color-rule-strong)] bg-[var(--color-paper-raised)] p-2 shadow-[0_6px_20px_rgba(0,0,0,0.10)]"
          >
            <p className="px-1 pb-1 text-micro text-[var(--color-ink-faint)]">
              {t('range.setHint')}
            </p>

            {/* Đặt khoảng mới */}
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('range.from')}>
                <Input
                  type="date"
                  value={start}
                  onChange={(e) => {
                    setStart(e.target.value)
                    setError(null)
                  }}
                />
              </Field>
              <Field
                label={t('range.to')}
                error={invalidRange ? t('range.invalidRange') : undefined}
              >
                <Input
                  type="date"
                  value={end}
                  min={start}
                  onChange={(e) => {
                    setEnd(e.target.value)
                    setError(null)
                  }}
                />
              </Field>
            </div>

            <p className="tnum px-1 pt-1 text-micro text-[var(--color-ink-faint)]">
              {invalidRange
                ? '—'
                : `${t('range.days', { count: dayCount })} · ${formatRangeLabel(
                    fromDateString(start),
                    fromDateString(end),
                  )}`}
            </p>

            <div className="mt-2 flex items-center gap-2">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('range.namePlaceholder')}
                aria-label={t('range.namePlaceholder')}
                className="min-w-0 flex-1"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave()
                }}
              />
              <Button variant="primary" size="sm" onClick={handleSave}>
                {t('range.save')}
              </Button>
            </div>

            {error ? (
              <p className="px-1 pt-1 text-micro text-[var(--color-danger)]">{error}</p>
            ) : null}

            {/* Danh sách khoảng đã lưu */}
            <div className="mt-2 border-t border-[var(--color-rule)] pt-1.5">
              <p className="px-1 pb-1 text-micro text-[var(--color-ink-faint)]">
                {t('range.savedTitle')}
              </p>

              {ranges.length === 0 ? (
                <p className="px-1 py-1.5 text-mini text-[var(--color-ink-faint)]">
                  {t('range.empty')}
                </p>
              ) : (
                <ul className="scroll-thin flex max-h-56 flex-col gap-0.5 overflow-y-auto">
                  {ranges.map((range) => {
                    const isActive = isRangeView && activeId === range.id
                    return (
                      <li key={range.id} className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => showRange(range)}
                          aria-current={isActive ? 'true' : undefined}
                          className={cn(
                            'flex min-w-0 flex-1 flex-col rounded-[6px] px-2 py-1.5 text-left transition-colors hover:bg-[var(--color-paper-sunken)]',
                            isActive && 'bg-[var(--color-accent-soft)]',
                          )}
                        >
                          <span
                            className={cn(
                              'truncate text-mini font-medium',
                              isActive
                                ? 'text-[var(--color-accent)]'
                                : 'text-[var(--color-ink)]',
                            )}
                          >
                            {rangeLabel(range)}
                          </span>
                          <span className="tnum truncate text-micro text-[var(--color-ink-faint)]">
                            {formatRangeLabel(
                              fromDateString(range.start),
                              fromDateString(range.end),
                            )}
                            {' · '}
                            {t('range.days', {
                              count: countDaysBetween(range.start, range.end),
                            })}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(range)}
                          aria-label={t('range.delete')}
                          title={t('range.delete')}
                          className="shrink-0 rounded p-1.5 text-[var(--color-ink-faint)] transition-colors hover:bg-[var(--color-paper-sunken)] hover:text-[var(--color-danger)]"
                        >
                          <svg
                            width="13"
                            height="13"
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.2h5.8l.6-8.2"
                              stroke="currentColor"
                              strokeWidth="1.3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}

              {isRangeView ? (
                <button
                  type="button"
                  onClick={() => {
                    deactivate()
                    setView('month')
                    setOpen(false)
                  }}
                  className="mt-1 w-full rounded-[6px] px-2 py-1.5 text-left text-mini text-[var(--color-ink-soft)] transition-colors hover:bg-[var(--color-paper-sunken)]"
                >
                  {t('range.exit')}
                </button>
              ) : null}
            </div>

            <p className="px-1 pt-1.5 text-micro text-[var(--color-ink-faint)]">
              {t('range.deleteHint')}
            </p>
          </div>
        </>
      ) : null}
    </div>
  )
}
