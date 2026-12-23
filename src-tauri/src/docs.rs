//! JSON documents on disk, owned by this process. Windows send merge patches,
//! so two windows never overwrite each other's changes.

use std::{
    collections::HashMap,
    fs::{self, File},
    io::{self, Write},
    path::{Path, PathBuf},
    sync::Mutex,
};

use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, State};

const NAMES: [&str; 3] = ["settings", "notes", "tasks"];

struct Doc {
    rev: u64,
    value: Value,
}

pub struct Docs {
    dir: PathBuf,
    docs: Mutex<HashMap<&'static str, Doc>>,
}

impl Docs {
    pub fn load(dir: PathBuf) -> io::Result<Self> {
        fs::create_dir_all(&dir)?;
        let docs = NAMES
            .iter()
            .map(|name| {
                let value = read_or_restore(&dir, name)?;
                Ok((*name, Doc { rev: 0, value }))
            })
            .collect::<io::Result<_>>()?;
        Ok(Self {
            dir,
            docs: Mutex::new(docs),
        })
    }

    fn read(&self, name: &str) -> Result<Value, String> {
        let docs = self.docs.lock().map_err(|e| e.to_string())?;
        let doc = docs.get(name).ok_or("unknown document")?;
        Ok(json!({ "rev": doc.rev, "value": doc.value }))
    }

    /// Merge, notify, then write. The merged value stays in memory when the
    /// write fails, so the next patch retries it.
    fn patch(
        &self,
        name: &str,
        patch: Value,
        notify: impl FnOnce(&Value),
    ) -> Result<Value, String> {
        let mut docs = self.docs.lock().map_err(|e| e.to_string())?;
        let doc = docs.get_mut(name).ok_or("unknown document")?;
        merge(&mut doc.value, patch);
        doc.rev += 1;
        let snapshot = json!({ "rev": doc.rev, "value": doc.value });
        notify(&snapshot);
        write_atomic(&self.dir.join(format!("{name}.json")), &doc.value)
            .map_err(|e| format!("could not save {name}: {e}"))?;
        Ok(snapshot)
    }
}

/// JSON merge patch (RFC 7396): objects merge, null deletes, the rest replaces.
fn merge(target: &mut Value, patch: Value) {
    let Value::Object(patch) = patch else {
        *target = patch;
        return;
    };
    if !target.is_object() {
        *target = json!({});
    }
    let Some(target) = target.as_object_mut() else {
        return;
    };
    for (key, value) in patch {
        if value.is_null() {
            target.remove(&key);
        } else {
            merge(target.entry(key).or_insert(Value::Null), value);
        }
    }
}

fn parse(path: &Path) -> io::Result<Value> {
    Ok(serde_json::from_slice(&fs::read(path)?)?)
}

/// Read a document. A readable file is copied to `.bak`; a broken one is kept
/// as `.broken` and the backup takes its place.
fn read_or_restore(dir: &Path, name: &str) -> io::Result<Value> {
    let main = dir.join(format!("{name}.json"));
    let backup = dir.join(format!("{name}.json.bak"));

    match parse(&main) {
        Ok(value) => {
            fs::copy(&main, &backup)?;
            return Ok(value);
        }
        Err(e) if e.kind() == io::ErrorKind::NotFound => {}
        // A locked or unreadable file is not a broken one: never replace it.
        Err(e)
            if !matches!(
                e.kind(),
                io::ErrorKind::InvalidData | io::ErrorKind::UnexpectedEof
            ) =>
        {
            return Err(e)
        }
        Err(_) => fs::rename(&main, dir.join(format!("{name}.json.broken")))?,
    }

    Ok(parse(&backup).unwrap_or(Value::Null))
}

/// Write next to the target, flush to disk, then swap: a crash leaves either
/// the old file or the new one, never half of it.
fn write_atomic(path: &Path, value: &Value) -> io::Result<()> {
    let tmp = path.with_extension("json.tmp");
    let mut file = File::create(&tmp)?;
    file.write_all(&serde_json::to_vec_pretty(value)?)?;
    file.sync_all()?;
    drop(file);
    fs::rename(tmp, path)
}

#[tauri::command(async)]
pub fn doc_read(name: String, docs: State<Docs>) -> Result<Value, String> {
    docs.read(&name)
}

#[tauri::command(async)]
pub fn doc_patch(
    app: AppHandle,
    name: String,
    patch: Value,
    docs: State<Docs>,
) -> Result<Value, String> {
    docs.patch(&name, patch, |snapshot| {
        if let Err(e) = app.emit(&format!("doc:{name}"), snapshot) {
            eprintln!("could not notify windows about {name}: {e}");
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(test: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("arc-docs-{}-{test}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        dir
    }

    #[test]
    fn merges_patches() {
        let mut value = json!({ "a": { "x": 1, "y": 2 }, "list": [1, 2] });
        merge(
            &mut value,
            json!({ "a": { "x": null, "z": 3 }, "list": [9], "b": { "c": null, "d": 1 } }),
        );
        assert_eq!(
            value,
            json!({ "a": { "y": 2, "z": 3 }, "list": [9], "b": { "d": 1 } })
        );
    }

    #[test]
    fn keeps_both_changes_and_survives_restart() {
        let dir = temp_dir("restart");
        let docs = Docs::load(dir.clone()).unwrap();
        docs.patch("notes", json!({ "notes": { "a": "one" } }), |_| {})
            .unwrap();
        docs.patch("notes", json!({ "notes": { "b": "two" } }), |_| {})
            .unwrap();
        let docs = Docs::load(dir.clone()).unwrap();
        assert_eq!(
            docs.read("notes").unwrap()["value"],
            json!({ "notes": { "a": "one", "b": "two" } })
        );
        assert!(docs.read("../settings").is_err());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn restores_the_backup_of_a_broken_file() {
        let dir = temp_dir("broken");
        let docs = Docs::load(dir.clone()).unwrap();
        docs.patch("notes", json!({ "keep": "me" }), |_| {})
            .unwrap();
        drop(Docs::load(dir.clone()).unwrap());

        for broken in ["", "{\"keep\": \"m"] {
            fs::write(dir.join("notes.json"), broken).unwrap();
            let docs = Docs::load(dir.clone()).unwrap();
            assert_eq!(
                docs.read("notes").unwrap()["value"],
                json!({ "keep": "me" })
            );
            assert_eq!(
                fs::read_to_string(dir.join("notes.json.broken")).unwrap(),
                broken
            );
        }
        fs::remove_dir_all(dir).unwrap();
    }
}
