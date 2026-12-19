use serde::Serialize;

#[derive(Serialize, Debug, PartialEq, Eq)]
pub struct RuntimeInfo {
    pub app_name: String,
    pub os: String,
    pub arch: String,
}

pub fn build_runtime_info() -> RuntimeInfo {
    RuntimeInfo {
        app_name: "Gomoku".to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
    }
}

#[tauri::command]
fn get_runtime_info() -> RuntimeInfo {
    build_runtime_info()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_runtime_info])
        .run(tauri::generate_context!())
        .expect("error while running Gomoku Tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn runtime_info_fields_are_populated() {
        let info = build_runtime_info();
        assert_eq!(info.app_name, "Gomoku");
        assert!(!info.os.is_empty());
        assert!(!info.arch.is_empty());
    }

    #[test]
    fn runtime_info_serializes_to_expected_json_keys() {
        let info = build_runtime_info();
        let value = serde_json::to_value(&info).expect("serialize RuntimeInfo");
        assert_eq!(value["app_name"], "Gomoku");
        assert!(value["os"].is_string());
        assert!(value["arch"].is_string());
    }
}
