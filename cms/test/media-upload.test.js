import { test } from "node:test";
import assert from "node:assert/strict";
import { createMediaUpload } from "../media-upload.js";
import { existingAttachment } from "../model.js";

const path="blog/example/11111111-2222-4333-8444-555555555555.png";
const input={slug:"example",file:{type:"image/png",size:47_000},label:"Runtime inventory",transcript:""};
const reply=(status,data)=>({status,ok:status>=200&&status<300,json:async()=>data});
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject}};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture({upload,fetcher,limits}={}) {
  const states=[],uploads=[],attachments=[];
  let uuidCalls=0;
  const session=createMediaUpload({
    uuid:()=>{uuidCalls++;return "11111111-2222-4333-8444-555555555555"},
    upload:async(p,file,options)=>{
      uploads.push({p,file,options});
      if(upload) return upload(p,file,options);
      options.onUploadProgress({percentage:0});
      options.onUploadProgress({percentage:100});
    },
    fetcher:async(url,options)=>{
      attachments.push({url,options,body:JSON.parse(options.body)});
      return fetcher?fetcher(url,options):reply(200,{ok:true});
    },
    limits:{prepare:25,multipartPrepare:25,image:25,video:25,attach:25,...limits},
    onState:state=>states.push(state),
  });
  return {session,states,uploads,attachments,last:()=>states.at(-1),uuidCalls:()=>uuidCalls};
}
test("private direct upload and scoped attach complete exactly once",async()=>{
  const f=fixture();
  await f.session.submit(input);
  assert.equal(f.uploads.length,1);
  const {p,options}=f.uploads[0];
  assert.equal(p,path);
  assert.equal(options.access,"private");
  assert.equal(options.contentType,"image/png");
  assert.equal(options.multipart,false);
  assert.equal(options.handleUploadUrl,"/posts/example/sign-upload");
  assert.ok(options.abortSignal instanceof AbortSignal);
  assert.deepEqual(f.attachments[0].body,{pathname:path,label:input.label,transcript:""});
  assert.equal(f.attachments[0].url,"/posts/example/attach");
  assert.equal(f.attachments[0].options.credentials,"same-origin");
  assert.equal(f.last().complete,true);
  await f.session.submit(input);
  assert.equal(f.uploads.length,1);assert.equal(f.attachments.length,1);
});
test("a sign failure or timeout is accurately reported without leaking raw errors",async()=>{
  const failing=fixture({upload:async()=>{throw Error("https://vercel.com/api/blob/?secret=token")}});
  await failing.session.submit(input);
  assert.match(failing.last().message,/Preparing.*failed/);
  assert.doesNotMatch(failing.last().message,/https|secret|token/);
  const gate=deferred();
  const timed=fixture({upload:()=>gate.promise});
  await timed.session.submit(input);
  assert.match(timed.last().message,/Preparing.*timed out/);
  assert.equal(timed.uploads[0].options.abortSignal.aborted,true);
  assert.equal(timed.last().busy,false);
  timed.uploads[0].options.onUploadProgress({percentage:50});
  gate.resolve();await tick();
  assert.equal(timed.attachments.length,0);
  assert.match(timed.last().message,/timed out/);
});
test("transfer timeout aborts and ignores late progress and success",async()=>{
  const gate=deferred();
  const f=fixture({upload:(_,__,o)=>{o.onUploadProgress({percentage:0});return gate.promise}});
  await f.session.submit(input);
  assert.match(f.last().message,/Transferring.*timed out/);
  assert.equal(f.uploads[0].options.abortSignal.aborted,true);
  f.uploads[0].options.onUploadProgress({percentage:100});
  gate.resolve();await tick();
  assert.equal(f.attachments.length,0);
});
test("transfer rejection gives its own sanitized stage",async()=>{
  const f=fixture({upload:(_,__,o)=>{o.onUploadProgress({percentage:0});throw Error("secret token")}});
  await f.session.submit(input);
  assert.match(f.last().message,/Transferring.*failed/);
  assert.doesNotMatch(f.last().message,/secret/);
  assert.equal(f.attachments.length,0);
});
test("cancel and repeated submission do not start a duplicate or attach late",async()=>{
  const gate=deferred();
  const f=fixture({upload:(_,__,o)=>{o.onUploadProgress({percentage:0});return gate.promise}});
  const running=f.session.submit(input);
  await tick();
  await f.session.submit(input);
  f.session.cancel();await running;
  assert.equal(f.uploads.length,1);
  assert.match(f.last().message,/Transferring.*cancelled/);
  gate.resolve();await tick();
  assert.equal(f.attachments.length,0);
});
test("ambiguous attachment timeout retries the same attachment without another upload",async()=>{
  const gate=deferred();let calls=0;
  const f=fixture({fetcher:()=>++calls===1?gate.promise:reply(200,{ok:true})});
  await f.session.submit(input);
  assert.match(f.last().message,/Checking.*timed out/);
  assert.equal(f.attachments[0].options.signal.aborted,true);
  await f.session.submit(input);
  assert.equal(f.uploads.length,1);
  assert.equal(f.attachments.length,2);
  assert.deepEqual(f.attachments.map(x=>x.body.pathname),[path,path]);
  assert.equal(f.uuidCalls(),1);
  gate.resolve(reply(200,{ok:true}));await tick();
  assert.equal(f.last().complete,true);
});
test("ambiguous transfer retries attachment first then reuses the exact path only for confirmed missing blob",async()=>{
  let sent=0,checked=0;
  const f=fixture({
    upload:(_,__,o)=>{o.onUploadProgress({percentage:0});if(++sent===1)throw Error("connect failed")},
    fetcher:()=>++checked===1?reply(404,{code:"BLOB_MISSING"}):reply(200,{ok:true}),
  });
  await f.session.submit(input);
  await f.session.submit(input);
  assert.equal(f.uuidCalls(),1);
  assert.deepEqual(f.uploads.map(x=>x.p),[path,path]);
  assert.deepEqual(f.attachments.map(x=>x.body.pathname),[path,path]);
  assert.equal(f.last().complete,true);
});
test("unknown 404 or malformed success cannot reupload a possibly stored file",async()=>{
  for(const response of [reply(404,{}),reply(200,{}),reply(401,{}),reply(409,{})]) {
    const f=fixture({upload:async()=>{throw Error("network")},fetcher:()=>response});
    await f.session.submit(input);await f.session.submit(input);
    assert.equal(f.uploads.length,1);
    assert.equal(f.last().complete,false);
  }
});
test("attach failure and retry never display server-supplied secrets",async()=>{
  const f=fixture({fetcher:()=>reply(503,{error:"signed-url-token"})});
  await f.session.submit(input); await f.session.submit(input);
  assert.equal(f.uploads.length,1);
  assert.match(f.last().message,/Checking.*failed/);
  assert.doesNotMatch(f.last().message,/signed-url-token/);
});
test("unsupported and oversized files are rejected; video transcript and multipart remain required",async()=>{
  const f=fixture();
  for(const bad of [{...input,file:{type:"image/svg+xml",size:10}},{...input,file:{type:"image/png",size:11*1024**2}},{...input,file:{type:"video/mp4",size:10}}, {...input,label:"x".repeat(501)}])
    await f.session.submit(bad);
  assert.equal(f.uploads.length,0);
  await f.session.submit({...input,file:{type:"video/mp4",size:6*1024**2},transcript:"Silent demo"});
  assert.equal(f.uploads[0].options.multipart,true);
  assert.equal(f.attachments[0].body.transcript,"Silent demo");
});
test("exact attachment replay is a no-op, conflicting metadata is not silently accepted",()=>{
  const media={id:"11111111-2222-4333-8444-555555555555",pathname:path,kind:"image",label:"Runtime inventory"};
  const post={content:{media:[media]}};
  assert.equal(existingAttachment(post,{...media}),"same");
  assert.equal(existingAttachment(post,{...media,label:"other"}),"conflict");
  assert.equal(existingAttachment(post,{...media,pathname:"wrong"}),"conflict");
  assert.equal(existingAttachment(post,{...media,id:"other"}),"missing");
});
