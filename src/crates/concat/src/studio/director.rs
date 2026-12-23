// SPDX-License-Identifier: AGPL-3.0-or-later
//! Project-local AI Director. The planner never receives a writable project;
//! every timeline edit passes through Concat's own validated command history.
use super::*;
use crate::MediaMsg;
use crate::panes::Msg;
use concat_doc::model::Ease;
use serde_json::{Value, json};
use std::{
    collections::VecDeque,
    io::Write,
    path::{Path, PathBuf},
    process::{Command as Process, Stdio},
    sync::mpsc,
};

#[derive(serde::Deserialize, Debug)]
#[serde(deny_unknown_fields)]
struct Step {
    kind: String,
    why: String,
    #[serde(default)]
    media: String,
    #[serde(default)]
    text: String,
    #[serde(default)]
    start: f64,
    #[serde(default)]
    length: f64,
    #[serde(default)]
    value: f64,
    #[serde(default)]
    pan_x: f64,
    #[serde(default)]
    pan_y: f64,
}

#[derive(Default)]
pub(super) struct Director {
    inbox: Option<mpsc::Receiver<Result<Value, String>>>,
    queue: VecDeque<Step>,
    target: Option<(String, Item)>,
    sequence: String,
    history: Vec<(Document<Doc>, usize)>,
    paused: bool,
    script: String,
    pub(super) status: String,
    pub(super) models: Vec<String>,
    total: usize,
}

fn worker(input: Value) -> Result<Value, String> {
    let mut child = Process::new("python3")
        .args([
            "-I",
            "-c",
            include_str!("../../../../../director/planner.py"),
        ])
        .current_dir(std::env::temp_dir())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("Python 3: {e}"))?;
    child
        .stdin
        .take()
        .unwrap()
        .write_all(input.to_string().as_bytes())
        .map_err(|e| e.to_string())?;
    let out = child.wait_with_output().map_err(|e| e.to_string())?;
    let result: Value =
        serde_json::from_slice(&out.stdout).map_err(|_| "Invalid planner response".to_string())?;
    if let Some(error) = result["error"].as_str() {
        return Err(error.to_owned());
    }
    Ok(result)
}

fn ease_io() -> Ease {
    Ease::Bezier {
        x1: 0.42,
        y1: 0.,
        x2: 0.58,
        y2: 1.,
    }
}

fn motion(item: ItemId, from: Tick, to: Tick, zoom: f64, pan_x: f64, pan_y: f64) -> Vec<Command> {
    let mut commands = Vec::new();
    if zoom > 0. {
        for (at, value) in [(from, 1.0), (to, 1.0 + zoom)] {
            commands.push(Command::SetClipKey {
                item,
                property: KeyProperty::Scale,
                at,
                value,
                ease: ease_io(),
            });
        }
    }
    if pan_x.abs() > 0.0005 {
        for (at, value) in [(from, -pan_x * 0.5), (to, pan_x * 0.5)] {
            commands.push(Command::SetClipKey {
                item,
                property: KeyProperty::OffsetX,
                at,
                value,
                ease: ease_io(),
            });
        }
    }
    if pan_y.abs() > 0.0005 {
        for (at, value) in [(from, -pan_y * 0.5), (to, pan_y * 0.5)] {
            commands.push(Command::SetClipKey {
                item,
                property: KeyProperty::OffsetY,
                at,
                value,
                ease: ease_io(),
            });
        }
    }
    commands
}

fn collect_production_folder(root: &Path, media: &mut Vec<PathBuf>, script: &mut String) {
    let Ok(entries) = std::fs::read_dir(root) else {
        return;
    };
    let mut paths: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
    paths.sort();
    for path in paths {
        if path.is_dir() {
            let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
            if !name.starts_with('.') && name != "kinojs-youtube" {
                collect_production_folder(&path, media, script);
            }
            continue;
        }
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        match ext.as_str() {
            "mp4" | "mov" | "mkv" | "webm" | "avi" | "m4v" | "wav" | "mp3" | "m4a" | "flac"
            | "ogg" | "aac" | "png" | "jpg" | "jpeg" | "webp" | "bmp" => media.push(path),
            "txt" | "md" if script.len() < 16384 => {
                if let Ok(text) = std::fs::read_to_string(&path) {
                    if !text.trim().is_empty() {
                        if !script.is_empty() {
                            script.push_str("\n\n");
                        }
                        let take: String = text.chars().take(16384 - script.len()).collect();
                        script.push_str(&take);
                    }
                }
            }
            _ => {}
        }
    }
}

