import {test} from "node:test";
import assert from "node:assert/strict";
import {readPost, mediaFile, esc} from "../model.js";
const good={slug:"test-draft",title:"Title",description:"Description",topic:"Testing",intro:"Intro",snippet:"Example",exampleNote:"Note",sourceLabel:"Docs",sourceUrl:"https://example.org/docs",heading1:"Heading",section1:"Text"};
test("accepts complete drafts but rejects missing sections and unsafe URLs",()=>{
  assert.equal(readPost(good).content.title,"Title");
  assert.throws(()=>readPost({...good,section1:""}));
  assert.throws(()=>readPost({...good,sourceUrl:"javascript:alert(1)"}));
  assert.throws(()=>readPost({...good,sourceUrl:"https://user:secret@example.org"}));
  assert.throws(()=>readPost({...good,slug:"../other"}));
});
test("media belongs to exactly the draft requested",()=>{
  const id="11111111-2222-4333-8444-555555555555";
  assert.equal(mediaFile("draft",`blog/draft/${id}.mp4`).max,80*1024**2);
  assert.throws(()=>mediaFile("draft",`blog/other/${id}.mp4`));
  assert.throws(()=>mediaFile("draft",`blog/draft/${id}.svg`));
});
test("editor templates escape HTML and attribute syntax",()=>{
  assert.equal(esc('<a x="a&b">'),"&lt;a x=&quot;a&amp;b&quot;&gt;");
});
test("published revisions preserve more than five existing sections without unbounding the draft form",()=>{
  const fields={...good,heading6:"Section six",section6:"Sixth body"};
  assert.equal(readPost(fields).content.sections.length,1);
  assert.deepEqual(readPost(fields,6).content.sections,[["Heading","Text"],["Section six","Sixth body"]]);
  assert.throws(()=>readPost(fields,31));
  assert.throws(()=>readPost(fields,4));
});
