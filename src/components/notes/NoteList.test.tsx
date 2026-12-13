/**
 * Kiểm chứng danh sách ghi chú của một ngày:
 *  - gõ nội dung rồi Enter -> tạo ghi chú mới;
 *  - bấm ô vuông -> gọi cập nhật is_done;
 *  - bấm chữ -> sửa tại chỗ, Enter lưu nội dung mới;
 *  - nút xoá -> gọi API xoá.
 *
 * Và nút ghi chú ở tiêu đề cột: bấm vào không được lọt xuống lưới (nếu lọt
 * sẽ mở panel ngày / bắt đầu kéo chọn thay vì mở popup ghi chú).
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import '@/lib/i18n'
import { notesApi } from '@/lib/api'
import { DayNoteButton } from './DayNoteButton'
import { NoteList } from './NoteList'
import type { DayNote } from '@/types'

const DAY = '2026-11-23'

function makeNote(overrides: Partial<DayNote> = {}): DayNote {
  return {
    id: 'note_1',
    note_date: DAY,
    content: 'Mua sữa',
    is_done: false,
    position: 0,
    ...overrides,
  }
}

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('NoteList', () => {
  it('gõ nội dung rồi Enter -> tạo ghi chú cho đúng ngày', async () => {
    vi.spyOn(notesApi, 'list').mockResolvedValue([])
    const createSpy = vi.spyOn(notesApi, 'create').mockResolvedValue(makeNote())

    renderWithQuery(<NoteList date={DAY} />)

    // Chờ lượt tải ban đầu xong để không có cảnh báo act().
    await screen.findByText(/Chưa có ghi chú nào|No notes yet/)

    const input = screen.getByPlaceholderText(/Thêm việc cần làm|Add a to-do/)
    fireEvent.change(input, { target: { value: '  Mua sữa  ' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1))
    expect(createSpy).toHaveBeenCalledWith({ note_date: DAY, content: 'Mua sữa' })
    // Ô nhập được dọn sạch sau khi thêm.
    await waitFor(() => expect(input).toHaveValue(''))
  })

  it('bấm ô vuông -> đánh dấu xong', async () => {
    vi.spyOn(notesApi, 'list').mockResolvedValue([makeNote()])
    const updateSpy = vi.spyOn(notesApi, 'update').mockResolvedValue(makeNote({ is_done: true }))

    renderWithQuery(<NoteList date={DAY} />)

    const checkbox = await screen.findByRole('checkbox')
    expect(checkbox).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(checkbox)

    await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(1))
    expect(updateSpy).toHaveBeenCalledWith('note_1', { is_done: true })
  })

  it('bấm chữ -> sửa tại chỗ, Enter lưu nội dung mới', async () => {
    vi.spyOn(notesApi, 'list').mockResolvedValue([makeNote()])
    const updateSpy = vi
      .spyOn(notesApi, 'update')
      .mockResolvedValue(makeNote({ content: 'Mua sữa và bánh mì' }))

    renderWithQuery(<NoteList date={DAY} />)

    // Bấm vào chính dòng chữ (nút sửa) — tên truy cập của nút là nội dung ghi chú.
    fireEvent.click(await screen.findByRole('button', { name: 'Mua sữa' }))

    const editor = screen.getByRole('textbox', { name: /Sửa ghi chú|Edit note/ })
    fireEvent.change(editor, { target: { value: 'Mua sữa và bánh mì' } })
    fireEvent.keyDown(editor, { key: 'Enter' })

    await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(1))
    expect(updateSpy).toHaveBeenCalledWith('note_1', { content: 'Mua sữa và bánh mì' })
  })

  it('nút xoá -> gọi API xoá đúng ghi chú', async () => {
    vi.spyOn(notesApi, 'list').mockResolvedValue([makeNote()])
    const removeSpy = vi.spyOn(notesApi, 'remove').mockResolvedValue(undefined)

    renderWithQuery(<NoteList date={DAY} />)

    fireEvent.click(await screen.findByRole('button', { name: /Xoá ghi chú|Delete note/ }))

    await waitFor(() => expect(removeSpy).toHaveBeenCalledWith('note_1'))
  })
  it('có sẵn ghi chú từ lưới -> không gọi tải riêng ngày nữa', async () => {
    const listSpy = vi.spyOn(notesApi, 'list').mockResolvedValue([])

    renderWithQuery(<NoteList date={DAY} notes={[makeNote()]} />)

    expect(screen.getByText('Mua sữa')).toBeInTheDocument()
    expect(listSpy).not.toHaveBeenCalled()
  })

  it('tạo thất bại -> báo lỗi và trả lại chữ vừa gõ', async () => {
    vi.spyOn(notesApi, 'list').mockResolvedValue([])
    vi.spyOn(notesApi, 'create').mockRejectedValue(new Error('network down'))

    renderWithQuery(<NoteList date={DAY} />)
    await screen.findByText(/Chưa có ghi chú nào|No notes yet/)

    const input = screen.getByPlaceholderText(/Thêm việc cần làm|Add a to-do/)
    fireEvent.change(input, { target: { value: 'Mua sữa' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument())
    expect(input).toHaveValue('Mua sữa')
  })
})

describe('DayNoteButton', () => {
  it('bấm nút không lọt sự kiện xuống lưới bên dưới', () => {
    const onOpen = vi.fn()
    const onGridPointerDown = vi.fn()
    const onGridClick = vi.fn()

    render(
      <div onPointerDown={onGridPointerDown} onClick={onGridClick}>
        <DayNoteButton count={2} onClick={onOpen} />
      </div>,
    )

    const button = screen.getByRole('button', { name: /Ghi chú của ngày|Notes for this day/ })
    fireEvent.pointerDown(button)
    fireEvent.click(button)

    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(onGridPointerDown).not.toHaveBeenCalled()
    expect(onGridClick).not.toHaveBeenCalled()
  })

  it('hiện số ghi chú khi có', () => {
    render(<DayNoteButton count={3} onClick={() => {}} />)
    expect(screen.getByText('3')).toBeInTheDocument()
  })
})
