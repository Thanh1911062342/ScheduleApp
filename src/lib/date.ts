/**
 * Tiện ích ngày giờ.
 *
 * Nguyên tắc: mọi thao tác trên ngày đều dùng chuỗi `YYYY-MM-DD` và đối tượng
 * `Date` ở giờ ĐỊA PHƯƠNG (không UTC). Không bao giờ gọi `toISOString()` để
 * lấy ngày — hàm đó trả UTC và sẽ lệch một ngày với múi giờ dương.
 */

import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  isWeekend,
  parse,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { enUS, vi as viLocale } from 'date-fns/locale'
import type { Locale as DateFnsLocale } from 'date-fns'

import i18n from '@/lib/i18n'
import type { DateString, Locale, TimeString } from '@/types'

const DATE_FNS_LOCALES: Record<Locale, DateFnsLocale> = {
  vi: viLocale,
  en: enUS,
}

/** Locale date-fns khớp với ngôn ngữ giao diện đang chọn. */
export function currentDateLocale(): DateFnsLocale {
  const lng = i18n.language
  return DATE_FNS_LOCALES[lng === 'en' ? 'en' : 'vi']
}

/** Dịch một khoá i18n (dùng cho chuỗi định dạng ngày). */
function t(key: string, options?: Record<string, unknown>): string {
  return i18n.t(key, options) as string
}

// --- Chuyển đổi --------------------------------------------------------------

/** `Date` (giờ địa phương) -> `YYYY-MM-DD`. KHÔNG dùng toISOString(). */
export function toDateString(date: Date): DateString {
  return format(date, 'yyyy-MM-dd')
}

/** `YYYY-MM-DD` -> `Date` ở nửa đêm giờ địa phương. */
export function fromDateString(value: DateString): Date {
  return parse(value, 'yyyy-MM-dd', new Date())
}

/** `HH:mm:ss` hoặc `HH:mm` -> `HH:mm` để hiển thị và cho input[type=time]. */
export function toTimeInputValue(value: TimeString | null | undefined): string {
  if (!value) return ''
  return value.slice(0, 5)
}

/** `HH:mm` -> `HH:mm:00` để gửi lên backend. */
export function toTimeString(value: string): TimeString {
  return value.length === 5 ? `${value}:00` : value
}

// --- Định dạng hiển thị ------------------------------------------------------

export function formatMonthYear(date: Date): string {
  return format(date, t('calendar.formats.monthYear'), { locale: currentDateLocale() })
}

export function formatFullDate(value: DateString | Date): string {
  const date = typeof value === 'string' ? fromDateString(value) : value
  return format(date, t('calendar.formats.fullDate'), { locale: currentDateLocale() })
}

export function formatShortDate(value: DateString | Date): string {
  const date = typeof value === 'string' ? fromDateString(value) : value
  return format(date, t('calendar.formats.shortDate'), { locale: currentDateLocale() })
}

export function formatDayMonth(value: DateString | Date): string {
  const date = typeof value === 'string' ? fromDateString(value) : value
  return format(date, t('calendar.formats.dayMonth'), { locale: currentDateLocale() })
}

export function formatTime(value: TimeString | null | undefined): string {
  if (!value) return ''
  const [hours, minutes] = value.split(':')
  return format(
    parse(`${hours}:${minutes}`, 'HH:mm', new Date()),
    t('calendar.formats.time'),
    { locale: currentDateLocale() },
  )
}

/** Tên thứ viết tắt, đã xoay theo ngày bắt đầu tuần của user. */
export function weekdayLabels(weekStart: number): string[] {
  const labels = i18n.t('calendar.weekdaysShort', { returnObjects: true }) as string[]
  if (!Array.isArray(labels) || labels.length !== 7) {
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  }
  return rotateByWeekStart(labels, weekStart)
}

export function weekdayLongLabel(weekStart: number, index: number): string {
  const labels = i18n.t('calendar.weekdaysLong', { returnObjects: true }) as string[]
  if (!Array.isArray(labels) || labels.length !== 7) {
    return ''
  }
  return rotateByWeekStart(labels, weekStart)[index] ?? ''
}

/** Vị trí của một ngày trong tuần đã xoay theo `weekStart` (0..6). */
function weekdayIndex(date: Date, weekStart: number): number {
  return (date.getDay() - weekStart + 7) % 7
}

/** Tên thứ viết tắt của MỘT ngày cụ thể — dùng cho khung xem tuỳ chọn. */
export function weekdayShortFor(date: Date, weekStart: number): string {
  return weekdayLabels(weekStart)[weekdayIndex(date, weekStart)] ?? ''
}

/** Tên thứ đầy đủ của MỘT ngày cụ thể — dùng cho danh sách agenda. */
export function weekdayLongFor(date: Date, weekStart: number): string {
  return weekdayLongLabel(weekStart, weekdayIndex(date, weekStart))
}

