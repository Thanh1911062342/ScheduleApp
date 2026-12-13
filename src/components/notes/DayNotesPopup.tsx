/**
 * Popup ghi chú của một ngày — mở từ icon ghi chú ở tiêu đề cột ngày.
 *
 * Nội dung là danh sách việc không cần lên lịch (gạch đầu dòng). Không đụng
 * tới sự kiện nào trên lịch.
 */

import { useTranslation } from 'react-i18next'

import { NoteList } from '@/components/notes/NoteList'
import { Modal } from '@/components/ui/Modal'
import { formatFullDate } from '@/lib/date'
import type { DayNote } from '@/types'

interface DayNotesPopupProps {
  date: string
  /** Ghi chú lấy từ truy vấn cửa sổ ngày đang hiện (khỏi tải lại riêng ngày). */
  notes?: DayNote[]
  onClose: () => void
}

export function DayNotesPopup({ date, notes, onClose }: DayNotesPopupProps) {
  const { t } = useTranslation()

  return (
    <Modal open onClose={onClose} title={t('notes.panelTitle')}>
      <div className="flex flex-col gap-3">
        <p className="text-mini text-[var(--color-ink-soft)]">{formatFullDate(date)}</p>
        <p className="text-micro text-[var(--color-ink-faint)]">{t('notes.hint')}</p>
        <NoteList date={date} notes={notes} />
      </div>
    </Modal>
  )
}
