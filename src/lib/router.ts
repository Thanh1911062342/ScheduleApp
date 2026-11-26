/**
 * Điều hướng nội bộ không tải lại trang.
 *
 * App chỉ có 2 route (`/` và `/settings`) nên không cần router đầy đủ:
 * đổi pathname rồi phát một sự kiện để `usePathname` cập nhật. Tải lại trang
 * sẽ làm mất state trong zustand (ví dụ tháng đang chọn), nên phải đi đường này.
 */

export const NAVIGATE_EVENT = 'app:navigate'

export function navigate(path: string): void {
  if (window.location.pathname === path) return
  window.history.pushState({}, '', path)
  window.dispatchEvent(new Event(NAVIGATE_EVENT))
}
