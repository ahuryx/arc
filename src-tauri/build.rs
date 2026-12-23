fn main() {
    // Listing the commands makes each window need an explicit permission.
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&["doc_read", "doc_patch", "system_stats"]),
    ))
    .expect("tauri build failed");
}
