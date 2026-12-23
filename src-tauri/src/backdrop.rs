//! Windows draws its acrylic backdrop only behind the active window and paints
//! inactive ones plain grey. Widgets are almost never active, so tell the
//! window manager that they always are.

use tauri::{Runtime, Window};
use windows_sys::Win32::{
    Foundation::{HWND, LPARAM, LRESULT, WPARAM},
    UI::{
        Shell::{DefSubclassProc, SetWindowSubclass},
        WindowsAndMessaging::{DefWindowProcW, WM_NCACTIVATE},
    },
};

pub fn keep_active<R: Runtime>(window: &Window<R>) {
    let target = window.clone();
    // Subclassing only works on the thread that owns the window.
    let _ = window.run_on_main_thread(move || {
        if let Ok(hwnd) = target.hwnd() {
            // SAFETY: the handle is live and this is its thread. Windows drops
            // the subclass together with the window.
            unsafe {
                SetWindowSubclass(hwnd.0 as HWND, Some(subclass), 1, 0);
                DefWindowProcW(hwnd.0 as HWND, WM_NCACTIVATE, 1, -1);
            }
        }
    });
}

unsafe extern "system" fn subclass(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _id: usize,
    _data: usize,
) -> LRESULT {
    let result = DefSubclassProc(hwnd, message, wparam, lparam);
    if message == WM_NCACTIVATE && wparam == 0 {
        DefWindowProcW(hwnd, WM_NCACTIVATE, 1, -1);
    }
    result
}
