/**
 * Bám nấc cho cử chỉ Ctrl + chuột phải kéo sao chép sự kiện.
 *
 * Tách riêng để test được độc lập: đây chính là chỗ từng gây lỗi "kéo khối
 * 9:15 chỉ ra được 9:00 hoặc 9:30", vì trước đó dùng nấc 30 phút nên mọi
 * phút lẻ của khối gốc đều bị nuốt mất.
 */

/** Độ dài một ngày, tính bằng phút. */
export const TOTAL_MINUTES = 24 * 60

/** Nấc bám khi kéo sao chép: 5 phút (mịn hơn nấc tạo mới 30'). */
export const COPY_SNAP_MINUTES = 5

/**
 * Làm tròn giờ bắt đầu khi thả, NEO theo phút gốc của khối.
 *
 * Nấc neo theo `sourceStartMinutes % COPY_SNAP_MINUTES`, nên:
 *  - gốc 9:15 -> nấc rơi vào :00, :05, :10, :15, :20 … -> thả lại đúng 9:15;
 *  - gốc 9:17 -> nấc rơi vào :02, :07, :12, :17, :22 … -> thả lại đúng 9:17.
 *
 * Nhờ vậy không còn cảnh kéo khối 9:15 mà chỉ ra được 9:00 hoặc 9:30.
 *
 * @param rawStart           Giờ bắt đầu thô suy ra từ vị trí con trỏ (phút).
 * @param sourceStartMinutes Phút bắt đầu của khối gốc — mốc neo cho nấc.
 */
export function snapCopyStart(rawStart: number, sourceStartMinutes: number): number {
  const anchor = sourceStartMinutes % COPY_SNAP_MINUTES
  const snapped =
    anchor + Math.round((rawStart - anchor) / COPY_SNAP_MINUTES) * COPY_SNAP_MINUTES
  return Math.min(TOTAL_MINUTES - COPY_SNAP_MINUTES, Math.max(0, snapped))
}
