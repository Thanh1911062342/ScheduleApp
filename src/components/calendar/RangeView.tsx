/**
 * Khung xem "khoảng ngày" — như chế độ Tuần nhưng độ dài tuỳ ý (4, 5, 10 ngày…).
 *
 * PC: lưới giờ với một cột cho mỗi ngày trong khoảng (dùng chung `TimeGrid`).
 * Mobile: danh sách agenda theo từng ngày trong khoảng.
 *
 * Đây chỉ là KHUNG NHÌN: chọn khoảng không tạo/sửa/xoá sự kiện nào.
 */

import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { TimeGrid, type TimeGridColumn } from '@/components/calendar/TimeGrid'
import { DayNoteButton } from '@/components/notes/DayNoteButton'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import {
  formatDayMonth,
  formatTime,
  toDateString,
  weekdayLongFor,
  weekdayShortFor,
} from '@/lib/date'
import { useCalendarUi } from '@/stores/calendarUiStore'
import type { DayNote, Occurrence } from '@/types'

interface RangeViewProps {
  /** Ngày đầu của khoảng đang xem (con trỏ khi view = 'range'). */
  cursor: Date
  /** Số ngày của khoảng, tính cả hai đầu. */
  dayCount: number
  weekStart: number
  occurrencesByDate: Map<string, Occurrence[]>
  /** Ghi chú theo ngày — hiện số ở tiêu đề cột. */
  notesByDate: Map<string, DayNote[]>
  onOpenDay: (date: string) => void
  onOpenEvent: (occurrence: Occurrence) => void
  onAddForDay: (date: string) => void
  /** Mở popup ghi chú của một ngày. */
  onOpenNotes: (date: string) => void
  onCreateRange?: (date: string, startMinutes: number, endMinutes: number) => void
  onCopyEventTo?: (
    occurrence: Occurrence,
    targetDateString: string,
    startMinutes: number | null,
  ) => void
}

export function RangeView({
  cursor,
  dayCount,
  weekStart,
  occurrencesByDate,
  notesByDate,
  onOpenDay,
  onOpenEvent,
  onAddForDay,
  onOpenNotes,
  onCreateRange,
  onCopyEventTo,
}: RangeViewProps) {
  const { t } = useTranslation()
  const zoom = useCalendarUi((s) => s.timelineZoom.week)
  const setTimelineZoom = useCalendarUi((s) => s.setTimelineZoom)
  const today = toDateString(new Date())

  // Khoảng dài thì không nhồi lưới giờ (mỗi cột chỉ còn vài pixel) — chuyển
  // sang agenda dọc cho dễ đọc. Ngưỡng 10 ngày đủ cho mọi cửa sổ máy tính.
  const dense = dayCount > 10

  const days = useMemo(
    () => Array.from({ length: dayCount }, (_, i) => {
      const date = new Date(cursor)
      date.setDate(date.getDate() + i)
      return date
    }),
    [cursor, dayCount],
  )

  const columns = useMemo<TimeGridColumn[]>(
    () =>
      days.map((day) => {
        const dateString = toDateString(day)
        const isToday = dateString === today
        return {
          dateString,
          occurrences: occurrencesByDate.get(dateString) ?? [],
          isToday,
          header: (
            <div className="flex w-full items-start">
              <button
                type="button"
                onClick={() => onOpenDay(dateString)}
                title={t('day.hintClick')}
                className="flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-1.5 transition-colors hover:bg-[var(--color-paper-sunken)]"
              >
                <span
                  className={cn(
                    'block text-[10px] font-medium tracking-[0.08em] uppercase',
                    isToday ? 'text-[var(--color-accent)]' : 'text-[var(--color-ink-soft)]',
                  )}
                >
                  {weekdayShortFor(day, weekStart)}
                </span>
                <span
                  className={cn(
                    'tnum flex h-8 w-8 items-center justify-center rounded-full text-lg font-medium leading-none',
                    isToday ? 'bg-[var(--color-accent)] text-white' : 'text-[var(--color-ink)]',
                  )}
                >
                  {day.getDate()}
                </span>
              </button>
              <DayNoteButton
                count={notesByDate.get(dateString)?.length ?? 0}
                onClick={() => onOpenNotes(dateString)}
                className="mt-1 mr-0.5"
              />
            </div>
          ),
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [days, occurrencesByDate, notesByDate, today, weekStart, onOpenDay, onOpenNotes, t],
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!dense ? (
        <TimeGrid
          columns={columns}
          onOpenEvent={onOpenEvent}
          zoom={zoom}
          onZoomChange={(z) => setTimelineZoom('week', z)}
          onCreateRange={(date, start, end) => {
            if (onCreateRange) onCreateRange(date, start, end)
            else onAddForDay(date)
          }}
          onCopyEventTo={onCopyEventTo}
          className="hidden min-h-0 flex-1 border-l border-[var(--color-rule)] md:flex"
        />
      ) : null}

      {/* Agenda dọc: mobile luôn dùng; PC dùng khi khoảng quá dài để kẻ cột. */}
      <div className={cn('scroll-thin min-h-0 flex-1 overflow-y-auto', !dense && 'md:hidden')}>
        {days.map((day) => {
          const dateString = toDateString(day)
          const items = occurrencesByDate.get(dateString) ?? []
          const isToday = dateString === today

          return (
            <section key={dateString} className="border-b border-[var(--color-rule)]">
              <div
                className={cn(
                  'flex items-center justify-between px-3 py-2',
                  isToday && 'bg-[var(--color-accent-soft)]',
                )}
              >
                <button
                  type="button"
                  onClick={() => onOpenDay(dateString)}
                  className="flex items-baseline gap-2 text-left"
                >
                  <span className="font-serif text-sm font-semibold text-[var(--color-ink)]">
                    {weekdayLongFor(day, weekStart)}
                  </span>
                  <span className="tnum text-mini text-[var(--color-ink-faint)]">
                    {formatDayMonth(day)}
                  </span>
                </button>
                <div className="flex items-center gap-1">
                  <DayNoteButton
                    count={notesByDate.get(dateString)?.length ?? 0}
                    onClick={() => onOpenNotes(dateString)}
                  />
                  <Button size="sm" variant="ghost" onClick={() => onAddForDay(dateString)}>
                    {t('common.add')}
                  </Button>
                </div>
              </div>

              {items.length === 0 ? (
                <p className="px-3 pb-3 text-micro text-[var(--color-ink-faint)]">
                  {t('day.noEvents')}
                </p>
              ) : (
                <div className="flex flex-col gap-1 px-3 pb-3">
                  {items.map((occ) => (
                    <button
                      key={occ.occurrence_key}
                      type="button"
                      onClick={() => onOpenEvent(occ)}
                      className="flex items-start gap-2 rounded-[6px] border border-[var(--color-rule)] px-2 py-1.5 text-left"
                    >
                      <span
                        className="mt-0.5 h-3 w-[3px] shrink-0 rounded-full"
                        style={{ backgroundColor: occ.color ?? occ.calendar.color }}
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            'block truncate text-mini font-medium text-[var(--color-ink)]',
                            occ.status === 'done' && 'line-through opacity-60',
                          )}
                        >
                          {occ.title}
                        </span>
                        <span className="tnum block text-micro text-[var(--color-ink-faint)]">
                          {occ.is_all_day ? t('event.allDay') : formatTime(occ.start_time)}
                          {occ.location ? ` · ${occ.location}` : ''}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
