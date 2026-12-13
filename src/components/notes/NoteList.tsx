/**
 * Danh sách ghi chú của MỘT ngày — dùng chung cho popup và panel chi tiết ngày.
 *
 * Ghi chú là việc không cần lên lịch (gạch đầu dòng): không giờ, không lặp.
 * Mọi thao tác ăn ngay (thêm / đánh dấu xong / sửa chữ / xoá), không có nút Lưu.
 */

import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/Button'
import { Checkbox, Input } from '@/components/ui/Field'
import { cn } from '@/lib/cn'
import { translateApiError } from '@/lib/errors'
import { useCreateNote, useDayNotes, useDeleteNote, useUpdateNote } from '@/lib/hooks'
import type { DayNote } from '@/types'

interface NoteListProps {
  date: string
  /**
   * Ghi chú đã có sẵn từ truy vấn theo cửa sổ ngày (lưới đang hiện).
   * Có thì dùng luôn, khỏi gọi thêm một lượt tải cho riêng ngày này.
   */
  notes?: DayNote[]
  /** Panel chi tiết ngày: chữ nhỏ hơn, không có tiêu đề riêng. */
  compact?: boolean
  className?: string
}

export function NoteList({ date, notes: provided, compact = false, className }: NoteListProps) {
  const { t } = useTranslation()
  // Hook luôn được gọi (quy tắc hooks); chỉ bật khi không có dữ liệu sẵn.
  const { notes: fetched, isLoading } = useDayNotes(date, provided === undefined)
  const notes = provided ?? fetched
  const createNote = useCreateNote()
  const updateNote = useUpdateNote()
  const deleteNote = useDeleteNote()

  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  const done = notes.filter((n) => n.is_done).length

  /** Mọi thao tác ăn ngay — lỗi mạng thì báo tại chỗ, không nuốt im lặng. */
  async function run(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(translateApiError(err, t))
    }
  }

  async function handleAdd() {
    const content = draft.trim()
    if (!content) return
    setDraft('')
    setError(null)
    try {
      await createNote.mutateAsync({ note_date: date, content })
    } catch (err) {
      setError(translateApiError(err, t))
      // Trả lại chữ vừa gõ (nếu ô nhập còn trống) để khỏi gõ lại từ đầu.
      setDraft((current) => current || content)
    }
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {!compact ? (
        <div className="flex items-center justify-between">
          <span className="text-mini font-medium text-[var(--color-ink-soft)]">
            {t('notes.title')}
          </span>
          {notes.length > 0 ? (
            <span className="tnum text-micro text-[var(--color-ink-faint)]">
              {t('notes.progress', { done, total: notes.length })}
            </span>
          ) : null}
        </div>
      ) : null}

      {isLoading ? (
        <p className="text-micro text-[var(--color-ink-faint)]">{t('common.loading')}</p>
      ) : notes.length === 0 ? (
        <p className="text-micro text-[var(--color-ink-faint)]">{t('notes.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {notes.map((note) => (
            <NoteRow
              key={note.id}
              note={note}
              onToggle={(isDone) =>
                void run(() =>
                  updateNote.mutateAsync({ id: note.id, payload: { is_done: isDone } }),
                )
              }
              onRename={(content) =>
                void run(() => updateNote.mutateAsync({ id: note.id, payload: { content } }))
              }
              onDelete={() => void run(() => deleteNote.mutateAsync(note.id))}
            />
          ))}
        </ul>
      )}

      {error ? (
        <p role="alert" className="text-micro text-[var(--color-danger)]">
          {error}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void handleAdd()
            }
          }}
          placeholder={t('notes.addPlaceholder')}
          aria-label={t('notes.addPlaceholder')}
          className={cn('flex-1', compact && 'text-mini')}
          disabled={createNote.isPending}
        />
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void handleAdd()}
          disabled={createNote.isPending || !draft.trim()}
        >
          {t('common.add')}
        </Button>
      </div>
    </div>
  )
}

function NoteRow({
  note,
  onToggle,
  onRename,
  onDelete,
}: {
  note: DayNote
  onToggle: (isDone: boolean) => void
  onRename: (content: string) => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(note.content)

  function startEditing() {
    setValue(note.content)
    setEditing(true)
  }

  function commit() {
    setEditing(false)
    const next = value.trim()
    // Bỏ trống thì coi như huỷ sửa, giữ nguyên nội dung cũ.
    if (!next || next === note.content) return
    onRename(next)
  }

  return (
    <li className="group flex items-start gap-2 rounded-[6px] px-1 py-1 transition-colors hover:bg-[var(--color-paper-sunken)]">
      <span className="mt-0.5">
        <Checkbox checked={note.is_done} onChange={onToggle} />
      </span>

      {editing ? (
        <Input
          value={value}
          autoFocus
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              setEditing(false)
            }
          }}
          aria-label={t('notes.edit')}
          className="flex-1 py-0.5 text-mini"
        />
      ) : (
        <button
          type="button"
          onClick={startEditing}
          title={t('notes.editHint')}
          className={cn(
            'min-w-0 flex-1 text-left text-mini leading-relaxed break-words whitespace-pre-wrap',
            note.is_done
              ? 'text-[var(--color-ink-faint)] line-through'
              : 'text-[var(--color-ink)]',
          )}
        >
          {note.content}
        </button>
      )}

      <button
        type="button"
        onClick={onDelete}
        aria-label={t('notes.delete')}
        title={t('notes.delete')}
        className="mt-0.5 shrink-0 rounded p-0.5 text-[var(--color-ink-faint)] opacity-60 transition-opacity group-hover:opacity-100 hover:text-[var(--color-danger)] focus-visible:opacity-100"
      >
        <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M4 4l8 8M12 4l-8 8"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </li>
  )
}
