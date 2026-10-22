//! Native side of the Cartoon Story Maker port: the file-system and image services the original
//! got from the Multidmedia Zinc projector (`mdm.FileSystem`, `mdm.Image`, `mdm.Application.path`).

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use tauri::ipc::{Request, Response};
use tauri::Manager;

/// The editor's working folder, the equivalent of the original install folder:
/// `player.html`, `data\player.swf`, `data\media\...`, `CSM_help\...`, `accent_panel.txt`.
struct AppFolder(PathBuf);

#[derive(serde::Serialize)]
struct AppInfo {
    app_path: String,
    personal: String,
}

fn with_trailing_sep(p: &Path) -> String {
    let mut s = p.to_string_lossy().to_string();
    if !s.ends_with('\\') && !s.ends_with('/') {
        s.push(std::path::MAIN_SEPARATOR);
    }
    s
}

#[tauri::command]
fn app_info(app: tauri::AppHandle, folder: tauri::State<AppFolder>) -> AppInfo {
    let personal = app
        .path()
        .document_dir()
        .map(|p| with_trailing_sep(&p))
        .unwrap_or_default();
    AppInfo { app_path: with_trailing_sep(&folder.0), personal }
}

#[tauri::command]
fn fs_copy_file(src: String, dst: String) -> bool {
    fs::copy(&src, &dst).is_ok()
}

#[tauri::command]
fn fs_delete_file(path: String) -> bool {
    fs::remove_file(&path).is_ok()
}

#[tauri::command]
fn fs_delete_folder(path: String) -> bool {
    fs::remove_dir_all(&path).is_ok()
}

#[tauri::command]
fn fs_make_folder(path: String) -> bool {
    fs::create_dir_all(&path).is_ok()
}

#[tauri::command]
fn fs_folder_exists(path: String) -> bool {
    Path::new(&path).is_dir()
}

#[tauri::command]
fn fs_file_exists(path: String) -> bool {
    Path::new(&path).is_file()
}

/// `*` / `?` wildcard match, case-insensitive like Windows.
fn wildcard(mask: &str, name: &str) -> bool {
    let m: Vec<char> = mask.to_lowercase().chars().collect();
    let n: Vec<char> = name.to_lowercase().chars().collect();
    fn go(m: &[char], n: &[char]) -> bool {
        match (m.first(), n.first()) {
            (None, None) => true,
            (Some('*'), _) => go(&m[1..], n) || (!n.is_empty() && go(m, &n[1..])),
            (Some('?'), Some(_)) => go(&m[1..], &n[1..]),
            (Some(a), Some(b)) if a == b => go(&m[1..], &n[1..]),
            _ => false,
        }
    }
    // Windows treats "*.*" as "everything", including names without a dot
    mask == "*.*" || go(&m, &n)
}

/// File names (not folders) in `dir` matching `mask`, in the order Explorer/NTFS lists them.
#[tauri::command]
fn fs_get_file_list(dir: String, mask: String) -> Vec<String> {
    let mut out: Vec<String> = match fs::read_dir(&dir) {
        Ok(rd) => rd
            .filter_map(|e| e.ok())
            .filter(|e| e.file_type().map(|t| t.is_file()).unwrap_or(false))
            .map(|e| e.file_name().to_string_lossy().to_string())
            .filter(|n| wildcard(&mask, n))
            .collect(),
        Err(_) => Vec::new(),
    };
    out.sort_by_key(|a| a.to_lowercase());
    out
}

/// Zinc's saveFileUnicode: UTF-16LE with a byte-order mark.
#[tauri::command]
fn fs_save_file_unicode(path: String, text: String) -> bool {
    let mut bytes = vec![0xFF, 0xFE];
    for u in text.encode_utf16() {
        bytes.extend_from_slice(&u.to_le_bytes());
    }
    fs::write(&path, bytes).is_ok()
}

#[tauri::command]
fn fs_save_file_utf8(path: String, text: String) -> bool {
    fs::write(&path, text.as_bytes()).is_ok()
}

/// Reads a text file written as UTF-16 (with BOM), UTF-8 (with or without BOM) or ANSI.
#[tauri::command]
fn fs_load_text(path: String) -> Result<String, String> {
    let b = fs::read(&path).map_err(|e| e.to_string())?;
    Ok(decode_text(&b))
}

fn decode_text(b: &[u8]) -> String {
    if b.len() >= 2 && b[0] == 0xFF && b[1] == 0xFE {
        let u: Vec<u16> = b[2..].chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
        return String::from_utf16_lossy(&u);
    }
    if b.len() >= 2 && b[0] == 0xFE && b[1] == 0xFF {
        let u: Vec<u16> = b[2..].chunks_exact(2).map(|c| u16::from_be_bytes([c[0], c[1]])).collect();
        return String::from_utf16_lossy(&u);
    }
    let body = if b.starts_with(&[0xEF, 0xBB, 0xBF]) { &b[3..] } else { b };
    match std::str::from_utf8(body) {
        Ok(s) => s.to_string(),
        // not UTF-8: treat as Windows-1252/Latin-1, which is what the original projector read
        Err(_) => body.iter().map(|&c| c as char).collect(),
    }
}