/** Xoay mảng 7 phần tử (T2..CN) theo ngày bắt đầu tuần: 1 = T2, 0 = CN. */
function rotateByWeekStart<T>(items: T[], weekStart: number): T[] {
  if (weekStart === 0) {
    // Chủ nhật lên đầu.
    return [items[6], ...items.slice(0, 6)]
  }
  return items
}

// --- Logic lịch --------------------------------------------------------------

/**
 * 42 ngày của lưới tháng (6 tuần), gồm các ngày đệm của tháng kề.
 * Số ô cố định để lưới không nhảy chiều cao khi đổi tháng.
 */
export function monthGridDays(monthCursor: Date, weekStart: number): Date[] {
  const first = startOfMonth(monthCursor)
  const gridStart = startOfWeek(first, { weekStartsOn: weekStart as 0 | 1 })
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
}

export function monthRange(monthCursor: Date): { start: Date; end: Date } {
  const first = startOfMonth(monthCursor)
  return { start: first, end: endOfMonth(monthCursor) }
}

/** Khoảng ngày mà lưới tháng thực sự hiển thị (rộng hơn tháng một chút). */
export function monthGridRange(
  monthCursor: Date,
  weekStart: number,
): { start: Date; end: Date } {
  const days = monthGridDays(monthCursor, weekStart)
  return { start: days[0], end: days[days.length - 1] }
}

export function weekDays(cursor: Date, weekStart: number): Date[] {
  const first = startOfWeek(cursor, { weekStartsOn: weekStart as 0 | 1 })
  return Array.from({ length: 7 }, (_, i) => addDays(first, i))
}

export function daysBetween(start: Date, end: Date): Date[] {
  const [from, to] = start <= end ? [start, end] : [end, start]
  return eachDayOfInterval({ start: from, end: to })
}

/** Chuẩn hoá khoảng ngày: trả [đầu, cuối] theo đúng thứ tự thời gian. */
export function normalizeRange(a: Date, b: Date): { start: Date; end: Date } {
  return a <= b ? { start: a, end: b } : { start: b, end: a }
}

export function countDaysInRange(start: Date, end: Date, skipWeekends: boolean): number {
  return daysBetween(start, end).filter((d) => !skipWeekends || !isWeekend(d)).length
}

/** Số ngày của khoảng, tính cả hai đầu: 23/11..27/11 -> 5. */
export function countDaysBetween(start: DateString, end: DateString): number {
  return differenceInCalendarDays(fromDateString(end), fromDateString(start)) + 1
}

/** Dịch con trỏ theo đơn vị của chế độ xem: tháng / tuần / ngày. */
export function shiftCursor(
  cursor: Date,
  view: 'month' | 'week' | 'day',
  delta: number,
): Date {
  if (view === 'week') return addDays(cursor, delta * 7)
  if (view === 'day') return addDays(cursor, delta)
  return addMonths(cursor, delta)
}

/** Tiêu đề thanh công cụ theo chế độ xem đang chọn. */
export function formatCursorTitle(
  cursor: Date,
  view: 'month' | 'week' | 'day',
  weekStart = 1,
): string {
  const locale = currentDateLocale()
  if (view === 'month') return formatMonthYear(cursor)

  if (view === 'day') {
    return format(cursor, t('calendar.formats.fullDate'), { locale })
  }

  // Tuần: "13/10 – 19/10/2026"; vắt qua hai tháng sẽ hiện đủ hai bên.
  const days = weekDays(cursor, weekStart)
  return formatRangeLabel(days[0], days[6])
}

/** Nhãn khoảng ngày: "19/10 – 25/10/2026" (gộp tháng khi cùng tháng). */
export function formatRangeLabel(start: Date, end: Date): string {
  const locale = currentDateLocale()
  if (isSameMonth(start, end)) {
    return `${format(start, t('calendar.formats.dayMonth'), { locale })} – ${format(
      end,
      t('calendar.formats.shortDate'),
      { locale },
    )}`
  }
  return `${format(start, t('calendar.formats.shortDate'), { locale })} – ${format(
    end,
    t('calendar.formats.shortDate'),
    { locale },
  )}`
}

export { addDays, addMonths, isSameDay, isSameMonth, isToday, isWeekend, startOfMonth }
/** `HH:mm(:ss)` -> số phút tính từ nửa đêm. Không hợp lệ thì trả null. */
export function timeToMinutes(value: TimeString | null | undefined): number | null {
  if (!value) return null
  const [h, m] = value.split(':')
  const hours = Number(h)
  const minutes = Number(m)
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null
  return hours * 60 + minutes
}

/** Nhãn giờ trên cột trái của timeline: "3 PM" / "15:00" theo ngôn ngữ. */
export function formatHourLabel(hour: number): string {
  const date = new Date(2000, 0, 1, hour, 0, 0)
  return format(date, t('calendar.formats.hour'), { locale: currentDateLocale() })
}
