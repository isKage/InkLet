//! Zero-dependency workspace file watcher using metadata snapshot polling.
//!
//! Avoids pulling in an external `notify` crate while delivering reliable
//! cross-platform change detection (`added`, `removed`, `modified`).

use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, UNIX_EPOCH};
use tauri::Emitter;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FileStamp {
    pub len: u64,
    pub modified_ms: u128,
}

#[derive(serde::Serialize, Clone, Debug, Default, PartialEq, Eq)]
pub struct WorkspaceChanges {
    pub added: Vec<String>,
    pub removed: Vec<String>,
    pub modified: Vec<String>,
}

impl WorkspaceChanges {
    pub fn is_empty(&self) -> bool {
        self.added.is_empty() && self.removed.is_empty() && self.modified.is_empty()
    }
}

fn should_skip(name: &str) -> bool {
    matches!(
        name,
        "node_modules" | ".git" | ".obsidian" | "target" | ".pnpm-store" | "dist"
    )
}

fn collect_snapshot(root: &Path, dir: &Path, out: &mut HashMap<String, FileStamp>, depth: usize) {
    if depth > 10 || out.len() > 4000 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.filter_map(Result::ok) {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') || should_skip(&name) {
            continue;
        }
        let path = entry.path();
        if path.is_dir() {
            collect_snapshot(root, &path, out, depth + 1);
            continue;
        }
        let Ok(meta) = entry.metadata() else {
            continue;
        };
        let modified_ms = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let rel = path
            .strip_prefix(root)
            .map(|p| p.to_string_lossy().replace('\\', "/"))
            .unwrap_or_default();
        if !rel.is_empty() {
            out.insert(rel, FileStamp { len: meta.len(), modified_ms });
        }
    }
}

pub fn snapshot_workspace(root: &Path) -> HashMap<String, FileStamp> {
    let mut map = HashMap::new();
    collect_snapshot(root, root, &mut map, 0);
    map
}

pub fn diff_snapshots(
    previous: &HashMap<String, FileStamp>,
    current: &HashMap<String, FileStamp>,
) -> WorkspaceChanges {
    let mut changes = WorkspaceChanges::default();
    for (path, stamp) in current {
        match previous.get(path) {
            None => changes.added.push(path.clone()),
            Some(old) if old != stamp => changes.modified.push(path.clone()),
            Some(_) => {}
        }
    }
    for path in previous.keys() {
        if !current.contains_key(path) {
            changes.removed.push(path.clone());
        }
    }
    changes.added.sort();
    changes.removed.sort();
    changes.modified.sort();
    changes
}

#[derive(Default)]
pub struct Watchers {
    flags: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

impl Watchers {
    fn stop_label(&self, label: &str) {
        if let Ok(mut map) = self.flags.lock() {
            if let Some(flag) = map.remove(label) {
                flag.store(false, Ordering::Relaxed);
            }
        }
    }

    fn replace(&self, label: String, flag: Arc<AtomicBool>) {
        if let Ok(mut map) = self.flags.lock() {
            if let Some(old) = map.insert(label, flag) {
                old.store(false, Ordering::Relaxed);
            }
        }
    }
}

#[tauri::command]
pub fn watch_workspace(
    window: tauri::Window,
    root: String,
    watchers: tauri::State<'_, Watchers>,
) -> Result<(), String> {
    let root_path = fs::canonicalize(&root).map_err(|e| format!("watch workspace: {e}"))?;
    let label = window.label().to_string();
    let running = Arc::new(AtomicBool::new(true));
    watchers.replace(label, running.clone());

    thread::spawn(move || {
        let mut previous = snapshot_workspace(&root_path);
        while running.load(Ordering::Relaxed) {
            thread::sleep(Duration::from_millis(1200));
            if !running.load(Ordering::Relaxed) {
                break;
            }
            let current = snapshot_workspace(&root_path);
            let changes = diff_snapshots(&previous, &current);
            if !changes.is_empty() {
                let _ = window.emit("workspace-changed", changes);
                previous = current;
            }
        }
    });

    Ok(())
}

#[tauri::command]
pub fn unwatch_workspace(window: tauri::Window, watchers: tauri::State<'_, Watchers>) {
    watchers.stop_label(window.label());
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn diff_snapshots_detects_added_removed_and_modified() {
        let mut before = HashMap::new();
        before.insert("keep.md".into(), FileStamp { len: 10, modified_ms: 1 });
        before.insert("edit.md".into(), FileStamp { len: 10, modified_ms: 1 });
        before.insert("gone.md".into(), FileStamp { len: 10, modified_ms: 1 });

        let mut after = HashMap::new();
        after.insert("keep.md".into(), FileStamp { len: 10, modified_ms: 1 });
        after.insert("edit.md".into(), FileStamp { len: 20, modified_ms: 2 });
        after.insert("new.md".into(), FileStamp { len: 5, modified_ms: 3 });

        let diff = diff_snapshots(&before, &after);
        assert_eq!(diff.added, vec!["new.md"]);
        assert_eq!(diff.removed, vec!["gone.md"]);
        assert_eq!(diff.modified, vec!["edit.md"]);
    }
}