fn percent_decode(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

/// Writes raw bytes (recordings); the target path travels URL-encoded in the `path` header.
#[tauri::command]
fn fs_write_bytes(request: Request) -> Result<(), String> {
    let path = request
        .headers()
        .get("path")
        .and_then(|v| v.to_str().ok())
        .map(percent_decode)
        .ok_or("missing path header")?;
    let tauri::ipc::InvokeBody::Raw(data) = request.body() else {
        return Err("expected a binary body".into());
    };
    let mut f = fs::File::create(&path).map_err(|e| e.to_string())?;
    f.write_all(data).map_err(|e| e.to_string())
}

#[tauri::command]
fn fs_read_bytes(path: String) -> Result<Response, String> {
    fs::read(&path).map(Response::new).map_err(|e| e.to_string())
}

fn copy_dir(src: &Path, dst: &Path) -> std::io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let to = dst.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_dir(&entry.path(), &to)?;
        } else {
            fs::copy(entry.path(), to)?;
        }
    }
    Ok(())
}

#[tauri::command]
fn fs_copy_folder(src: String, dst: String) -> bool {
    copy_dir(Path::new(&src), Path::new(&dst)).is_ok()
}

#[tauri::command]
fn image_jpg_size(path: String) -> Result<[u32; 2], String> {
    image::image_dimensions(&path).map(|(w, h)| [w, h]).map_err(|e| e.to_string())
}

/// Zinc's setJpgSize: resample a JPEG to w×h and write it out as a bitmap.
#[tauri::command]
fn image_set_jpg_size(src: String, w: u32, h: u32, dst: String) -> bool {
    let Ok(img) = image::open(&src) else { return false };
    let out = img.resize_exact(w.max(1), h.max(1), image::imageops::FilterType::Triangle);
    out.to_rgb8().save_with_format(&dst, image::ImageFormat::Bmp).is_ok()
}

/// Zinc's bmpToJpg: converts `x.bmp` into `x.jpg` next to it.
#[tauri::command]
fn image_bmp_to_jpg(path: String) -> bool {
    let Ok(img) = image::open(&path) else { return false };
    let jpg = Path::new(&path).with_extension("jpg");
    let Ok(file) = fs::File::create(&jpg) else { return false };
    let mut enc = image::codecs::jpeg::JpegEncoder::new_with_quality(std::io::BufWriter::new(file), 85);
    enc.encode_image(&img.to_rgb8()).is_ok()
}

/// Copies the bundled program files into the working folder. Files the user may customise
/// (accent_panel.txt) are only copied when missing.
fn sync_resources(src: &Path, dst: &Path) -> std::io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let to = dst.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            sync_resources(&entry.path(), &to)?;
            continue;
        }
        let up_to_date = if entry.file_name() == "accent_panel.txt" {
            to.exists()
        } else {
            match (fs::metadata(entry.path()), fs::metadata(&to)) {
                (Ok(a), Ok(b)) => a.len() == b.len() && a.modified().ok() <= b.modified().ok(),
                _ => false,
            }
        };
        if !up_to_date {
            fs::copy(entry.path(), &to)?;
        }
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let folder = app.path().app_local_data_dir()?;
            fs::create_dir_all(folder.join("data").join("media").join("foreground"))?;
            fs::create_dir_all(folder.join("data").join("media").join("background"))?;
            let res = app.path().resource_dir()?.join("app");
            if let Err(e) = sync_resources(&res, &folder) {
                eprintln!("could not install program files from {}: {e}", res.display());
            }
            app.manage(AppFolder(folder));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_info,
            fs_copy_file,
            fs_delete_file,
            fs_delete_folder,
            fs_make_folder,
            fs_folder_exists,
            fs_file_exists,
            fs_get_file_list,
            fs_save_file_unicode,
            fs_save_file_utf8,
            fs_load_text,
            fs_write_bytes,
            fs_read_bytes,
            fs_copy_folder,
            image_jpg_size,
            image_set_jpg_size,
            image_bmp_to_jpg,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wildcard_matches_like_windows() {
        assert!(wildcard("*.*", "export.xml"));
        assert!(wildcard("*.*", "README"));
        assert!(wildcard("*.mp3", "frame0_sound11.MP3"));
        assert!(!wildcard("*.mp3", "frame0_sound11.wav"));
        assert!(wildcard("*.xml", "export.xml"));
    }

    #[test]
    fn decodes_bom_text() {
        assert_eq!(decode_text(&[0xFF, 0xFE, b'h', 0, b'i', 0]), "hi");
        assert_eq!(decode_text(&[0xEF, 0xBB, 0xBF, b'o', b'k']), "ok");
        assert_eq!(decode_text(b"plain"), "plain");
    }

    #[test]
    fn percent_decoding() {
        assert_eq!(percent_decode("C%3A%5Ca%20b.wav"), "C:\\a b.wav");
    }
}
