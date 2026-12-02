mod canary;
mod filter;
#[cfg(target_os = "linux")]
mod linux_inotify;
mod protocol;
mod watcher;

use std::env;
use std::process::ExitCode;

fn main() -> ExitCode {
    let subcommand = env::args().nth(1);
    match subcommand.as_deref() {
        None | Some("watch") => match watcher::run_watch_loop() {
            Ok(()) => ExitCode::SUCCESS,
            Err(err) => {
                eprintln!("[vshu-sidecar] fatal: {err}");
                ExitCode::FAILURE
            }
        },
        Some("--version") | Some("-V") => {
            println!("vshu-sidecar {}", env!("CARGO_PKG_VERSION"));
            ExitCode::SUCCESS
        }
        Some(other) => {
            eprintln!("[vshu-sidecar] unknown subcommand: {other}");
            ExitCode::FAILURE
        }
    }
}
