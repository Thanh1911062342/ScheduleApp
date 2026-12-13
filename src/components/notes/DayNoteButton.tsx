/**
 * Nút ghi chú nhỏ đặt ở tiêu đề mỗi cột ngày.
 *
 * Hiện số ghi chú của ngày (nếu có). Bấm để mở popup ghi chú — nơi thêm/sửa
 * danh sách việc không cần lên lịch của ngày đó.
 */

import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/cn'

interface DayNoteButtonProps {
  count: number
  onClick: () => void
  className?: string
}

export function DayNoteButton({ count, onClick, className }: DayNoteButtonProps) {
  const { t } = useTranslation()

  return (
    <button
      type="button"
      // Không để cú bấm lọt xuống lưới (sẽ mở panel ngày / bắt đầu kéo chọn).
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      aria-label={t('notes.button')}
      title={t('notes.hintClick')}
      className={cn(
        'flex shrink-0 items-center gap-0.5 rounded-[4px] p-0.5 transition-colors sm:px-1',
        'hover:bg-[var(--color-paper-sunken)]',
        count > 0
          ? 'text-[var(--color-ink-soft)]'
          : 'text-[var(--color-ink-faint)] opacity-60 hover:opacity-100',
        className,
      )}
    >
      <NoteIcon />
      {/* Ô ngày trên mobile hẹp (~45px): chỉ hiện số từ màn hình lớn, tránh tràn ô. */}
      {count > 0 ? (
        <span className="tnum hidden text-[10px] leading-none sm:inline">{count}</span>
      ) : null}
    </button>
  )
}

/** Biểu tượng "ghi chú": tờ giấy có dòng chữ. */
export function NoteIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3 2.5h10v8.5l-3 3H3V2.5Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M10 14v-3h3" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path
        d="M5.5 5.5h5M5.5 8h3.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  )
}
