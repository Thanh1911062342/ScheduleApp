import { describe, expect, it } from 'vitest'

import { COPY_SNAP_MINUTES, snapCopyStart, TOTAL_MINUTES } from './copySnap'

/** "9:15" -> 555 */
function at(hh: number, mm: number): number {
  return hh * 60 + mm
}

describe('snapCopyStart — giữ đúng phút lẻ của khối gốc', () => {
  it('khối 9:15 kéo ngang vẫn thả đúng 9:15', () => {
    expect(snapCopyStart(at(9, 15), at(9, 15))).toBe(at(9, 15))
  })

  it('khối 9:15 thả đúng 15:15 -> ra 15:15, không bị ép về 15:00 hay 15:30', () => {
    const result = snapCopyStart(at(15, 15), at(9, 15))
    expect(result).toBe(at(15, 15))
    expect(result).not.toBe(at(15, 0))
    expect(result).not.toBe(at(15, 30))
  })

  it('khối 9:15 thả lệch 1-2 phút quanh 15:15 vẫn về 15:15', () => {
    expect(snapCopyStart(at(15, 16), at(9, 15))).toBe(at(15, 15))
    expect(snapCopyStart(at(15, 14), at(9, 15))).toBe(at(15, 15))
  })

  it('khối 9:17 giữ phút :17 ở mọi giờ', () => {
    for (const hour of [8, 10, 14, 20]) {
      expect(snapCopyStart(at(hour, 17), at(9, 17))).toBe(at(hour, 17))
    }
  })

  it('khối giờ tròn (9:00) bám nấc 5 phút bình thường', () => {
    expect(snapCopyStart(at(9, 2), at(9, 0))).toBe(at(9, 0))
    expect(snapCopyStart(at(9, 3), at(9, 0))).toBe(at(9, 5))
    expect(snapCopyStart(at(16, 28), at(9, 0))).toBe(at(16, 30))
  })

  it('mọi kết quả đều giữ nguyên phút lẻ của khối gốc', () => {
    const expected = at(0, 15) % COPY_SNAP_MINUTES
    for (const raw of [at(7, 3), at(11, 44), at(13, 41), at(22, 9)]) {
      expect(snapCopyStart(raw, at(9, 15)) % COPY_SNAP_MINUTES).toBe(expected)
    }
  })
})

describe('snapCopyStart — biên ngày', () => {
  it('không trả giờ âm khi thả sát mép trên', () => {
    expect(snapCopyStart(-30, at(9, 15))).toBe(0)
  })

  it('không vượt quá cuối ngày', () => {
    expect(snapCopyStart(at(23, 58), at(9, 15))).toBeLessThanOrEqual(
      TOTAL_MINUTES - COPY_SNAP_MINUTES,
    )
    expect(snapCopyStart(2000, at(9, 15))).toBe(TOTAL_MINUTES - COPY_SNAP_MINUTES)
  })
})
