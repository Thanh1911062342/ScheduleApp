/**
 * Khoảng ngày để XEM lịch — như chế độ Tuần nhưng dài ngắn tuỳ ý.
 *
 * Người dùng đặt Từ/Đến một lần, khoảng được lưu vào danh sách (`ranges`) để
 * bật lại nhanh từ dropdown trên thanh công cụ. `active` là khoảng đang xem.
 *
 * Điểm mấu chốt: đây CHỈ là khung nhìn. Xoá một khoảng chỉ bỏ mục khỏi danh
 * sách — sự kiện nằm trong khoảng đó vẫn nguyên vẹn, vì dữ liệu sự kiện do
 * backend giữ và không phụ thuộc vào việc ta đang xem rộng hay hẹp.
 *
 * Chỉ danh sách `ranges` được lưu vào localStorage (tiện ích giao diện của
 * từng trình duyệt). Khoảng đang xem không lưu: mở app lại về chế độ xem
 * thường, bật lại khoảng đã lưu nếu muốn.
 */

import { create } from 'zustand'

import { addDays, countDaysBetween, fromDateString, toDateString } from '@/lib/date'
import type { DateString } from '@/types'

const STORAGE_KEY = 'schedule.savedRanges'

/** Một khoảng ngày đã lưu để xem lại. */
export interface SavedRange {
  id: string
  /** Tên tự đặt; bỏ trống thì dropdown hiện nhãn ngày. */
  name?: string
  start: DateString
  end: DateString
}

function newId(): string {
  return `rng_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

function isDateString(value: unknown): value is DateString {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

/** Đọc localStorage; dữ liệu hỏng hoặc sai dạng thì coi như trống. */
function readPersisted(): SavedRange[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (r): r is SavedRange =>
        !!r &&
        typeof r.id === 'string' &&
        isDateString(r.start) &&
        isDateString(r.end) &&
        r.start <= r.end,
    )
  } catch {
    return []
  }
}

function persist(ranges: SavedRange[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ranges))
  } catch {
    // localStorage có thể bị chặn — chỉ mất phần ghi nhớ, không phải lỗi chặn.
  }
}

interface SavedRangesState {
  /** Danh sách khoảng đã lưu để bật lại. */
  ranges: SavedRange[]
  /** Khoảng đang xem; null = đang xem theo tháng/tuần/ngày. */
  active: { start: DateString; end: DateString } | null
  /** Mục đã lưu đang bật; null khi cửa sổ đã dịch khỏi mục gốc. */
  activeId: string | null

  /** Lưu một khoảng; trùng đúng cặp ngày thì dùng lại mục đã có. */
  save: (start: DateString, end: DateString, name?: string) => SavedRange
  /** Bật một khoảng đã lưu (chỉ đổi khung nhìn). */
  activate: (id: string) => void
  /** Xoá một khoảng khỏi danh sách. KHÔNG đụng tới sự kiện bên trong. */
  remove: (id: string) => void
  /** Đổi tên một khoảng đã lưu; chuỗi rỗng thì quay về nhãn ngày. */
  rename: (id: string, name: string) => void
  /** Tắt khung khoảng, quay về xem theo tháng. */
  deactivate: () => void
  /** Dịch cửa sổ đang xem đi `delta` lần độ dài của chính nó. */
  shift: (delta: number) => void
  /** Dời cửa sổ đang xem sao cho bắt đầu đúng `start`, giữ nguyên độ dài. */
  moveTo: (start: DateString) => void
}

export const useSavedRanges = create<SavedRangesState>((set, get) => ({
  ranges: readPersisted(),
  active: null,
  activeId: null,

  save: (start, end, name) => {
    const trimmed = (name ?? '').trim() || undefined
    const existing = get().ranges.find((r) => r.start === start && r.end === end)
    if (existing) {
      if (trimmed && trimmed !== existing.name) get().rename(existing.id, trimmed)
      return get().ranges.find((r) => r.id === existing.id) ?? existing
    }
    const range: SavedRange = { id: newId(), start, end, name: trimmed }
    const ranges = [...get().ranges, range]
    persist(ranges)
    set({ ranges })
    return range
  },

  activate: (id) => {
    const range = get().ranges.find((r) => r.id === id)
    if (!range) return
    set({ active: { start: range.start, end: range.end }, activeId: range.id })
  },

  remove: (id) => {
    const wasActive = get().activeId === id
    const ranges = get().ranges.filter((r) => r.id !== id)
    persist(ranges)
    // Xoá mục đang xem thì đóng khung khoảng — sự kiện vẫn còn nguyên.
    set({ ranges, ...(wasActive ? { active: null, activeId: null } : {}) })
  },

  rename: (id, name) => {
    const trimmed = name.trim() || undefined
    const ranges = get().ranges.map((r) => (r.id === id ? { ...r, name: trimmed } : r))
    persist(ranges)
    set({ ranges })
  },

  deactivate: () => set({ active: null, activeId: null }),

  shift: (delta) => {
    const { active } = get()
    if (!active || delta === 0) return
    const step = delta * Math.max(1, countDaysBetween(active.start, active.end))
    set({
      active: {
        start: toDateString(addDays(fromDateString(active.start), step)),
        end: toDateString(addDays(fromDateString(active.end), step)),
      },
      activeId: null,
    })
  },

  moveTo: (start) => {
    const { active } = get()
    if (!active) return
    const length = countDaysBetween(active.start, active.end)
    set({
      active: {
        start,
        end: toDateString(addDays(fromDateString(start), length - 1)),
      },
      activeId: null,
    })
  },
}))
