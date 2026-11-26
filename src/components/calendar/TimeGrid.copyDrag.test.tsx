/**
 * Kiểm chứng cử chỉ Ctrl + chuột phải kéo khối để sao chép:
 * giờ thả phải giữ đúng phút lẻ của khối gốc (khối 9:15 -> 9:15, không 9:00/9:30).
 *
 * jsdom không có layout thật, nên ta tự dựng `getBoundingClientRect` cho cột
 * và `document.elementFromPoint` để mô phỏng vị trí con trỏ.
 */

import { fireEvent, render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import '@/lib/i18n'
import { TimeGrid } from './TimeGrid'
import type { Calendar, Occurrence } from '@/types'

const HOUR_HEIGHT = 52 // mức zoom mặc định khi chưa đo được khung nhìn
const DAY = '2026-11-23'
const NEXT_DAY = '2026-11-24'

const calendar: Calendar = {
  id: 'cal-1',
  name: 'Cá nhân',
  color: '#4f8ef7',
  is_default: true,
  is_visible: true,
  position: 0,
}

function makeOccurrence(startTime: string, endTime: string): Occurrence {
  return {
    occurrence_key: `${DAY}:evt-1`,
    event_id: 'evt-1',
    occurrence_date: DAY,
    is_recurring: false,
    is_override: false,
    title: 'Họp',
    description: null,
    location: null,
    is_all_day: false,
    start_date: DAY,
    end_date: DAY,
    start_time: startTime,
    end_time: endTime,
    tzid: 'Asia/Ho_Chi_Minh',
    color: null,
    status: 'confirmed',
    calendar,
    checklist_total: 0,
    checklist_done: 0,
  }
}

/** y (px) của một phút trong ngày, theo hourHeight của lưới. */
function yFor(minutes: number): number {
  return (minutes / 60) * HOUR_HEIGHT
}

beforeEach(() => {
  // ResizeObserver không có trong jsdom.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  // Mọi cột đều bắt đầu ở y=0 với chiều cao trọn ngày.
  Element.prototype.getBoundingClientRect = function getRect(this: Element) {
    return {
      top: 0,
      left: 0,
      right: 400,
      bottom: 24 * HOUR_HEIGHT,
      width: 400,
      height: 24 * HOUR_HEIGHT,
      x: 0,
      y: 0,
      toJSON() {},
    } as DOMRect
  }
})

describe('TimeGrid — Ctrl + chuột phải kéo sao chép', () => {
  it('khối 9:15 thả ở 15:15 -> báo giờ đích đúng 15:15', () => {
    const onCopyEventTo = vi.fn()
    const occurrence = makeOccurrence('09:15:00', '10:15:00')

    render(
      <TimeGrid
        columns={[
          { dateString: DAY, occurrences: [occurrence] },
          { dateString: NEXT_DAY, occurrences: [] },
        ]}
        onOpenEvent={() => {}}
        onCreateRange={() => {}}
        onCopyEventTo={onCopyEventTo}
      />,
    )

    // Cột đích = cột ngày hôm sau; con trỏ đặt đúng mốc 15:15.
    const targetColumn = document.querySelector(`[data-day-column="${NEXT_DAY}"]`)!
    document.elementFromPoint = () => targetColumn

    const block = document.querySelector('[data-event-block]') as HTMLElement
    // Bấm vào chính giữa khối (9:45) rồi kéo sao cho mép khối rơi đúng 15:15:
    // grabOffset = 30' -> con trỏ phải ở 15:45.
    fireEvent.pointerDown(block, {
      pointerId: 1,
      pointerType: 'mouse',
      button: 2,
      buttons: 2,
      ctrlKey: true,
      clientX: 10,
      clientY: yFor(9 * 60 + 45),
    })
    fireEvent.pointerMove(block, {
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 10,
      clientY: yFor(15 * 60 + 45),
    })
    fireEvent.pointerUp(block, {
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 10,
      clientY: yFor(15 * 60 + 45),
    })

    expect(onCopyEventTo).toHaveBeenCalledTimes(1)
    const [, targetDate, startMinutes] = onCopyEventTo.mock.calls[0]
    expect(targetDate).toBe(NEXT_DAY)
    expect(startMinutes).toBe(15 * 60 + 15)
  })

  it('khối 9:15 kéo lệch vài phút vẫn không rơi về 9:00 / 9:30', () => {
    const onCopyEventTo = vi.fn()
    const occurrence = makeOccurrence('09:15:00', '10:15:00')

    render(
      <TimeGrid
        columns={[
          { dateString: DAY, occurrences: [occurrence] },
          { dateString: NEXT_DAY, occurrences: [] },
        ]}
        onOpenEvent={() => {}}
        onCreateRange={() => {}}
        onCopyEventTo={onCopyEventTo}
      />,
    )

    const targetColumn = document.querySelector(`[data-day-column="${NEXT_DAY}"]`)!
    document.elementFromPoint = () => targetColumn

    const block = document.querySelector('[data-event-block]') as HTMLElement
    // Con trỏ cắm ở 9:45 (offset 30'), thả ở 15:47 -> khối bắt đầu 15:17,
    // nấc neo theo :15 nên kết quả phải là 15:15 (gần nhất), không phải 15:00.
    fireEvent.pointerDown(block, {
      pointerId: 1,
      pointerType: 'mouse',
      button: 2,
      buttons: 2,
      ctrlKey: true,
      clientX: 10,
      clientY: yFor(9 * 60 + 45),
    })
    fireEvent.pointerMove(block, {
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 10,
      clientY: yFor(15 * 60 + 47),
    })
    fireEvent.pointerUp(block, {
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 10,
      clientY: yFor(15 * 60 + 47),
    })

    const [, , startMinutes] = onCopyEventTo.mock.calls[0]
    expect(startMinutes).toBe(15 * 60 + 15)
  })

  it('kéo thường (chuột trái) không kích hoạt sao chép', () => {
    const onCopyEventTo = vi.fn()
    const occurrence = makeOccurrence('09:15:00', '10:15:00')

    render(
      <TimeGrid
        columns={[{ dateString: DAY, occurrences: [occurrence] }]}
        onOpenEvent={() => {}}
        onCreateRange={() => {}}
        onCopyEventTo={onCopyEventTo}
      />,
    )

    const block = document.querySelector('[data-event-block]') as HTMLElement
    fireEvent.pointerDown(block, {
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      buttons: 1,
      clientX: 10,
      clientY: yFor(9 * 60 + 45),
    })
    fireEvent.pointerMove(block, { pointerId: 1, pointerType: 'mouse', clientX: 10, clientY: yFor(600) })
    fireEvent.pointerUp(block, { pointerId: 1, pointerType: 'mouse', clientX: 10, clientY: yFor(600) })

    expect(onCopyEventTo).not.toHaveBeenCalled()
  })
})
