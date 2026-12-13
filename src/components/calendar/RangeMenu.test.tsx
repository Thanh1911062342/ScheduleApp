/**
 * Kiểm chứng dropdown "Khoảng ngày":
 *  - đặt Từ/Đến rồi Lưu -> khoảng hiện trong danh sách và bật lên xem;
 *  - bấm một mục đã lưu -> bật lại đúng khoảng đó;
 *  - xoá mục -> chỉ bỏ khỏi danh sách, không gọi API sự kiện nào.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import '@/lib/i18n'
import { eventsApi } from '@/lib/api'
import { RangeMenu } from './RangeMenu'
import { useCalendarUi } from '@/stores/calendarUiStore'
import { useSavedRanges } from '@/stores/savedRangesStore'

beforeEach(() => {
  localStorage.clear()
  useSavedRanges.setState({ ranges: [], active: null, activeId: null })
  useCalendarUi.setState({
    cursor: new Date(2026, 10, 23),
    view: 'month',
    toasts: [],
  })
  vi.restoreAllMocks()
})

/** jsdom không tra theo role được cho input[type=date] -> tìm thẳng. */
function dateInputs(): HTMLInputElement[] {
  return Array.from(document.querySelectorAll<HTMLInputElement>('input[type="date"]'))
}

function openMenu() {
  fireEvent.click(screen.getByRole('button', { name: /Khoảng ngày|Date range/ }))
}

describe('RangeMenu', () => {
  it('lưu khoảng mới rồi bật lên xem', async () => {
    render(<RangeMenu />)
    openMenu()

    // Mặc định 5 ngày kể từ con trỏ (23/11 -> 27/11).
    const [start, end] = dateInputs()
    expect(start.value).toBe('2026-11-23')
    expect(end.value).toBe('2026-11-27')

    fireEvent.change(screen.getByLabelText(/Tên gợi nhớ|Nickname/), {
      target: { value: 'Tuần học' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^Lưu$|^Save$/ }))

    await waitFor(() => expect(useSavedRanges.getState().ranges).toHaveLength(1))
    const state = useSavedRanges.getState()
    expect(state.ranges[0]).toMatchObject({
      name: 'Tuần học',
      start: '2026-11-23',
      end: '2026-11-27',
    })
    expect(state.active).toEqual({ start: '2026-11-23', end: '2026-11-27' })
    expect(useCalendarUi.getState().view).toBe('range')
  })

  it('bấm mục đã lưu để bật lại, và bật lại được sau khi tắt', async () => {
    const saved = useSavedRanges.getState().save('2026-12-01', '2026-12-04', 'Bốn ngày')
    render(<RangeMenu />)

    openMenu()
    fireEvent.click(screen.getByRole('button', { name: /Bốn ngày/ }))
    expect(useCalendarUi.getState().view).toBe('range')
    expect(useSavedRanges.getState().active).toEqual({
      start: '2026-12-01',
      end: '2026-12-04',
    })

    // Thoát khung khoảng.
    openMenu()
    fireEvent.click(screen.getByRole('button', { name: /Thoát khung khoảng|Exit range view/ }))
    expect(useCalendarUi.getState().view).toBe('month')
    expect(useSavedRanges.getState().active).toBeNull()

    // Mục vẫn còn trong danh sách để bật lại.
    expect(useSavedRanges.getState().ranges.map((r) => r.id)).toContain(saved.id)
  })

  it('xoá khoảng khỏi danh sách mà không gọi API sự kiện', async () => {
    const removeSpy = vi.spyOn(eventsApi, 'remove')
    useSavedRanges.getState().save('2026-12-01', '2026-12-04', 'Bốn ngày')
    render(<RangeMenu />)

    openMenu()
    fireEvent.click(
      screen.getByRole('button', { name: /Xoá khoảng khỏi danh sách|Remove range from list/ }),
    )

    await waitFor(() => expect(useSavedRanges.getState().ranges).toHaveLength(0))
    expect(removeSpy).not.toHaveBeenCalled()
  })

  it('ngày kết thúc trước ngày bắt đầu -> báo lỗi, không lưu', async () => {
    render(<RangeMenu />)
    openMenu()

    const [, end] = dateInputs()
    fireEvent.change(end, { target: { value: '2026-11-20' } })
    fireEvent.click(screen.getByRole('button', { name: /^Lưu$|^Save$/ }))

    await waitFor(() =>
      expect(
        screen.getAllByText(/Ngày kết thúc phải sau|End date must be after/).length,
      ).toBeGreaterThan(0),
    )
    expect(useSavedRanges.getState().ranges).toHaveLength(0)
  })
})
