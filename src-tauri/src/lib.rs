mod commands;
mod db;

use db::Database;
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::GlobalShortcutExt;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir().expect("failed to get app data dir");
            let database = Database::new(app_data_dir).expect("failed to initialize database");
            app.manage(database);

            // Register global shortcut: Alt+Space
            app.global_shortcut().on_shortcut("Alt+Space", |app, _, _| {
                let _ = app.emit("open-quick-input", ());
            })?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_todos,
            commands::get_done_todos,
            commands::add_todo,
            commands::add_todos_batch,
            commands::complete_todo,
            commands::delete_todo,
            commands::edit_todo,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
