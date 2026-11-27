/**
 * Popup "Chọn khoảng ngày" — tạo lịch cho một khoảng tuỳ ý (4 ngày, 5 ngày,
 * 10 ngày…), không phụ thuộc chuyện khoảng đó có đúng một tuần hay không.
 *
 * Hai kiểu dùng:
 *  1. Không lặp: mỗi ngày một mục rời (hoặc một mục trải cả khoảng).
 *  2. Có lặp: các ngày LIỀN NHAU được gom thành một chuỗi lặp — ví dụ "mỗi tuần
 *     học 5 ngày liền" là MỘT chuỗi T2–T6 lặp hàng tuần, chứ không phải 5 mục
 *     rời. Đây là thứ mà chọn theo "thứ trong tuần" không diễn đạt được.
 */

import { useMemo, useState } from 'react'
import { addDays, isWeekend } from 'date-fns'
import { useTranslation } from 'react-i18next'

import {
  DEFAULT_RECURRENCE,
  RecurrenceField,
  toRecurrencePayload,
  type RecurrenceValue,
} from '@/components/event/RecurrenceField'
import { Button } from '@/components/ui/Button'
import { Field, Input, SegmentedControl, Switch } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import {
  consecutiveRuns,
  countDaysInRange,
  daysBetween,
  formatRangeLabel,
  fromDateString,
  toDateString,
} from '@/lib/date'
import { translateApiError } from '@/lib/errors'
import { useCreateEventsBulk } from '@/lib/hooks'
import { useAuthStore } from '@/stores/authStore'
import { useCalendarUi } from '@/stores/calendarUiStore'
import type { BulkMode, Calendar } from '@/types'

interface RangeCreateDialogProps {
  calendars: Calendar[]
}