impl Director {
    pub(super) fn running(&self) -> bool {
        self.inbox.is_some() || !self.queue.is_empty()
    }
    pub(super) fn paused(&self) -> bool {
        self.paused
    }
    pub(super) fn label(&self) -> String {
        if let Some(step) = self.queue.front() {
            format!(
                "{}/{}  ·  {:.1}s  ·  {}  ·  {}",
                self.total - self.queue.len() + 1,
                self.total,
                step.start,
                step.why,
                self.status
            )
        } else {
            self.status.clone()
        }
    }
    fn receive(&mut self, response: Value) -> Result<Vec<PathBuf>, String> {
        let mut to_import = Vec::new();
        if let Some(paths) = response["import_paths"].as_array() {
            for p in paths {
                if let Some(s) = p.as_str() {
                    to_import.push(PathBuf::from(s));
                }
            }
        }
        if let Some(text) = response["script"].as_str() {
            self.script = text.to_owned();
        }
        if response["models"].is_array() {
            self.models =
                serde_json::from_value(response["models"].clone()).map_err(|e| e.to_string())?;
            self.status = format!(
                "{} models reported · choose one or use the provider default",
                self.models.len()
            );
            return Ok(to_import);
        }
        if let Some(message) = response["message"].as_str() {
            self.status = message.to_owned();
            return Ok(to_import);
        }
        let steps: VecDeque<Step> =
            serde_json::from_value(response["edits"].clone()).map_err(|e| e.to_string())?;
        if steps.is_empty() || steps.len() > 6000 {
            return Err("Expected 1–6000 edits".into());
        }
        for step in &steps {
            if !matches!(
                step.kind.as_str(),
                "title" | "text" | "media" | "volume" | "zoom"
            ) || !(0.0..=86400.).contains(&step.start)
                || step.text.len() > 8192
                || step.why.len() > 1024
            {
                return Err("Unsupported edit".into());
            }
            if matches!(step.kind.as_str(), "media" | "title")
                && !(0.05..=86400.).contains(&step.length)
            {
                return Err("Invalid duration".into());
            }
            if matches!(step.kind.as_str(), "title" | "text") && step.text.trim().is_empty() {
                return Err("Title needs text".into());
            }
            if !(0.0..=if step.kind == "volume" { 2.0 } else { 0.35 }).contains(&step.value)
                || !(-0.25..=0.25).contains(&step.pan_x)
                || !(-0.25..=0.25).contains(&step.pan_y)
            {
                return Err("Invalid edit amount".into());
            }
        }
        self.total = steps.len();
        self.queue = steps;
        self.status = "Ready".into();
        Ok(to_import)
    }
}

impl Studio {
    pub(crate) fn direct(
        &mut self,
        action: &str,
        provider: &str,
        model: &str,
        style: &str,
        prompt: &str,
        review: bool,
    ) {
        if self.session.is_none() {
            return;
        }
        let mut run = std::mem::take(&mut self.director);
        let result = self.direct_inner(&mut run, action, provider, model, style, prompt, review);
        if let Err(e) = result {
            run.status = e;
            run.paused = true;
        }
        self.director = run;
    }

    pub(crate) fn import_production_folder(&mut self, folder: PathBuf) {
        let mut media = Vec::new();
        let mut script = String::new();
        collect_production_folder(&folder, &mut media, &mut script);
        let has_script = !script.is_empty();
        if has_script {
            self.director.script = script;
        }
        let count = media.len();
        if count > 0 {
            self.handle(Msg::Media(MediaMsg::Import(media)));
        }
        self.director.status = match (count, has_script) {
            (0, false) => "No media or script files found in that folder".into(),
            (0, true) => "Loaded script from folder".into(),
            (n, true) => format!("Imported {n} media files + script from folder"),
            (n, false) => format!("Imported {n} media files from folder"),
        };
    }

