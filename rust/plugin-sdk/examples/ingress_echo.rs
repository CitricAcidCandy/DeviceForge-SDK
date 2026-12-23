//! 只演示 compat 子进程的 JSONL 收发，原样回显请求正文。

use std::io::{self, BufRead, Write};

use apk_plugin_sdk::ingress::{HostFrame, INGRESS_PROTOCOL_VERSION, PluginFrame, Profile};

fn send(out: &mut impl Write, frame: PluginFrame) -> io::Result<()> {
    serde_json::to_writer(&mut *out, &frame)?;
    out.write_all(b"\n")?;
    out.flush()
}

fn main() -> io::Result<()> {
    let mut out = io::stdout().lock();
    send(
        &mut out,
        PluginFrame::Ready {
            version: INGRESS_PROTOCOL_VERSION,
            profile: Profile::Compat,
        },
    )?;

    for line in io::stdin().lock().lines() {
        let frame: HostFrame = serde_json::from_str(&line?)?;
        let HostFrame::Request { id, body, .. } = frame else {
            // 同步回显没有待取消的任务、目录缓存或等待中的 RPC。
            continue;
        };
        send(
            &mut out,
            PluginFrame::Head {
                id,
                status: 200,
                headers: vec![("content-type".into(), "text/plain; charset=utf-8".into())],
            },
        )?;
        send(
            &mut out,
            PluginFrame::Chunk {
                id,
                data: body.into_bytes(),
            },
        )?;
        send(&mut out, PluginFrame::End { id })?;
    }
    Ok(())
}
