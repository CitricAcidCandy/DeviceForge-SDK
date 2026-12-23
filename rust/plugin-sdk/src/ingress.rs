//! 接入子进程的双向 JSONL v1。每行一个帧，方向以发送方命名。

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

pub const INGRESS_PROTOCOL_VERSION: u32 = 1;

/// 保留头字段的顺序和重复项。
pub type Headers = Vec<(String, String)>;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Profile {
    Index,
    Compat,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum RpcOp {
    Catalog,
    Describe,
    Invoke,
}

/// 成功和失败各占一个字段。显式的 result: null 也是成功。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(untagged, deny_unknown_fields)]
pub enum Reply {
    Result { result: Value },
    Error { error: Value },
}

/// 宿主写入子进程 stdin 的帧。用 (id, seq) 匹配 RPC 回复。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum HostFrame {
    Request {
        id: u64,
        method: String,
        uri: String,
        headers: Headers,
        body: String,
        log_id: String,
        revision: u64,
    },
    Cancel {
        id: u64,
    },
    Revision {
        revision: u64,
    },
    Reply {
        id: u64,
        seq: u64,
        #[serde(flatten)]
        reply: Reply,
    },
}

/// 子进程写入 stdout 的帧。响应按 head、零个或多个 chunk、end 发送。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum PluginFrame {
    Ready {
        version: u32,
        profile: Profile,
    },
    Rpc {
        id: u64,
        seq: u64,
        op: RpcOp,
        args: Value,
    },
    Head {
        id: u64,
        status: u16,
        headers: Headers,
    },
    Chunk {
        id: u64,
        data: Vec<u8>,
    },
    End {
        id: u64,
    },
}

/// summary 模式只传名称、说明与空模式占位，完整模式由 describe 读取。
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct CatalogArgs {
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub summary: bool,
}

/// catalog 的成功值。工具按 revision 缓存，describe 返回其中一个完整工具。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Catalog {
    pub revision: u64,
    pub tools: Vec<Tool>,
}

/// 保留 MCP 的 annotations、outputSchema、_meta 等可选字段。
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tool {
    pub name: String,
    pub description: String,
    pub input_schema: Value,
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DescribeArgs {
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub revision: Option<u64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ResultDetail {
    Summary,
    Standard,
    Full,
}

/// 可选的通用结果视图控制参数。业务插件无需感知，由宿主在执行后通用投影。
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct ResultControl {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fields: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<ResultDetail>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub offset: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max_chars: Option<usize>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvokeArgs {
    pub name: String,
    pub arguments: Value,
    pub revision: u64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub result: Option<ResultControl>,
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::de::DeserializeOwned;
    use serde_json::json;

    fn round_trip<T: DeserializeOwned + Serialize>(wire: Value) -> T {
        let frame: T = serde_json::from_value(wire.clone()).unwrap();
        let line = serde_json::to_string(&frame).unwrap();
        assert!(!line.contains('\n'));
        assert_eq!(serde_json::from_str::<Value>(&line).unwrap(), wire);
        frame
    }

    #[test]
    fn host_frames_preserve_headers_text_and_u64() {
        round_trip::<HostFrame>(json!({
            "type":"request", "id":u64::MAX, "method":"POST", "uri":"/mcp?q=1",
            "headers":[["x-a","1"],["x-a","2"]], "body":"你好\n{}", "log_id":"abc",
            "revision":u64::MAX
        }));
        round_trip::<HostFrame>(json!({"type":"cancel","id":u64::MAX}));
        round_trip::<HostFrame>(json!({"type":"revision","revision":u64::MAX}));
    }

    #[test]
    fn reply_has_exactly_one_payload_including_null() {
        let success = round_trip::<HostFrame>(json!({
            "type":"reply", "id":7, "seq":u64::MAX, "result":null
        }));
        assert!(matches!(
            success,
            HostFrame::Reply {
                reply: Reply::Result {
                    result: Value::Null
                },
                ..
            }
        ));
        let error = json!({"code":-1,"message":"工具不存在"});
        round_trip::<HostFrame>(json!({"type":"reply","id":7,"seq":1,"error":error}));
        for bad in [
            json!({"type":"reply","id":7,"seq":1}),
            json!({"type":"reply","id":7,"seq":1,"result":null,"error":error}),
        ] {
            assert!(serde_json::from_value::<HostFrame>(bad).is_err());
        }
    }

    #[test]
    fn rpc_keeps_mcp_fields_and_call_revision() {
        let tool = json!({
            "name":"echo", "description":"回显", "inputSchema":{"type":"object"},
            "annotations":{"readOnlyHint":true}, "_meta":{"example/key":1}
        });
        let catalog = round_trip::<Catalog>(json!({"revision":3,"tools":[tool]}));
        assert_eq!(catalog.tools[0], round_trip::<Tool>(tool));
        let describe = json!({"name":"echo"});
        let invoke = json!({"name":"echo","arguments":{"text":"hi"},"revision":u64::MAX});
        let invoke_with_result = json!({
            "name":"echo",
            "arguments":{"text":"hi"},
            "revision":u64::MAX,
            "result":{"fields":["id","name"],"detail":"summary","limit":10,"offset":0,"max_chars":4096}
        });
        round_trip::<DescribeArgs>(describe.clone());
        round_trip::<DescribeArgs>(json!({"name":"echo","revision":1}));
        round_trip::<CatalogArgs>(json!({"summary":true}));
        round_trip::<CatalogArgs>(json!({}));
        round_trip::<InvokeArgs>(invoke.clone());
        round_trip::<InvokeArgs>(invoke_with_result.clone());
        assert!(
            serde_json::from_value::<InvokeArgs>(json!({
                "name":"echo","arguments":{},"revision":1,"result":{"unknown":true}
            }))
            .is_err()
        );
        for (op, args) in [
            ("catalog", json!({})),
            ("describe", describe),
            ("invoke", invoke),
        ] {
            round_trip::<PluginFrame>(json!({
                "type":"rpc","id":7,"seq":u64::MAX,"op":op,"args":args
            }));
        }
    }

    #[test]
    fn ready_and_stream_use_wire_names_and_byte_arrays() {
        assert_eq!(INGRESS_PROTOCOL_VERSION, 1);
        for profile in ["index", "compat"] {
            round_trip::<PluginFrame>(json!({"type":"ready","version":1,"profile":profile}));
        }
        round_trip::<PluginFrame>(json!({"type":"head","id":7,"status":200,"headers":[]}));
        round_trip::<PluginFrame>(json!({"type":"chunk","id":7,"data":[0,128,255]}));
        round_trip::<PluginFrame>(json!({"type":"end","id":7}));
        let invalid = json!({"type":"chunk","id":7,"data":[256]});
        assert!(serde_json::from_value::<PluginFrame>(invalid).is_err());
    }
}
