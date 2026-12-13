/**
 * Kiểm chứng khung "khoảng ngày": lưu, bật, dịch, tắt và xoá.
 *
 * Điểm quan trọng nhất: xoá một khoảng đã lưu CHỈ bỏ lối tắt khung nhìn —
 * không có lời gọi API nào tới sự kiện, nên nội dung bên trong còn nguyên.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

import '@/lib/i18n'
import { eventsApi } from '@/lib/api'
import { useCalendarUi } from '@/stores/calendarUiStore'
import { useSavedRanges } from '@/stores/savedRangesStore'

beforeEach(() => {
  localStorage.clear()
  useSavedRanges.setState({ ranges: [], active: null, activeId: null })
  useCalendarUi.setState({ cursor: new Date(2026, 10, 23), view: 'month' })
  vi.restoreAllMocks()
})

describe('savedRangesStore', () => {
  it('lưu khoảng và bật lên xem', () => {
    const range = useSavedRanges.getState().save('2026-11-23', '2026-11-27', 'Tuần học')

    const state = useSavedRanges.getState()
    expect(state.ranges).toHaveLength(1)
    expect(state.ranges[0]).toMatchObject({
      id: range.id,
      name: 'Tuần học',
      start: '2026-11-23',
      end: '2026-11-27',
    })

    state.activate(range.id)
    expect(useSavedRanges.getState().active).toEqual({
      start: '2026-11-23',
      end: '2026-11-27',
    })
  })

  it('lưu trùng đúng cặp ngày thì dùng lại mục cũ', () => {
    const first = useSavedRanges.getState().save('2026-11-23', '2026-11-27')
    const second = useSavedRanges.getState().save('2026-11-23', '2026-11-27', 'Tên mới')

    expect(second.id).toBe(first.id)
    expect(useSavedRanges.getState().ranges).toHaveLength(1)
    expect(useSavedRanges.getState().ranges[0].name).toBe('Tên mới')
  })

  it('ghi danh sách vào localStorage để lần sau còn', () => {
    useSavedRanges.getState().save('2026-12-01', '2026-12-05')
    const raw = localStorage.getItem('schedule.savedRanges')
    expect(raw).toBeTruthy()
    expect(JSON.parse(raw as string)[0]).toMatchObject({
      start: '2026-12-01',
      end: '2026-12-05',
    })
  })

  it('dịch cửa sổ đúng bằng độ dài khoảng', () => {
    const range = useSavedRanges.getState().save('2026-11-23', '2026-11-27') // 5 ngày
    useSavedRanges.getState().activate(range.id)
    useSavedRanges.getState().shift(1)

    expect(useSavedRanges.getState().active).toEqual({
      start: '2026-11-28',
      end: '2026-12-02',
    })
    // Đã rời khỏi mục gốc nên không còn mục nào được đánh dấu đang bật.
    expect(useSavedRanges.getState().activeId).toBeNull()
  })

  it('xoá khoảng không đụng tới sự kiện (không gọi API nào)', () => {
    const removeSpy = vi.spyOn(eventsApi, 'remove')
    const range = useSavedRanges.getState().save('2026-11-23', '2026-11-27')
    useSavedRanges.getState().activate(range.id)

    useSavedRanges.getState().remove(range.id)

    const state = useSavedRanges.getState()
    expect(state.ranges).toHaveLength(0)
    expect(state.active).toBeNull()
    expect(removeSpy).not.toHaveBeenCalled()
  })

  it('dữ liệu localStorage hỏng thì bỏ qua, không vỡ app', () => {
    localStorage.setItem('schedule.savedRanges', '{"not":"an array"}')
    // Đọc lại qua đúng hàm khởi tạo: mô phỏng bằng cách nạp lại module.
    vi.resetModules()
    return import('@/stores/savedRangesStore').then((mod) => {
      expect(mod.useSavedRanges.getState().ranges).toEqual([])
    })
  })
})
