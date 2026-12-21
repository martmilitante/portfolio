import { uploadPresigned } from "@vercel/blob/client";
const form=document.querySelector("#upload");
const formats={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","video/mp4":"mp4","video/webm":"webm"};
form?.addEventListener("submit",async event=>{
  event.preventDefault();
  const output=form.querySelector("output");
  const button=form.querySelector("button");
  const fields=new FormData(form);
  const file=form.querySelector("input[type=file]").files[0];
  const ext=formats[file?.type];
  const video=file?.type.startsWith("video/");
  const label=String(fields.get("label")??"").trim();
  const transcript=String(fields.get("transcript")??"").trim();
  if(!file||!ext||!label||file.size<1||file.size>(video?80:10)*1024**2||video&&!transcript) {
    output.textContent="Choose a supported file within the size limit, add a label, and include a transcript for video.";
    return;
  }
  button.disabled=true;
  const slug=form.dataset.slug;
  const base=`/posts/${slug}`;
  const pathname=`blog/${slug}/${crypto.randomUUID()}.${ext}`;
  try {
    await uploadPresigned(pathname,file,{access:"private",contentType:file.type,multipart:file.size>5*1024**2,
      handleUploadUrl:`${base}/sign-upload`,onUploadProgress:p=>{output.textContent=`Uploading… ${Math.round(p.percentage)}%`;}});
    output.textContent="Checking and attaching the file…";
    const result=await fetch(`${base}/attach`,{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({pathname,label,transcript})});
    if(!result.ok){ const e=await result.json().catch(()=>null);throw Error(e?.error??"The draft could not attach this file."); }
    output.textContent="Attached to draft.";
    location.reload();
  } catch(e) { output.textContent=e.message||"Upload failed. Please try again."; }
  finally {button.disabled=false;}
});