export function RangeCreateDialog({ calendars }: RangeCreateDialogProps) {
  const { t } = useTranslation()
  const pushToast = useCalendarUi((s) => s.pushToast)
  const closeRangeDialog = useCalendarUi((s) => s.closeRangeDialog)
  const setCursor = useCalendarUi((s) => s.setCursor)
  const cursor = useCalendarUi((s) => s.cursor)
  const weekStart = useAuthStore((s) => s.user?.week_start ?? 1)
  const createBulk = useCreateEventsBulk()

  // Mặc định: 5 ngày bắt đầu từ ngày đang xem — đúng use case thường gặp.
  const [startDate, setStartDate] = useState(() => toDateString(cursor))
  const [endDate, setEndDate] = useState(() => toDateString(addDays(cursor, 4)))
  const [title, setTitle] = useState('')
  const [mode, setMode] = useState<BulkMode>('per_day')
  const [skipWeekends, setSkipWeekends] = useState(false)
  const [isAllDay, setIsAllDay] = useState(true)
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:00')
  const [repeat, setRepeat] = useState(false)
  const [recurrence, setRecurrence] = useState<RecurrenceValue>({
    ...DEFAULT_RECURRENCE,
    mode: 'WEEKLY',
  })
  const [error, setError] = useState<string | null>(null)

  const defaultCalendarId = useMemo(
    () => calendars.find((c) => c.is_default)?.id ?? calendars[0]?.id ?? '',
    [calendars],
  )
  const [calendarId, setCalendarId] = useState(defaultCalendarId)

  const start = fromDateString(startDate)
  const end = fromDateString(endDate)
  const invalidRange = endDate < startDate
  const dayCount = invalidRange ? 0 : countDaysInRange(start, end, skipWeekends)
  const runs = repeat && !invalidRange
    ? consecutiveRuns(daysBetween(start, end).filter((d) => !skipWeekends || !isWeekend(d)))
    : []

  async function handleSubmit() {
    setError(null)
    if (!title.trim()) {
      setError(t('validation.titleRequired'))
      return
    }
    if (invalidRange) {
      setError(t('range.invalidRange'))
      return
    }
    if (mode === 'per_day' && dayCount === 0) {
      setError(t('range.noDays'))
      return
    }

    try {
      const created = await createBulk.mutateAsync({
        title: title.trim(),
        start_date: startDate,
        end_date: endDate,
        mode,
        skip_weekends: skipWeekends,
        is_all_day: isAllDay,
        start_time: isAllDay ? null : `${startTime}:00`,
        end_time: isAllDay ? null : `${endTime}:00`,
        calendar_id: calendarId || null,
        recurrence: repeat && mode === 'per_day' ? toRecurrencePayload(recurrence) : null,
      })
      pushToast({ messageKey: 'event.createdCount', params: { count: created.length } })
      // Đưa con trỏ về đầu khoảng vừa tạo để người dùng thấy kết quả ngay.
      setCursor(start)
      closeRangeDialog()
    } catch (err) {
      setError(translateApiError(err, t))
    }
  }

  const busy = createBulk.isPending

  return (
    <Modal
      open
      onClose={closeRangeDialog}
      title={t('range.title')}
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="text-mini text-[var(--color-ink-faint)]">
            {t('range.willCreate', { count: mode === 'span' ? 1 : dayCount })}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={closeRangeDialog} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={() => void handleSubmit()} disabled={busy}>
              {t('common.save')}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Khoảng ngày nhập tay */}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('range.from')}>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value)
                setError(null)
              }}
              autoFocus
            />
          </Field>
          <Field label={t('range.to')} error={invalidRange ? t('range.invalidRange') : undefined}>
            <Input
              type="date"
              value={endDate}
              min={startDate}
              onChange={(e) => {
                setEndDate(e.target.value)
                setError(null)
              }}
            />
          </Field>
        </div>

        {/* Xem trước khoảng */}
        <div className="rounded-[var(--radius-note)] border border-[var(--color-rule)] bg-[var(--color-paper-sunken)] px-3 py-2">
          <p className="tnum text-sm font-medium text-[var(--color-ink)]">
            {invalidRange ? '—' : formatRangeLabel(start, end)}
          </p>
          <p className="text-micro text-[var(--color-ink-faint)]">
            {t('range.days', { count: dayCount })}
            {repeat && runs.length > 0
              ? ` · ${t('range.runs', { count: runs.length })}`
              : null}
          </p>
        </div>

        <Field label={t('event.titlePlaceholder')}>
          <Input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
              setError(null)
            }}
            placeholder={t('event.titlePlaceholder')}
          />
        </Field>

        <Field label={t('bulk.modeLabel')}>
          <SegmentedControl<BulkMode>
            value={mode}
            onChange={(next) => {
              setMode(next)
              // "Một lịch dài" không gộp cụm được -> tắt lặp cho khỏi gửi thừa.
              if (next === 'span') setRepeat(false)
            }}
            options={[
              { value: 'per_day', label: t('bulk.modePerDay') },
              { value: 'span', label: t('bulk.modeSpan') },
            ]}
          />
        </Field>

        {mode === 'per_day' ? (
          <div className="flex flex-col gap-1">
            <Switch
              checked={skipWeekends}
              onChange={setSkipWeekends}
              label={t('bulk.skipWeekends')}
            />
            {dayCount === 0 ? (
              <p className="pl-11 text-micro text-[var(--color-danger)]">{t('range.noDays')}</p>
            ) : null}
          </div>
        ) : null}

        {/* Giờ */}
        <div className="flex flex-col gap-2">
          <Switch checked={isAllDay} onChange={setIsAllDay} label={t('event.allDay')} />
          {!isAllDay ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('event.startTime')}>
                  <Input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </Field>
                <Field label={t('event.endTime')}>
                  <Input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </Field>
              </div>
              <p className="text-micro text-[var(--color-ink-faint)]">{t('range.timesHint')}</p>
            </>
          ) : null}
        </div>

        {/* Lịch con */}
        <Field label={t('event.calendar')}>
          <select
            value={calendarId}
            onChange={(e) => setCalendarId(e.target.value)}
            className="w-full cursor-pointer rounded-[var(--radius-note)] border border-[var(--color-rule-strong)] bg-[var(--color-paper-raised)] px-2.5 py-1.5 text-sm focus:border-[var(--color-accent)] focus:outline-none"
          >
            {calendars.map((calendar) => (
              <option key={calendar.id} value={calendar.id}>
                {calendar.name}
              </option>
            ))}
          </select>
        </Field>

        {/* Lặp lại cả khoảng */}
        {mode === 'per_day' ? (
          <div className="flex flex-col gap-2 border-t border-[var(--color-rule)] pt-3">
            <Switch checked={repeat} onChange={setRepeat} label={t('range.repeat')} />
            <p className="pl-11 text-micro text-[var(--color-ink-faint)]">{t('range.repeatHint')}</p>
            {repeat ? (
              <div className="pl-11">
                <RecurrenceField
                  value={recurrence}
                  onChange={setRecurrence}
                  startDate={start}
                  weekStart={weekStart}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-[var(--radius-note)] border border-[var(--color-danger)] px-3 py-2 text-mini text-[var(--color-danger)]">
            {error}
          </div>
        ) : null}
      </div>
    </Modal>
  )
}
