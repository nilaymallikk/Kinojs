// SPDX-License-Identifier: AGPL-3.0-or-later
//! Project-local planning. The planner never receives a writable project.
use super::*;
use serde_json::{json,Value};
use std::{collections::VecDeque,process::{Command as Process,Stdio},sync::mpsc,io::Write};
use concat_doc::model::Ease;

#[derive(serde::Deserialize,Debug)]
#[serde(deny_unknown_fields)]
struct Step {
 kind:String, why:String,
 #[serde(default)] media:String,
 #[serde(default)] text:String,
 #[serde(default)] start:f64,
 #[serde(default)] length:f64,
 #[serde(default)] value:f64,
}
#[derive(Default)]
pub(super) struct Director {
 inbox:Option<mpsc::Receiver<Result<Value,String>>>,
 queue:VecDeque<Step>,
 target:Option<(String,Item)>,
 sequence:String,
 history:Vec<(Document<Doc>,usize)>,
 paused:bool,
 pub(super) status:String,
 pub(super) models:Vec<String>,
 pub(super) generation:i32,
 total:usize,
}
fn worker(input:Value)->Result<Value,String>{
 let mut child=Process::new("python3").args(["-I","-c",include_str!("../../../../../director/planner.py")])
 .current_dir(std::env::temp_dir()).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
 .spawn().map_err(|e|format!("Python 3: {e}"))?;
 child.stdin.take().unwrap().write_all(input.to_string().as_bytes()).map_err(|e|e.to_string())?;
 let out=child.wait_with_output().map_err(|e|e.to_string())?;
 let result:Value=serde_json::from_slice(&out.stdout).map_err(|_|"Invalid planner response".to_string())?;
 if let Some(error)=result["error"].as_str(){return Err(error.to_owned())}
 Ok(result)
}
fn motion(item:ItemId,from:Tick,to:Tick,value:f64)->Vec<Command>{
 [(from,1.0),(to,1.0+value)].into_iter().map(|(at,value)|Command::SetClipKey{
 item,property:KeyProperty::Scale,at,value,ease:Ease::Bezier{x1:0.42,y1:0.,x2:0.58,y2:1.}
 }).collect()
}
impl Director{
 pub(super) fn running(&self)->bool{self.inbox.is_some()||!self.queue.is_empty()}
 pub(super) fn paused(&self)->bool{self.paused}
 pub(super) fn label(&self)->String{
 if let Some(step)=self.queue.front(){
 format!("{}/{}  ·  {:.1}s  ·  {}  ·  {}",self.total-self.queue.len()+1,self.total,step.start,step.why,self.status)
 }else{self.status.clone()}
 }
 fn receive(&mut self,response:Value)->Result<(),String>{
 if response["models"].is_array(){
 self.models=serde_json::from_value(response["models"].clone()).map_err(|e|e.to_string())?;
 self.generation+=1;
 self.status=format!("{} models reported · choose one or use the provider default",self.models.len());
 return Ok(())
 }
 let steps:VecDeque<Step>=serde_json::from_value(response["edits"].clone()).map_err(|e|e.to_string())?;
 if steps.is_empty()||steps.len()>6000{return Err("Expected 1–6000 edits".into())}
 for step in &steps{
 if !matches!(step.kind.as_str(),"title"|"text"|"media"|"volume"|"zoom")||!(0.0..=86400.).contains(&step.start)||step.text.len()>8192||step.why.len()>1024{return Err("Unsupported edit".into())}
 if matches!(step.kind.as_str(),"media"|"title")&&!(0.05..=86400.).contains(&step.length){return Err("Invalid duration".into())}
 if matches!(step.kind.as_str(),"title"|"text")&&step.text.trim().is_empty(){return Err("Title needs text".into())}
 if !(0.0..=if step.kind=="volume"{2.0}else{0.35}).contains(&step.value){return Err("Invalid edit amount".into())}
 }
 self.total=steps.len();self.queue=steps;self.status="Ready".into();Ok(())
 }
}
impl Studio{
 pub(crate) fn direct(&mut self,action:&str,provider:&str,model:&str,style:&str,prompt:&str,review:bool){
 if self.session.is_none(){return}
 let mut run=std::mem::take(&mut self.director);
 let result=self.direct_inner(&mut run,action,provider,model,style,prompt,review);
 if let Err(e)=result{run.status=e;run.paused=true;}
 self.director=run;
 }
 #[allow(clippy::too_many_arguments)]
 fn direct_inner(&mut self,r:&mut Director,action:&str,provider:&str,model:&str,style:&str,prompt:&str,review:bool)->Result<(),String>{
 let sequence=format!("{:?}",doc_view::showing(self.doc()));
 match action{
 "stop"=>{r.queue.clear();r.inbox=None;r.status="Stopped · applied edits kept".into();return Ok(())}
 "pause"=>{r.paused=!r.paused;r.status=if r.paused{"Paused"}else{"Running"}.into();return Ok(())}
 "models"|"plan"=>{
 if r.running(){return Err("Stop the current run first".into())}
 self.flush_commit();
 if action=="plan"{r.history.clear();r.paused=false;r.sequence=sequence;r.target=self.sole_selection().and_then(|id|self.clip(&id).map(|a|(id,a.clone())));}
 let media:Vec<_>=doc_view::bin(self.doc()).map(|(id,a)|json!({"id":id.to_string(),"name":a.name,"kind":format!("{:?}",a.kind),"length":a.length.map(doc_view::len_secs).unwrap_or(5.)})).collect();
 let clips:Vec<_>=self.clips().into_iter().map(|(id,c)|json!({"id":id,"name":c.name,"start":doc_view::start_s(c),"length":doc_view::len_s(c)})).collect();
 let input=json!({"mode":action,"provider":provider,"model":model,"prompt":prompt,"style":style,"at":self.playhead,"end":self.duration(),"selected":self.sole_selection(),"media":media,"clips":clips});
 let (tx,rx)=mpsc::channel();r.inbox=Some(rx);r.status=if action=="models"{"Discovering models…"}else{"Planning editable shots… "}.into();
 std::thread::spawn(move||{let _=tx.send(worker(input));});return Ok(())
 }
 "tick" if r.inbox.is_some()=>{
 let response=r.inbox.as_ref().unwrap().try_recv();
 if matches!(response,Err(mpsc::TryRecvError::Empty)){return Ok(())}
 r.inbox=None;return r.receive(response.map_err(|_|"Planner stopped")??)
 }
 "tick" if review||r.paused=>return Ok(()),
 _=>{}
 }
 if r.sequence!=sequence{return Err("Return to the original timeline or stop".into())}
 if self.held||self.echo.is_some()||self.commit_pending{return Ok(())}
 if action=="undo"||action=="rollback"{
 r.paused=true;
 while let Some((after,count))=r.history.last(){
 if !self.document.same_content(after){return Err("Manual edit preserved · use timeline Undo to review".into())}
 for _ in 0..*count{self.undo()}
 r.history.pop();if action=="undo"{break}
 }
 r.status="Director undo complete".into();return Ok(())
 }
 let Some(step)=r.queue.front() else{return Ok(())};
 if action=="skip"{r.queue.pop_front();r.status="Skipped".into();return Ok(())}
 if !matches!(action,"tick"|"approve"){return Ok(())}
 let start=doc_view::tick(step.start);
 let len=doc_view::len(step.length);
 let before=self.document.clone();
 let mut count=1;
 let mut at=step.start;
 if matches!(step.kind.as_str(),"title"|"media"){
 // Concat's automatic lane allocator knows occupancy, not UI locks.
 if doc_view::lanes(self.doc()).iter().any(|&id|self.lane_locked(id)){return Err("Placement paused · unlock lanes or skip".into())}
 if step.kind=="title"{
 let mut title=new_title_style(&self.prefs);title.content=step.text.clone();
 self.apply_making(Command::AddTextClip{start,len:Some(len),lane:None,above:true,offset_y:None,title:Some(title)}).ok_or("Title placement failed")?;
 }else{
 let media=doc_view::parse::<MediaId>(&step.media).ok_or("Invalid media ID")?;
 let file=doc_view::media(self.doc(),media).ok_or("Media missing")?;
 let still=matches!(file.kind,model::MediaKind::Image);
 let source=if still{concat_doc::commands::STILL_LEN}else{file.length.unwrap_or(concat_doc::commands::STILL_LEN)};
 if !still&&step.length>doc_view::len_secs(source)+0.01{return Err("Shot exceeds source length".into())}
 let id=self.apply_making(Command::AddClipAtFirstFree{media,start}).ok_or("No space for shot")?;
 let item=doc_view::parse::<ItemId>(&id).unwrap();
 let mut commands=vec![];
 if len!=source{commands.push(Command::TrimClip{item,edge:TrimEdge::Tail,delta:len.dur()-source.dur(),ripple:false});}
 if still&&step.value>0.{commands.extend(motion(item,Tick::ZERO,Tick::ZERO+len,step.value));}
 if !commands.is_empty(){
 let added=self.document.clone();self.apply(Command::Batch{commands});
 if self.document.same_content(&added){self.undo();return Err("Could not size this shot".into())}
 count+=1;
 }
 }
 }else{
 let (id,original)=r.target.as_ref().ok_or("Select one clip before planning")?;
 let c=self.clip(id).ok_or("Clip missing")?;
 if c!=original||self.lane_locked(c.lane)||self.sole_selection().as_ref()!=Some(id){return Err("Skipped change to a locked, deselected or modified clip".into())}
 at=doc_view::start_s(c);
 let item=doc_view::parse::<ItemId>(id).unwrap();
 let cmd=match step.kind.as_str(){
 "zoom"=>Command::Batch{commands:motion(item,c.offset,c.offset+c.len,step.value)},
 "text"=>{let Content::Title(existing)=&c.content else{return Err("Select a title".into())};let mut title=existing.clone();title.content=step.text.clone();title.runs.clear();Command::UpdateClip{item,patch:ItemPatch{title:Some(title),..Default::default()}}},
 _=>Command::UpdateClip{item,patch:ItemPatch{volume:Some(step.value),..Default::default()}}
 };self.apply(cmd);
 }
 if !self.document.same_content(&before){r.history.push((self.document.clone(),count));}
 self.seek(at as f32);
 let done=r.queue.pop_front().unwrap();r.status=format!("Applied · {}",done.why);
 Ok(())
 }
}
