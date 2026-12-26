// Isolated Chromium fixture. Requires a locally installed Playwright and the
// built CMS bundle. All request destinations are stubbed; no live Blob/OAuth/DB.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {chromium}=require("playwright");
const source=await readFile(new URL("../index.js",import.meta.url),"utf8");
const bundle=await readFile(new URL("../public/cms.js",import.meta.url),"utf8");
const fixed=source.match(/"Content-Security-Policy":"([^"]+)"/)[1];
const old=fixed.replace(" https://vercel.com/api/blob/","");
const markup='<form id="upload" data-slug="fixture"><label>Image or video<input type="file" required></label><label>Image label<input name="label" required></label><label>Transcript<textarea name="transcript"></textarea></label><button type="submit">Upload to draft</button><button type="button" data-cancel-upload disabled>Cancel upload</button><output aria-live="polite"></output></form><script src="/cms.js" defer></script>';
const fixtureOrigin="http://localhost:56789";
const blobCors={"access-control-allow-origin":fixtureOrigin,"access-control-allow-methods":"PUT,OPTIONS","access-control-allow-headers":"*"};
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+XQxkAAAAASUVORK5CYII=","base64");
const config={headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})};
const browser=await chromium.launch(config);
try {
  async function setup(csp,{holdSign=false}={}) {
    const context=await browser.newContext();
    const page=await context.newPage();
    const requests={sign:[],put:[],attach:[],outside:0,unexpected:0,violations:[]};
    let signHold;
    await page.addInitScript(()=>{window.fixtureViolations=[];document.addEventListener("securitypolicyviolation",event=>window.fixtureViolations.push({directive:event.violatedDirective,uri:event.blockedURI}));});
    await page.route("**/*",async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin===fixtureOrigin && url.pathname==="/fixture"){
        return route.fulfill({status:200,contentType:"text/html",headers:{"content-security-policy":csp},body:markup});
      }
      if(url.origin===fixtureOrigin && url.pathname==="/cms.js")
        return route.fulfill({contentType:"text/javascript",body:bundle});
      if(url.origin===fixtureOrigin && url.pathname==="/posts/fixture/sign-upload"){
        const body=req.postDataJSON();
        assert.equal(body.type,"blob.generate-presigned-url");
        requests.sign.push(body.payload.pathname);
        if(holdSign) { await new Promise(resolve=>{signHold=resolve}); }
        const delegationToken=Buffer.from(JSON.stringify({storeId:"fixture-store"})).toString("base64url")+".fixture";
        return route.fulfill({json:{type:body.type,presignedUrlPayload:{params:{},delegationToken,signature:"fake-only"}}}).catch(()=>{});
      }
      if(url.origin==="https://vercel.com" && url.pathname==="/api/blob/"){
        if(req.method()==="OPTIONS")return route.fulfill({status:204,headers:blobCors});
        assert.equal(req.method(),"PUT");
        assert.equal(req.headers()["x-vercel-blob-access"],"private");
        assert.equal(req.headers()["x-content-type"],"image/png");
        assert.equal(req.headers().authorization,undefined);
        const pathname=url.searchParams.get("pathname");
        requests.put.push(pathname);
        return route.fulfill({headers:blobCors,json:{
          pathname,url:"https://fixture.private.blob.vercel-storage.com/"+pathname,
          downloadUrl:"https://fixture.private.blob.vercel-storage.com/"+pathname,
          contentType:"image/png",contentDisposition:"inline",etag:"fixture",
        }});
      }
      if(url.origin==="https://vercel.com"){
        requests.outside++;return route.fulfill({headers:blobCors,body:"outside"});
      }
      if(url.origin===fixtureOrigin && url.pathname==="/posts/fixture/attach"){
        const body=req.postDataJSON();requests.attach.push(body.pathname);
        const found=requests.put.includes(body.pathname);
        return route.fulfill({status:found?200:404,json:found?{ok:true}:{code:"BLOB_MISSING"}});
      }
      requests.unexpected++;return route.abort();
    });
    await page.goto(fixtureOrigin+"/fixture");
    await page.locator("input[type=file]").setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:png});
    await page.getByLabel("Image label").fill("Fixture image");
    return {page,context,requests,releaseSign:()=>signHold?.()};
  }
  const blocked=await setup(old);
  await blocked.page.getByRole("button",{name:"Upload to draft"}).click();
  await blocked.page.waitForFunction(()=>window.fixtureViolations.some(e=>e.directive==="connect-src"&&e.uri.startsWith("https://vercel.com")),{},{timeout:10_000});
  assert.equal(blocked.requests.sign.length,1);
  assert.equal(blocked.requests.put.length,0);
  assert.equal(blocked.requests.attach.length,0);
  await blocked.page.getByRole("button",{name:"Cancel upload"}).click();
  await blocked.page.getByText(/Transferring.*cancelled/).waitFor();
  assert.equal(await blocked.page.getByRole("button",{name:"Retry same upload"}).isEnabled(),true);
  await blocked.context.close();
  console.log("Original CSP: actual pinned SDK sign succeeds; control-plane PUT is blocked; cancel restores retry.");

  const allowed=await setup(fixed);
  await Promise.all([allowed.page.waitForEvent("load",{timeout:10_000}),allowed.page.getByRole("button",{name:"Upload to draft"}).click()]);
  assert.equal(allowed.requests.sign.length,1);
  assert.deepEqual(allowed.requests.put,allowed.requests.sign);
  assert.deepEqual(allowed.requests.attach,allowed.requests.sign);
  const direct=await allowed.page.evaluate(async()=>{
    try { await fetch("https://vercel.com/unrelated-fixture");return "allowed"; }
    catch { return "blocked"; }
  });
  assert.equal(direct,"blocked");assert.equal(allowed.requests.outside,0);
  assert.equal(allowed.requests.unexpected,0);
  await allowed.context.close();
  console.log("Fixed CSP: precise control-plane PUT and scoped attach complete; unrelated Vercel path blocked.");

  const stalled=await setup(fixed,{holdSign:true});
  await stalled.page.getByRole("button",{name:"Upload to draft"}).click();
  await stalled.page.getByText("Preparing the secure upload…").waitFor();
  for(let i=0;i<100&&stalled.requests.sign.length===0;i++)await new Promise(r=>setTimeout(r,20));
  assert.equal(stalled.requests.sign.length,1);
  await stalled.page.getByRole("button",{name:"Cancel upload"}).click();
  await stalled.page.getByText(/Preparing.*cancelled/).waitFor();
  stalled.releaseSign();
  await stalled.page.waitForTimeout(300);
  assert.equal(stalled.requests.put.length,0);
  assert.equal(stalled.requests.attach.length,0);
  assert.equal(await stalled.page.getByRole("button",{name:"Retry same upload"}).isEnabled(),true);
  await stalled.context.close();
  console.log("Pinned SDK late signing response after cancel cannot send PUT or attach; retry enabled.");
} finally {
  await browser.close();
}