    #[allow(clippy::too_many_arguments)]
    fn direct_inner(
        &mut self,
        r: &mut Director,
        action: &str,
        provider: &str,
        model: &str,
        style: &str,
        prompt: &str,
        review: bool,
    ) -> Result<(), String> {
        let sequence = format!("{:?}", doc_view::showing(self.doc()));
        match action {
            "folder" => {
                let start = self
                    .session
                    .as_ref()
                    .map(|s| s.path().to_owned())
                    .unwrap_or_default();
                crate::host::after_dialog(
                    move || crate::platform::pick_folder("Import Production Folder", &start),
                    |studio, _, _, folder| studio.import_production_folder(folder),
                );
                return Ok(());
            }
            "stop" => {
                r.queue.clear();
                r.inbox = None;
                r.status = "Stopped · applied edits kept".into();
                return Ok(());
            }
            "pause" => {
                r.paused = !r.paused;
                r.status = if r.paused { "Paused" } else { "Running" }.into();
                return Ok(());
            }
            "models" | "plan" | "script" | "voiceover" | "youtube" => {
                if r.running() {
                    return Err("Stop the current run first".into());
                }
                self.flush_commit();
                if action == "models" {
                    r.models.clear();
                }
                if action == "plan" {
                    r.history.clear();
                    r.paused = false;
                    r.sequence = sequence;
                    r.target = self
                        .sole_selection()
                        .and_then(|id| self.clip(&id).map(|a| (id, a.clone())));
                }
                let media: Vec<_> = doc_view::bin(self.doc())
                    .map(|(id, a)| {
                        json!({
                            "id": id.to_string(),
                            "name": a.name,
                            "path": a.path,
                            "kind": format!("{:?}", a.kind),
                            "length": a.length.map(doc_view::len_secs).unwrap_or(5.)
                        })
                    })
                    .collect();
                let clips: Vec<_> = self
                    .clips()
                    .into_iter()
                    .map(|(id, c)| {
                        let title = match &c.content {
                            Content::Title(t) => t.content.as_str(),
                            _ => "",
                        };
                        json!({
                            "id": id,
                            "name": c.name,
                            "title": title,
                            "start": doc_view::start_s(c),
                            "length": doc_view::len_s(c)
                        })
                    })
                    .collect();
                let project_dir = self
                    .session
                    .as_ref()
                    .map(|s| s.path().to_owned())
                    .unwrap_or_default();
                let input = json!({
                    "mode": action,
                    "provider": provider,
                    "model": model,
                    "prompt": prompt,
                    "style": style,
                    "at": self.playhead,
                    "end": self.duration(),
                    "selected": self.sole_selection(),
                    "project_name": self.project_name,
                    "project_dir": project_dir,
                    "script": r.script,
                    "media": media,
                    "clips": clips
                });
                let (tx, rx) = mpsc::channel();
                r.inbox = Some(rx);
                r.status = match action {
                    "models" => "Discovering models…",
                    "script" => "Generating documentary script…",
                    "voiceover" => "Synthesizing ElevenLabs voiceover…",
                    "youtube" => "Building YouTube Ready package…",
                    _ => "Planning editable shots…",
                }
                .into();
                std::thread::spawn(move || {
                    let _ = tx.send(worker(input));
                });
                return Ok(());
            }
            "tick" if r.inbox.is_some() => {
                let response = r.inbox.as_ref().unwrap().try_recv();
                if matches!(response, Err(mpsc::TryRecvError::Empty)) {
                    return Ok(());
                }
                r.inbox = None;
                let import_paths = r.receive(response.map_err(|_| "Planner stopped")??)?;
                if !import_paths.is_empty() {
                    self.handle(Msg::Media(MediaMsg::Import(import_paths)));
                }
                return Ok(());
            }
            "tick" if review || r.paused => return Ok(()),
            _ => {}
        }
        if r.inbox.is_some() {
            return Ok(());
        }
        if r.sequence != sequence {
            return Err("Return to the original timeline or stop".into());
        }
        if self.held || self.echo.is_some() || self.commit_pending || self.words.is_some() {
            return Ok(());
        }
        if action == "undo" || action == "rollback" {
            r.paused = true;
            while let Some((after, count)) = r.history.last() {
                if doc_view::lanes(self.doc())
                    .iter()
                    .any(|&id| self.lane_locked(id))
                {
                    return Err("Unlock lanes before Director undo".into());
                }
                if !self.document.same_content(after) {
                    return Err("Manual edit preserved · use timeline Undo to review".into());
                }
                for _ in 0..*count {
                    self.undo()
                }
                r.history.pop();
                if action == "undo" {
                    break;
                }
            }
            r.status = "Director undo complete".into();
            return Ok(());
        }
        let Some(step) = r.queue.front() else {
            return Ok(());
        };
        if action == "skip" {
            r.queue.pop_front();
            r.status = "Skipped".into();
            return Ok(());
        }
        if !matches!(action, "tick" | "approve") {
            return Ok(());
        }
        let start = doc_view::tick(step.start);
        let len = doc_view::len(step.length);
        let before = self.document.clone();
        let mut count = 1;
        let mut at = step.start;
        if matches!(step.kind.as_str(), "title" | "media") {
            if doc_view::lanes(self.doc())
                .iter()
                .any(|&id| self.lane_locked(id))
            {
                return Err("Placement paused · unlock lanes or skip".into());
            }
            if step.kind == "title" {
                let mut title = new_title_style(&self.prefs);
                title.content = step.text.clone();
                self.apply_making(Command::AddTextClip {
                    start,
                    len: Some(len),
                    lane: None,
                    above: true,
                    offset_y: None,
                    title: Some(title),
                })
                .ok_or("Title placement failed")?;
            } else {
                let media = doc_view::parse::<MediaId>(&step.media).ok_or("Invalid media ID")?;
                let file = doc_view::media(self.doc(), media).ok_or("Media missing")?;
                let still = matches!(file.kind, model::MediaKind::Image);
                let source = if still {
                    concat_doc::commands::STILL_LEN
                } else {
                    file.length.unwrap_or(concat_doc::commands::STILL_LEN)
                };
                if !still && step.length > doc_view::len_secs(source) + 0.01 {
                    return Err("Shot exceeds source length".into());
                }
                let id = self
                    .apply_making(Command::AddClipAtFirstFree { media, start })
                    .ok_or("No space for shot")?;
                let item = doc_view::parse::<ItemId>(&id).unwrap();
                let mut commands = vec![];
                if len != source {
                    commands.push(Command::TrimClip {
                        item,
                        edge: TrimEdge::Tail,
                        delta: len.dur() - source.dur(),
                        ripple: false,
                    });
                }
                if still
                    && (step.value > 0. || step.pan_x.abs() > 0.0005 || step.pan_y.abs() > 0.0005)
                {
                    commands.extend(motion(
                        item,
                        Tick::ZERO,
                        Tick::ZERO + len,
                        step.value,
                        step.pan_x,
                        step.pan_y,
                    ));
                }
                if !commands.is_empty() {
                    let added = self.document.clone();
                    self.apply(Command::Batch { commands });
                    if self.document.same_content(&added) {
                        self.undo();
                        return Err("Could not size this shot".into());
                    }
                    count += 1;
                }
            }
        } else {
            let (id, original) = r.target.as_ref().ok_or("Select one clip before planning")?;
            let c = self.clip(id).ok_or("Clip missing")?;
            if c != original
                || self.lane_locked(c.lane)
                || self.sole_selection().as_ref() != Some(id)
            {
                return Err("Skipped change to a locked, deselected or modified clip".into());
            }
            at = doc_view::start_s(c);
            let item = doc_view::parse::<ItemId>(id).unwrap();
            let cmd = match step.kind.as_str() {
                "zoom" => Command::Batch {
                    commands: motion(
                        item,
                        c.offset,
                        c.offset + c.len,
                        step.value,
                        step.pan_x,
                        step.pan_y,
                    ),
                },
                "text" => {
                    let Content::Title(existing) = &c.content else {
                        return Err("Select a title".into());
                    };
                    let mut title = existing.clone();
                    title.content = step.text.clone();
                    title.runs.clear();
                    Command::UpdateClip {
                        item,
                        patch: ItemPatch {
                            title: Some(title),
                            ..Default::default()
                        },
                    }
                }
                _ => Command::UpdateClip {
                    item,
                    patch: ItemPatch {
                        volume: Some(step.value),
                        ..Default::default()
                    },
                },
            };
            self.apply(cmd);
        }
        if !self.document.same_content(&before) {
            r.history.push((self.document.clone(), count));
        }
        self.seek(at as f32);
        let done = r.queue.pop_front().unwrap();
        r.status = format!("Applied · {}", done.why);
        Ok(())
    }
}
