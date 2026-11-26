/**
 * Modal "Xoá lịch theo tháng" — mở từ màn Cài đặt.
 *
 * Liệt kê các tháng CÓ lịch (tháng trống không hiện), mỗi dòng hiện tổng số
 * mục của tháng đó (đếm theo từng ngày, khớp với số ô có lịch trên lưới).
 * Bấm vào tên tháng để nhảy thẳng tới tháng đó trên lịch; nút Xoá bên phải
 * xoá sạch mục của tháng; nút "Xoá tất cả" ở dưới xoá toàn bộ.
 *
 * Xoá là xoá mềm (thùng rác) — sự kiện lặp chỉ huỷ các lần rơi vào tháng
 * được chọn, các tháng khác của chuỗi vẫn nguyên.
 */

import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/lib/cn'
import { translateApiError } from '@/lib/errors'
import { useDeleteAllEvents, useDeleteMonth, useMonthUsage } from '@/lib/hooks'
import { navigate } from '@/lib/router'
import { useCalendarUi } from '@/stores/calendarUiStore'
import type { MonthUsage } from '@/types'

interface MonthDeleteDialogProps {
  open: boolean
  onClose: () => void
}

export function MonthDeleteDialog({ open, onClose }: MonthDeleteDialogProps) {
  const { t } = useTranslation()
  const pushToast = useCalendarUi((s) => s.pushToast)
  const setCursor = useCalendarUi((s) => s.setCursor)
  const setView = useCalendarUi((s) => s.setView)

  const usageQuery = useMonthUsage(open)
  const deleteMonth = useDeleteMonth()
  const deleteAll = useDeleteAllEvents()

  const months = usageQuery.data ?? []
  const deletingAll = deleteAll.isPending
  const anyPending = deleteMonth.isPending || deletingAll

  function goToMonth(month: MonthUsage) {
    // Đặt sẵn tháng đích rồi rời trang Cài đặt về lịch (không reload,
    // giữ nguyên state như tháng đã chọn).
    setCursor(new Date(month.year, month.month - 1, 1))
    setView('month')
    onClose()
    navigate('/')
  }

  function handleDeleteMonth(month: MonthUsage) {
    if (deletingAll) return
    void deleteMonth
      .mutateAsync({ year: month.year, month: month.month })
      .then((deleted) => {
        pushToast({
          messageKey: 'settings.monthDeleted',
          params: { month: t('settings.monthLabel', { month: month.month, year: month.year }), count: deleted },
        })
      })
      .catch((err) => {
        pushToast({ messageKey: translateApiError(err, t), tone: 'danger' })
      })
  }

  function handleDeleteAll() {
    if (anyPending || months.length === 0) return
    void deleteAll
      .mutateAsync()
      .then((deleted) => {
        pushToast({ messageKey: 'settings.allDeleted', params: { count: deleted } })
        onClose()
      })
      .catch((err) => {
        pushToast({ messageKey: translateApiError(err, t), tone: 'danger' })
      })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('settings.monthDeleteTitle')}
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="text-micro text-[var(--color-ink-faint)]">
            {months.length > 0
              ? t('settings.monthDeleteHint')
              : t('settings.monthDeleteEmpty')}
          </span>
          <Button
            variant="danger"
            onClick={handleDeleteAll}
            disabled={anyPending || months.length === 0}
          >
            {deletingAll ? t('common.saving') : t('settings.deleteAll')}
          </Button>
        </div>
      }
    >
      {usageQuery.isLoading ? (
        <p className="text-mini text-[var(--color-ink-faint)]">{t('common.loading')}</p>
      ) : usageQuery.isError ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-mini text-[var(--color-danger)]">
            {translateApiError(usageQuery.error, t)}
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void usageQuery.refetch()}
          >
            {t('common.retry')}
          </Button>
        </div>
      ) : months.length === 0 ? (
        <p className="text-mini text-[var(--color-ink-faint)]">
          {t('settings.monthDeleteEmpty')}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-[var(--color-rule)]">
          {months.map((month) => (
            <li key={`${month.year}-${month.month}`} className="flex items-center gap-2 py-2">
              <button
                type="button"
                onClick={() => goToMonth(month)}
                className={cn(
                  'min-w-0 flex-1 truncate text-left text-mini font-medium',
                  'text-[var(--color-ink)] transition-colors hover:text-[var(--color-accent)]',
                )}
                title={t('settings.monthGoTo')}
              >
                {t('settings.monthLabel', { month: month.month, year: month.year })}
              </button>
              <span className="tnum shrink-0 text-micro text-[var(--color-ink-faint)]">
                {t('settings.monthItemCount', { count: month.count })}
              </span>
              <Button
                size="sm"
                variant="danger"
                disabled={anyPending}
                onClick={() => handleDeleteMonth(month)}
              >
                {t('common.delete')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
