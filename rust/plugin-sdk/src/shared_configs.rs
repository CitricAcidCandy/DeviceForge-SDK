//! 按需读取宿主提供的本插件快照，不访问市场或缓存目录。
use serde::{Deserialize, de::DeserializeOwned};
use serde_json::Value;
use std::{
    collections::BTreeMap,
    env, fmt, fs, io,
    path::{Path, PathBuf},
};

pub const SHARED_CONFIGS_ENV: &str = "DEVICEFORGE_SHARED_CONFIGS";

#[derive(Debug, Clone, Deserialize)]
pub struct SharedConfigBundle {
    pub plugin: String,
    pub updated_at: u64,
    pub configs: BTreeMap<String, SharedConfigEntry>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct SharedConfigEntry {
    pub effective: Value,
    #[serde(default, deserialize_with = "nullable_string")]
    pub version: String,
    #[serde(default, deserialize_with = "nullable_string")]
    pub source: String,
    #[serde(default, deserialize_with = "nullable_string")]
    pub sha256: String,
    #[serde(default)]
    pub checked_at: u64,
    pub error: Option<String>,
}

fn nullable_string<'de, D: serde::Deserializer<'de>>(d: D) -> Result<String, D::Error> {
    Ok(Option::<String>::deserialize(d)?.unwrap_or_default())
}

#[derive(Debug)]
pub enum SharedConfigError {
    /// 需要强制提供快照的调用方可用此错误转换 None。
    NotConfigured,
    Read(io::Error),
    InvalidJson(serde_json::Error),
    InvalidValue {
        id: String,
        source: serde_json::Error,
    },
}

impl fmt::Display for SharedConfigError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotConfigured => write!(f, "未设置 {SHARED_CONFIGS_ENV}"),
            Self::Read(e) => write!(f, "无法读取共享配置快照：{e}"),
            Self::InvalidJson(e) => write!(f, "共享配置快照 JSON 或结构无效：{e}"),
            Self::InvalidValue { id, .. } => write!(f, "共享配置 {id} 的有效值与目标类型不符"),
        }
    }
}

impl std::error::Error for SharedConfigError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::NotConfigured => None,
            Self::Read(e) => Some(e),
            Self::InvalidJson(e) | Self::InvalidValue { source: e, .. } => Some(e),
        }
    }
}

pub fn shared_configs_path() -> Option<PathBuf> {
    env::var_os(SHARED_CONFIGS_ENV)
        .filter(|p| !p.is_empty())
        .map(PathBuf::from)
}

/// 未注入路径时返回 None；已注入但不可用时保留具体错误。
pub fn load_shared_configs() -> Result<Option<SharedConfigBundle>, SharedConfigError> {
    shared_configs_path()
        .as_deref()
        .map(load_shared_configs_from)
        .transpose()
}

pub fn load_shared_configs_from(path: &Path) -> Result<SharedConfigBundle, SharedConfigError> {
    let bytes = fs::read(path).map_err(SharedConfigError::Read)?;
    serde_json::from_slice(&bytes).map_err(SharedConfigError::InvalidJson)
}

pub fn load_shared_config(id: &str) -> Result<Option<SharedConfigEntry>, SharedConfigError> {
    Ok(load_shared_configs()?.and_then(|mut bundle| bundle.configs.remove(id)))
}

pub fn load_shared_config_value<T: DeserializeOwned>(
    id: &str,
) -> Result<Option<T>, SharedConfigError> {
    load_shared_config(id)?
        .map(|entry| {
            serde_json::from_value(entry.effective).map_err(|source| {
                SharedConfigError::InvalidValue {
                    id: id.into(),
                    source,
                }
            })
        })
        .transpose()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::{self, Command};

    #[derive(Deserialize)]
    struct Profile {
        serial: String,
    }

    #[test]
    fn snapshot_reading() {
        // 仅在子进程注入环境变量，避免影响并行测试。
        const CHILD: &str = "SDK_SHARED_CONFIG_TEST_CASE";
        match env::var(CHILD).as_deref() {
            Ok("absent") => {
                assert!(shared_configs_path().is_none());
                assert!(load_shared_configs().unwrap().is_none());
                assert!(load_shared_config_value::<Profile>("a").unwrap().is_none());
                return;
            }
            Ok("present") => {
                let bundle = load_shared_configs().unwrap().unwrap();
                assert_eq!(bundle.configs.len(), 2);
                assert_eq!(bundle.configs["b"].error.as_deref(), Some("离线"));
                assert_eq!(load_shared_config("a").unwrap().unwrap().version, "1.0.0");
                assert_eq!(
                    load_shared_config_value::<Profile>("a")
                        .unwrap()
                        .unwrap()
                        .serial,
                    "demo"
                );
                assert!(load_shared_config("missing").unwrap().is_none());
                assert!(matches!(
                    load_shared_config_value::<Profile>("b"),
                    Err(SharedConfigError::InvalidValue { .. })
                ));
                return;
            }
            _ => {}
        }
        let path = env::temp_dir().join(format!("sdk-config-{}.json", process::id()));
        assert!(matches!(
            load_shared_configs_from(&path),
            Err(SharedConfigError::Read(_))
        ));
        fs::File::create_new(&path).unwrap();
        assert!(matches!(
            load_shared_configs_from(&path),
            Err(SharedConfigError::InvalidJson(_))
        ));
        fs::write(
            &path,
            r#"{"plugin":"demo","updated_at":1,"configs":{
            "a":{"effective":{"serial":"demo"},"version":"1.0.0"},
            "b":{"version":null,"sha256":null,"source":null,"effective":{},"error":"离线"}}}"#,
        )
        .unwrap();
        for case in ["absent", "present"] {
            let mut child = Command::new(env::current_exe().unwrap());
            child
                .args(["--exact", "shared_configs::tests::snapshot_reading"])
                .env(CHILD, case)
                .env_remove(SHARED_CONFIGS_ENV);
            if case == "present" {
                child.env(SHARED_CONFIGS_ENV, &path);
            }
            assert!(child.status().unwrap().success());
        }
        fs::remove_file(path).unwrap();
    }
}
