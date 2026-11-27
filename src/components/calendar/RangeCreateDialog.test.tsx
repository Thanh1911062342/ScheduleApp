/**
 * Kiểm chứng popup "Chọn khoảng ngày": gửi đúng payload bulk, kể cả tuỳ chọn
 * lặp lại cả khoảng (backend sẽ gom các ngày liền nhau thành một chuỗi).
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import '@/lib/i18n'
import { RangeCreateDialog } from './RangeCreateDialog'
import { useCalendarUi } from '@/stores/calendarUiStore'
import type { Calendar } from '@/types'

const createBulk = vi.fn()
vi.mock('@/lib/hooks', () => ({
  useCreateEventsBulk: () => ({ mutateAsync: createBulk, isPending: false }),
}))

const calendars: Calendar[] = [
  {
    id: 'cal-1',
    name: 'Cá nhân',
    color: '#4f8ef7',
    is_default: true,
    is_visible: true,
    position: 0,
  },
]

beforeEach(() => {
  createBulk.mockReset()
  createBulk.mockResolvedValue([])
  // Khoảng mặc định của dialog lấy theo con trỏ — cố định để test ổn định.
  useCalendarUi.setState({ cursor: new Date(2026, 10, 23) })
})

function openDialog() {
  render(<RangeCreateDialog calendars={calendars} />)
}

describe('RangeCreateDialog', () => {
  it('mặc định là 5 ngày liên tiếp, gửi mode per_day không lặp', async () => {
    openDialog()
    fireEvent.change(screen.getByPlaceholderText(/Việc cần làm|What needs/), {
      target: { value: 'Hoc nhom' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Lưu|Save/ }))

    await waitFor(() => expect(createBulk).toHaveBeenCalledTimes(1))
    const payload = createBulk.mock.calls[0][0]
    expect(payload).toMatchObject({
      title: 'Hoc nhom',
      start_date: '2026-11-23',
      end_date: '2026-11-27',
      mode: 'per_day',
      skip_weekends: false,
      is_all_day: true,
      recurrence: null,
    })
  })

  it('bật "Lặp lại khoảng này" -> gửi kèm quy tắc tuần', async () => {
    openDialog()
    fireEvent.click(screen.getByRole('switch', { name: /Lặp lại|Repeat/ }))
    fireEvent.change(screen.getByPlaceholderText(/Việc cần làm|What needs/), {
      target: { value: 'Hoc tieng Anh' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Lưu|Save/ }))

    await waitFor(() => expect(createBulk).toHaveBeenCalledTimes(1))
    const payload = createBulk.mock.calls[0][0]
    expect(payload.recurrence).toMatchObject({ freq: 'WEEKLY' })
  })

  it('ngày kết thúc trước ngày bắt đầu -> báo lỗi, không gửi', async () => {
    openDialog()
    fireEvent.change(screen.getByPlaceholderText(/Việc cần làm|What needs/), {
      target: { value: 'X' },
    })
    // jsdom không có layout cho input[type=date] nên không tra theo role được;
    // tìm thẳng theo thuộc tính.
    const dateInputs = Array.from(
      document.querySelectorAll<HTMLInputElement>('input[type="date"]'),
    )
    fireEvent.change(dateInputs[1], { target: { value: '2026-11-20' } })
    fireEvent.click(screen.getByRole('button', { name: /Lưu|Save/ }))

    expect(createBulk).not.toHaveBeenCalled()
    // Thông báo hiện ở cả hint của ô "Đến ngày" lẫn khung lỗi phía dưới.
    await waitFor(() =>
      expect(
        screen.getAllByText(/Ngày kết thúc phải sau|End date must be after/).length,
      ).toBeGreaterThan(0),
    )
  })
})
