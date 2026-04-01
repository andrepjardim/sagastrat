mod sce_scraper;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .manage(sce_scraper::SceClient::new())
        .invoke_handler(tauri::generate_handler![
            sce_scraper::sce_init,
            sce_scraper::sce_post,
            sce_scraper::sce_reset,
            sce_scraper::nominatim_geocode,
            sce_scraper::sce_open_browser,
            sce_scraper::sce_close_browser,
            sce_scraper::sce_inject,
            sce_scraper::sce_receive_data,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
