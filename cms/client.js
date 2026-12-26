import { uploadPresigned } from "@vercel/blob/client";
import { createMediaUpload } from "./media-upload.js";
const form=document.querySelector("#upload");
if (form) {
  const output=form.querySelector("output");
  const button=form.querySelector("button[type=submit]");
  const cancel=form.querySelector("[data-cancel-upload]");
  const inputs=form.querySelectorAll("input, textarea");
  const session=createMediaUpload({
    upload:uploadPresigned, fetcher:fetch,
    onState:({busy,pending,message,complete})=>{
      output.textContent=message;
      button.disabled=busy||complete;
      button.textContent=pending&&!busy?"Retry same upload":"Upload to draft";
      cancel.disabled=!busy;
      // Keep the original file and label consistent for a safe retry.
      for(const input of inputs) input.disabled=pending||busy;
      if(complete) location.reload();
    },
  });
  form.addEventListener("submit",event=>{
    event.preventDefault();
    const fields=new FormData(form);
    void session.submit({
      slug:form.dataset.slug,file:form.querySelector("input[type=file]").files[0],
      label:String(fields.get("label")??"").trim(),transcript:String(fields.get("transcript")??"").trim(),
    });
  });
  cancel.addEventListener("click",()=>session.cancel());
}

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
