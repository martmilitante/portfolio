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


for (const editorForm of document.querySelectorAll("form[data-studio-action]")) {
  editorForm.addEventListener("submit", async event => {
    event.preventDefault();
    const status = editorForm.querySelector("[data-submit-status]");
    const button = editorForm.querySelector("button[type=submit]");
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = "Working…";
    try {
      const result = await fetch(editorForm.action, {
        method: "POST", credentials: "same-origin", redirect: "error",
        headers: { Accept: "application/json" },
        body: new URLSearchParams(new FormData(editorForm)),
      });
      const data = await result.json().catch(() => null);
      if (!result.ok || data?.ok !== true || typeof data.next !== "string") {
        throw new Error(data?.error || "Couldn’t finish. Check the draft and try again.");
      }
      const next = new URL(data.next, location.origin);
      if (next.origin !== location.origin || !next.pathname.startsWith("/posts/")) {
        throw new Error("Saved, but the editor couldn’t reopen the post. Return to Posts.");
      }
      location.assign(next.href);
    } catch (error) {
      status.textContent = error.message || "Couldn’t finish. Check the draft and try again.";
      button.disabled = false;
    }
  });
}
