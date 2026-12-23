#[cfg(windows)]
mod backdrop;
mod docs;
mod system;

use tauri::{Emitter, Manager};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Must stay first: a second start only wakes the running app.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            let _ = app.emit_to("controller", "open-settings", ());
        }))
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        // A plugin, not `setup`: state must exist before the first window asks.
        .plugin(
            tauri::plugin::Builder::<_>::new("arc-state")
                .setup(|app, _| {
                    app.manage(docs::Docs::load(app.path().app_data_dir()?)?);
                    app.manage(system::Monitor::default());
                    Ok(())
                })
                .on_window_ready(|_window| {
                    #[cfg(windows)]
                    backdrop::keep_active(&_window);
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            docs::doc_read,
            docs::doc_patch,
            system::system_stats
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
