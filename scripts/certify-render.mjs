import { mkdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { request as httpRequest } from "node:http";
import assert from "node:assert/strict";
const AXE_PATH="/tmp/qs-browser/node_modules/axe-core/axe.min.js";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE);
await mkdir("certification-evidence", { recursive: true });
const report = { source: process.env.CERTIFIED_SOURCE_SHA, target: "exact-source production builds on CI localhost; auth network fixture; no live submissions", results: [], failures: [] };
const children = [
  spawn("pnpm", ["--filter", "@quincestone/web", "exec", "vite", "preview", "--host", "127.0.0.1", "--port", "4173"], { stdio: "inherit" }),
  spawn("pnpm", ["--filter", "@quincestone/app", "exec", "next", "start", "--hostname", "127.0.0.1", "--port", "4174"], { stdio: "inherit" }),
  spawn("pnpm", ["--filter", "@quincestone/shop", "exec", "next", "start", "--hostname", "127.0.0.1", "--port", "4175"], { stdio: "inherit" }),
];
let browser;
async function isolate(context) {
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    return ["http://127.0.0.1:4173","http://127.0.0.1:4174","http://127.0.0.1:4175"].includes(url.origin) ? route.continue() : route.abort();
  });
}
async function ready(url) {
  for (let i=0;i<60;i++) { try { if ((await fetch(url)).ok) return; } catch {} await new Promise(r=>setTimeout(r,1000)); }
  throw new Error("Server did not become ready: "+url);
}
async function record(name, task) {
  try { const detail = await task(); report.results.push({ name, status: "PASS", detail }); console.log("PASS "+name+" "+JSON.stringify(detail ?? {})); }
  catch(error) { report.failures.push({ name, error: error.message }); console.error("FAIL "+name+" "+error.message); }
}
async function capture(page, name) {
  await page.screenshot({ path: "certification-evidence/"+name+".png", fullPage: true, animations: "disabled" });
  if(["320-home","375-build","1920-home","native-200percent-build"].includes(name))console.log("REVIEW_IMAGE "+name+" "+(await page.screenshot({type:"jpeg",quality:65,animations:"disabled"})).toString("base64"));
}
async function geometry(page) {
  return page.evaluate(() => {
    const h=document.querySelector("h1"); const rect=h?.getBoundingClientRect();
    return { width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth, heading: h?.textContent, headingVisible: !!rect && rect.width>0 && rect.height>0 && getComputedStyle(h).visibility!=="hidden", headingOverflow: h ? h.scrollWidth>h.clientWidth+2 : true, headingClientWidth: h?.clientWidth, headingScrollWidth: h?.scrollWidth, headingRect: rect ? {left:rect.left,right:rect.right,width:rect.width}:null, clipAncestors: h ? Array.from((function*(el){while(el){yield el;el=el.parentElement;}})(h.parentElement)).filter(el=>["hidden","clip"].includes(getComputedStyle(el).overflowX)).map(el=>({tag:el.tagName,class:el.className,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right})):[] };
  });
}
// Probe the actual built App proxy with the retired host, without following
// cross-origin redirects or touching a hosted auth service.
async function legacyRequest(path, method = "GET", host = "account.quincestone.com") {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ hostname: "127.0.0.1", port: 4174, path, method,
      headers: { Host: host } }, res => {
      res.resume();
      res.once("end", () => resolve({ status: res.statusCode, headers: res.headers }));
      res.once("error", reject);
    });
    req.setTimeout(5000, () => req.destroy(new Error("legacy proxy timeout")));
    req.once("error", reject);
    req.end();
  });
}
try {
  await Promise.all([ready("http://127.0.0.1:4173"),ready("http://127.0.0.1:4174/sign-up"),ready("http://127.0.0.1:4175/")]);
  const legacyCases = [
    ["/?code=legacy-fixture", "GET", "/account#legacy-account"],
    ["/sign-in?next=https://example.invalid", "HEAD", "/sign-in#legacy-account"],
    ["/orders?access_token=legacy-fixture", "GET", "/account/orders#legacy-account"],
    ["/account/orders/0ef606c4-6086-49d7-a448-4bf9bf4e5731", "GET", "/account/orders/0ef606c4-6086-49d7-a448-4bf9bf4e5731#legacy-account"],
    ["/callback?code=legacy-fixture", "GET", "/sign-in?error=missing_callback_code#legacy-account"],
    ["/reset-password?code=legacy-fixture", "GET", "/forgot-password?error=expired#legacy-account"],
  ];
  for (const [path, method, destination] of legacyCases) {
    const response = await legacyRequest(path, method);
    assert.equal(response.status, 307, "Legacy host must use the navigation adapter");
    assert.equal(response.headers.location, "https://app.quincestone.com" + destination);
    assert.equal(response.headers["referrer-policy"], "no-referrer");
    assert.match(response.headers["cache-control"] ?? "", /no-store/);
  }
  const deniedLegacyWrite = await legacyRequest("/verify-recovery", "POST");
  assert.equal(deniedLegacyWrite.status, 405);
  assert.equal(deniedLegacyWrite.headers.location, undefined);
  assert.equal(deniedLegacyWrite.headers.allow, "GET, HEAD");
  // The canonical old recovery callback must be routed to credential-free
  // reissue before the provider exchange handler sees the code.
  const canonicalRecovery = await legacyRequest("/callback?purpose=recovery&code=legacy-fixture&next=/account/orders", "GET", "app.quincestone.com");
  assert.equal(canonicalRecovery.status, 303);
  const recoveryDestination = new URL(canonicalRecovery.headers.location, "https://app.quincestone.com");
  assert.equal(recoveryDestination.origin, "https://app.quincestone.com");
  assert.equal(recoveryDestination.pathname, "/forgot-password");
  assert.equal(recoveryDestination.searchParams.get("error"), "expired");
  assert.equal(recoveryDestination.searchParams.get("code"), null);
  assert.equal(recoveryDestination.hash, "#legacy-account");
  report.legacyNavigation = { status: "PASS", redirects: legacyCases.length, rejectedWrites: 1, credentialStripping: true, canonicalRecoveryReissue: true };
  console.log("PASS legacy host proxy " + JSON.stringify(report.legacyNavigation));
  browser=await chromium.launch();
  // Follow the exact response emitted by the built proxy in Chromium. The
  // two public hostnames are intercepted entirely; neither is contacted.
  const legacyBrowser = await browser.newContext({ serviceWorkers: "block" });
  try {
    await legacyBrowser.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin === "https://account.quincestone.com") {
        const response = await legacyRequest(url.pathname + url.search);
        return route.fulfill({ status: response.status, headers: {
          location: response.headers.location,
          "cache-control": response.headers["cache-control"],
          "referrer-policy": response.headers["referrer-policy"],
        }, body: "" });
      }
      if (url.origin === "https://app.quincestone.com") {
        return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Isolated canonical destination</title>" });
      }
      return route.abort();
    });
    const page = await legacyBrowser.newPage();
    await page.goto("https://account.quincestone.com/callback?code=legacy-fixture#access_token=synthetic-fixture");
    const destination = new URL(page.url());
    assert.equal(destination.origin, "https://app.quincestone.com");
    assert.equal(destination.pathname, "/sign-in");
    assert.equal(destination.search, "?error=missing_callback_code");
    assert.equal(destination.hash, "#legacy-account");
    report.legacyNavigation.browserFragment = "PASS";
  } finally { await legacyBrowser.close(); }
  for (const [width,height] of [[320,812],[375,812],[390,844],[768,1024],[1024,768],[1280,900],[1440,900],[1920,1080]]) {
    const context=await browser.newContext({ viewport: {width,height}, reducedMotion:"reduce", serviceWorkers:"block" });
    // Deny external requests: this suite never creates accounts or submits production data.
    await isolate(context);
    const page=await context.newPage();
    const errors=[]; page.on("pageerror",error=>errors.push(error.message));
    for(const path of ["/","/platform","/discover","/build","/operate","/scale","/edge","/business","/commerce","/deal","/about","/security","/privacy","/terms","/cookies","/assessment","/demo/experience","/demo/operations","/contact","/outside-the-map","/intelligence","/knowledge","/policies","/workflows","/escalations","/integrations","/qualification","/operations","/workflow-routing","/industries","/industries/roofing","/industries/solar","/industries/dental","/industries/professional-services","/process","/apply","/pricing","/onboarding","/product-discovery"]) {
      await record(width+" route "+path,async()=>{
        await page.goto("http://127.0.0.1:4173"+path);
        await page.locator("h1").first().waitFor();
        await page.evaluate(()=>document.fonts.ready);
        await capture(page,width+"-"+(path.slice(1).replaceAll("/","-")||"home"));
        const g=await geometry(page);
        assert.equal(g.width,width); assert.equal(g.height,height);
        assert.ok(g.scrollWidth<=width+2,"Document overflows horizontally: "+JSON.stringify(g));
        assert.ok(g.headingVisible,"Heading invisible");
        if(g.headingOverflow) console.log("RENDER_EVIDENCE "+width+" "+path+" "+(await page.screenshot({type:"jpeg",quality:65,fullPage:false})).toString("base64"));
        assert.ok(!g.headingOverflow,"Heading overflow: "+JSON.stringify(g));
        if(width===375||width===1440) {
          await page.addScriptTag({path:AXE_PATH});
          const a11y=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21aa","best-practice"]}});return r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));});
          await writeFile("certification-evidence/axe-"+width+"-"+(path.slice(1).replaceAll("/","-")||"home")+".json",JSON.stringify(a11y,null,2));
          assert.deepEqual(a11y,[],"Accessibility violations: "+JSON.stringify(a11y));
        }
        const clipped=await page.evaluate(()=>{
          const failures=[];const root=document.querySelector("#content");
          const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
          while(walker.nextNode()){
            const node=walker.currentNode,el=node.parentElement;
            if(!node.textContent.trim()||!el||el.closest('[aria-hidden="true"],.pillar-hero__number,script,style'))continue;
            const style=getComputedStyle(el);if(style.visibility==="hidden"||style.display==="none"||style.opacity==="0")continue;
            if(el.closest("input,textarea"))continue;
            let scrollable=false;for(let parent=el;parent;parent=parent.parentElement){if(["auto","scroll"].includes(getComputedStyle(parent).overflowX)&&parent.scrollWidth>parent.clientWidth+2)scrollable=true;}
            if(scrollable)continue;
            const range=document.createRange();range.selectNodeContents(node);
            for(const rect of range.getClientRects())if(rect.width>0&&(rect.left < -2 || rect.right>innerWidth+2)){failures.push({text:node.textContent.trim().slice(0,80),left:rect.left,right:rect.right,class:el.className});break;}
          }
          return failures;
        });
        assert.deepEqual(clipped,[],"Text outside viewport: "+JSON.stringify(clipped));
        const targets=await page.locator("button").evaluateAll(nodes=>nodes.map(el=>({name:el.textContent.trim(),rect:el.getBoundingClientRect()})).filter(x=>x.rect.width>0&&x.rect.height>0).filter(x=>x.rect.width<24||x.rect.height<24).map(x=>({name:x.name,width:x.rect.width,height:x.rect.height})));
        assert.deepEqual(targets,[],"Small button targets: "+JSON.stringify(targets));
        const links=await page.locator("a[href]").evaluateAll(nodes=>nodes.map(n=>({text:n.textContent.trim(),href:n.getAttribute("href")})));
        for(const link of links) {
          if(link.text==="Get started") assert.equal(link.href,"/assessment","Invalid corporate conversion CTA "+JSON.stringify(link));
          if(link.text==="Create account") assert.ok(link.href.startsWith("https://app.quincestone.com/sign-up"),"Invalid signup CTA "+JSON.stringify(link));
          if(link.text==="Sign in") assert.ok(link.href.startsWith("https://app.quincestone.com/sign-in"),"Invalid sign-in CTA");
          if(/Start.*assessment/i.test(link.text)) assert.equal(link.href,"/assessment","Invalid assessment CTA");
          assert.ok(!/^javascript:/i.test(link.href),"Unsafe link");
        }
        return g;
      });
    }
    await record(width+" navigation",async()=>{
      await page.goto("http://127.0.0.1:4173/");
      const mark=page.locator(".master-wordmark");
      const box=await mark.boundingBox(); assert.ok(box && box.width>100);
      const svg=await mark.evaluate(el=>({bounds:el.getBBox().x+el.getBBox().width,viewBox:el.viewBox.baseVal.width}));
      assert.ok(svg.bounds<=svg.viewBox,"Wordmark paths clipped by SVG viewBox");
      if(width<=1100) {
        const menu=page.getByRole("button",{name:"Open menu",exact:true});
        await menu.click();
        assert.equal(await page.evaluate(()=>document.body.style.overflow),"hidden");
        assert.ok(await page.locator("#mobile-panel button").first().evaluate(el=>document.activeElement===el));
        const backgroundIsInert=()=>page.evaluate(()=>Array.from(document.querySelectorAll(".corporate-shell > :not(header)")).every(el=>el.hasAttribute("inert")));
        assert.equal(await backgroundIsInert(),true,"Mobile navigation must make the background inert");
        assert.equal(await page.locator(".marketing-header").getAttribute("inert"),null);
        await page.locator("#mobile-search").focus();
        await page.keyboard.press("Tab");
        assert.ok(await page.locator(".marketing-header .brand").evaluate(el=>document.activeElement===el),"Forward focus must wrap within the header and open navigation");
        await page.keyboard.press("Shift+Tab");
        assert.ok(await page.locator("#mobile-search").evaluate(el=>document.activeElement===el),"Reverse focus must wrap within the header and open navigation");
        await page.getByRole("button",{name:"Close menu",exact:true}).click();
        assert.equal(await menu.getAttribute("aria-expanded"),"false");
        assert.equal(await page.locator(".corporate-shell > :not(header)[inert]").count(),0);
        await menu.click(); await page.keyboard.press("Escape");
        assert.ok(await menu.evaluate(el=>document.activeElement===el));
        assert.notEqual(await page.evaluate(()=>document.body.style.overflow),"hidden");
        assert.equal(await menu.getAttribute("aria-expanded"),"false");
        assert.equal(await page.locator(".corporate-shell > :not(header)[inert]").count(),0);
        await menu.click();
        const panel=page.locator("#mobile-panel");
        await panel.getByRole("button",{name:"Commerce",exact:true}).click();
        await panel.getByRole("link",{name:/Edge/}).click();
        assert.equal(new URL(page.url()).pathname,"/edge");
        assert.equal(await page.locator(".marketing-menu").getAttribute("aria-expanded"),"false");
        assert.equal(await page.locator(".corporate-shell > :not(header)[inert]").count(),0);
        assert.ok(await page.locator("main#content").evaluate(el=>document.activeElement===el),"Mobile route selection must focus the destination content");
      } else {
        await page.getByRole("button",{name:"Platform",exact:true}).click();
        await page.locator(".marketing-nav a[href=\"/discover\"]").first().click();
        assert.equal(new URL(page.url()).pathname,"/discover");
        await page.getByRole("button",{name:"Search",exact:true}).click();
        await page.locator("#site-search").fill("Edge");
        assert.ok(await page.locator("#corporate-search a[href='/edge']").isVisible());
        await page.locator("#site-search").fill("zzznodestination");
        assert.ok(await page.getByRole("status").isVisible());
        await capture(page,width+"-search-empty");
        await page.keyboard.press("Escape");
        assert.equal(await page.locator("#corporate-search").count(),0);
      }
      await page.locator("footer").scrollIntoViewIfNeeded();
      await page.locator("footer .corporate-footer__group--platform").getByRole("link",{name:"Overview",exact:true}).click();
      assert.equal(await page.evaluate(()=>scrollY),0);
      return {wordmark:svg,menu:"open/close/Escape/route checked where available",mobileBackgroundAndFocus:width<=1100?"PASS":"not applicable",scrollReset:0};
    });
    await record(width+" decision states",async()=>{
      await page.goto("http://127.0.0.1:4173/");
      assert.equal(await page.locator(".qs-hero .actions").getByRole("link",{name:"Explore the Shop",exact:true}).getAttribute("href"),"https://shop.quincestone.com");
      for(const name of ["System stages","Business outcomes"]){
        const tabs=page.getByRole("tablist",{name,exact:true}).getByRole("tab");
        assert.equal(await tabs.count(),4);
        const panels=await tabs.evaluateAll(elements=>elements.map(tab=>{
          const panel=document.getElementById(tab.getAttribute("aria-controls")??"");
          return {tabId:tab.id,selected:tab.getAttribute("aria-selected"),tabIndex:tab.tabIndex,panelId:panel?.id,role:panel?.getAttribute("role"),label:panel?.getAttribute("aria-labelledby"),hidden:panel?.hidden,display:panel?getComputedStyle(panel).display:null};
        }));
        assert.equal(new Set(panels.map(panel=>panel.panelId)).size,4);
        for(const [index,panel] of panels.entries()){
          assert.equal(panel.selected,String(index===0));
          assert.equal(panel.tabIndex,index===0?0:-1);
          assert.equal(panel.role,"tabpanel");
          assert.equal(panel.label,panel.tabId);
          assert.equal(panel.hidden,index!==0);
          assert.equal(panel.display==="none",index!==0);
        }
        await tabs.first().focus(); await page.keyboard.press("ArrowRight");
        assert.equal(await tabs.first().getAttribute("aria-selected"),"false");
        assert.equal(await tabs.nth(1).getAttribute("aria-selected"),"true");
        assert.equal(await tabs.nth(1).getAttribute("tabindex"),"0");
        assert.ok(await tabs.nth(1).evaluate(tab=>document.activeElement===tab&&getComputedStyle(document.getElementById(tab.getAttribute("aria-controls"))).display!=="none"));
      }
      await page.goto("http://127.0.0.1:4173/edge");
      await page.getByRole("tab",{name:/Facts/}).focus();
      await page.keyboard.press("ArrowRight");await page.keyboard.press("ArrowRight");
      assert.equal(await page.getByRole("tab",{name:/Policy/}).getAttribute("aria-selected"),"true");
      assert.ok(await page.getByText("Human review required",{exact:true}).isVisible());
      await capture(page,width+"-edge-policy");
      await page.goto("http://127.0.0.1:4173/business");
      await page.getByRole("button",{name:"High-value exception",exact:true}).click();
      await page.getByRole("tab",{name:/Authority/}).click();
      assert.ok(await page.getByText("Human review required",{exact:true}).isVisible());
      await capture(page,width+"-business-authority");
      await page.goto("http://127.0.0.1:4173/commerce");
      await page.getByRole("tab",{name:/Learning/}).click();
      assert.equal(await page.locator(".commerce-loop + .commerce-state>strong").textContent(),"Learning");
      return {homepage:"canonical Shop CTA; associated roving tabs and hidden panels",edge:"human review",business:"human review",commerce:"Learning"};
    });
    await record(width+" assessment",async()=>{
      await page.goto("http://127.0.0.1:4173/assessment");
      const background=await page.locator(".edge-assessment").evaluate(el=>getComputedStyle(el).backgroundColor);
      assert.equal(background,"rgb(243, 244, 245)");
      const cinematic=await page.locator(".edge-assessment--intro").evaluate(el=>getComputedStyle(el).backgroundImage);
      assert.ok(cinematic.includes("/experience/assessment-clarity.webp"),"Approved assessment image not applied");
      await page.getByRole("button",{name:"Begin assessment"}).click();
      const next=page.getByRole("button",{name:/Continue/});
      assert.ok(await next.isDisabled());
      await page.getByRole("textbox").fill("Visual QA");
      assert.ok(await next.isEnabled()); await next.click();
      await page.getByRole("textbox").fill("invalid"); assert.ok(await next.isDisabled());
      await page.getByRole("textbox").fill("qa@example.invalid"); assert.ok(await next.isEnabled());
      await page.getByRole("button",{name:/Back/}).click();
      assert.equal(await page.getByRole("textbox").inputValue(),"Visual QA");
      await capture(page,width+"-assessment-filled");
      assert.ok((await geometry(page)).scrollWidth<=width+2);
      return {background,emptyDisabled:true,emailValidation:true,backPreservesAnswer:true,submitted:false};
    });
    await record(width+" Shop home contrast and overflow",async()=>{
      await page.goto("http://127.0.0.1:4175/");
      await page.locator("h1").first().waitFor();
      await page.evaluate(()=>document.fonts.ready);
      const geometryResult=await geometry(page);
      // Preserve the strict document gate and attach exact header/overflow geometry.
      const shopGeometry=await page.evaluate(()=>{
        const bounds=el=>{
          const r=el.getBoundingClientRect(), s=getComputedStyle(el);
          return {tag:el.tagName,class:el.getAttribute("class")||"",left:r.left,right:r.right,width:r.width,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,grid:s.gridTemplateColumns,gap:s.columnGap,minWidth:s.minWidth};
        };
        const viewport=document.documentElement.clientWidth;
        const header=Array.from(document.querySelectorAll(".qs-shop-header,.qs-shop-header .qs-lockup,.qs-shop-utilities,.qs-shop-utilities > a,.qs-shop-utilities > button"))
          .filter(el=>el.getBoundingClientRect().width>0).map(bounds);
        const overflow=Array.from(document.querySelectorAll("body *"))
          .filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&(r.right>viewport+2||r.left< -2);}).map(bounds).slice(0,30);
        return {viewport,header,overflow};
      });
      assert.ok(geometryResult.scrollWidth<=width+2,"Shop horizontal overflow: "+JSON.stringify({...geometryResult,shopGeometry}));
      assert.ok(shopGeometry.header.every(el=>el.left>=-2&&el.right<=shopGeometry.viewport+2),"Shop header control outside viewport: "+JSON.stringify(shopGeometry));
      assert.ok(geometryResult.headingVisible&&!geometryResult.headingOverflow,"Shop heading not visible or clipped");
      const contrast=await page.locator("h1").first().evaluate(h=>{
        const luminance=values=>Array.from(values).slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
        // Resolve modern CSS colors (including color-mix/color(srgb)) and
        // alpha against the actual ancestor background in the browser.
        const canvas=document.createElement("canvas");
        canvas.width=canvas.height=1;
        const ctx=canvas.getContext("2d");
        if(!ctx)return 0;
        ctx.fillStyle="#fff";ctx.fillRect(0,0,1,1);
        const layers=[];
        for(let element=h;element;element=element.parentElement)layers.unshift(getComputedStyle(element).backgroundColor);
        for(const color of layers){ctx.fillStyle=color;ctx.fillRect(0,0,1,1);}
        const background=ctx.getImageData(0,0,1,1).data;
        ctx.fillStyle=getComputedStyle(h).color;ctx.fillRect(0,0,1,1);
        const foreground=ctx.getImageData(0,0,1,1).data;
        const a=luminance(foreground),b=luminance(background);
        return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
      });
      assert.ok(contrast>=4.5,"Shop heading contrast "+contrast);
      if(width===320||width===390||width===1440)await capture(page,width+"-shop-home");
      const editorialAssets = await page.evaluate(async()=>{
        const paths=["/qs-shop-002/hero.webp","/qs-shop-002/departments.webp"];
        return Promise.all(paths.map(path=>new Promise((resolve,reject)=>{
          const image=new Image();image.onload=()=>resolve({path,width:image.naturalWidth,height:image.naturalHeight});image.onerror=()=>reject(new Error("Missing Shop editorial asset "+path));image.src=path;
        })));
      });
      assert.ok(editorialAssets.every(image=>image.width>0&&image.height>0),"Shop editorial assets unavailable");
      const shopRoutes=["/products","/discover","/featured","/new","/collections","/drive","/home","/pet","/travel","/work","/search","/compare","/bag","/checkout","/standard","/field-notes","/shipping","/returns","/support","/product/certification-unpublished","/order/certification-unverified"];
      const routeEvidence=[];
      for (const path of shopRoutes) {
        const response=await page.goto("http://127.0.0.1:4175"+path);
        assert.equal(response?.status(),200,"Shop route "+path);
        await page.locator("h1").first().waitFor();
        const g=await geometry(page);
        assert.ok(g.headingVisible&&!g.headingOverflow&&g.scrollWidth<=width+2,"Shop route "+path+" "+JSON.stringify(g));
        routeEvidence.push({path,heading:g.heading,scrollWidth:g.scrollWidth});
        if((width===390||width===1440)&&["/products","/travel","/search","/bag","/compare","/standard","/support"].includes(path))await capture(page,width+"-shop"+path.replaceAll("/","-"));
      }
      await page.goto("http://127.0.0.1:4175/search");
      const search=page.getByRole("searchbox");
      await search.fill("certification"); await page.getByRole("button",{name:"Clear",exact:true}).click();
      assert.equal(await search.inputValue(),"");
      await page.goto("http://127.0.0.1:4175/products");
      const filter=page.getByLabel("Search products");
      await filter.fill("certification"); await page.getByRole("button",{name:"Clear filters"}).click();
      assert.equal(await filter.inputValue(),"");
      await page.goto("http://127.0.0.1:4175/bag");
      await page.getByText("Your bag is empty.",{exact:true}).waitFor();
      await page.goto("http://127.0.0.1:4175/");
      const mobileMenu=page.getByRole("button",{name:"Menu",exact:true});
      const accountButton=page.getByRole("button",{name:"Account",exact:true});
      for(const control of [page.getByRole("link",{name:"Search",exact:true}),accountButton,page.getByRole("link",{name:"Bag",exact:true})]){
        const box=await control.boundingBox();assert.ok(box&&box.width>=44&&box.height>=44,"Shop utility target under 44px");
        assert.ok(await control.locator("svg[aria-hidden=true]").count(),"Shop utility icon missing");
      }
      if(width<=1000){
        const box=await mobileMenu.boundingBox();assert.ok(box&&box.width>=44&&box.height>=44,"Mobile menu target under 44px");
        await mobileMenu.click();assert.equal(await mobileMenu.getAttribute("aria-expanded"),"true");
        const drawer=page.locator("#shop-mobile-menu");
        for(const name of ["All products","Drive","Home","Pet","Travel","Work"])await drawer.getByRole("link",{name,exact:true}).waitFor();
        if(width===390)await capture(page,"390-shop-mobile-menu");
        await page.keyboard.press("Escape");
        assert.equal(await mobileMenu.getAttribute("aria-expanded"),"false");
        assert.ok(await mobileMenu.evaluate(el=>el===document.activeElement),"Menu focus was not restored");
      }
      await accountButton.click();await page.locator("#shop-account-menu").getByRole("link",{name:"Orders",exact:true}).waitFor();
      assert.equal(await page.locator("#shop-account-menu").getByRole("link",{name:"Profile",exact:true}).getAttribute("href"),"https://app.quincestone.com/account/profile");
      await page.keyboard.press("Escape");
      assert.equal(await accountButton.getAttribute("aria-expanded"),"false");
      assert.ok(await accountButton.evaluate(el=>el===document.activeElement),"Account focus was not restored");
      // Browser-only fixture verifies the displayed bag count and cleanup, never the backend.
      await page.evaluate(()=>{localStorage.setItem("qs-commerce-cart",JSON.stringify([{variantId:"header-cert-fixture",quantity:3}]));window.dispatchEvent(new Event("qs-cart-change"));});
      await page.getByRole("link",{name:"Bag, 3 items",exact:true}).waitFor();
      await page.evaluate(()=>{localStorage.removeItem("qs-commerce-cart");window.dispatchEvent(new Event("qs-cart-change"));});
      await page.getByRole("link",{name:"Bag",exact:true}).waitFor();
      const foot=page.locator(".qs-shop-footer");
      assert.equal(await foot.getByRole("link",{name:"Shopping help",exact:true}).getAttribute("href"),"/support");
      assert.equal(await foot.getByRole("link",{name:"Contact Quincestone",exact:true}).getAttribute("href"),"https://www.quincestone.com/contact");
      if(width<=720){
        const section=foot.locator(".qs-shop-footer-mobile details").first();
        assert.equal(await section.evaluate(el=>el.open),false,"Mobile footer starts expanded");
        await section.locator("summary").click();
        assert.equal(await section.evaluate(el=>el.open),true);
        await section.getByRole("link",{name:"All products",exact:true}).waitFor();
        if(width===390)await capture(page,"390-shop-footer-expanded");
        await section.locator("summary").press("Enter");
        assert.equal(await section.evaluate(el=>el.open),false);
      }else{
        await foot.locator(".qs-shop-footer-desktop").getByRole("link",{name:"Returns",exact:true}).waitFor();
        if(width===1440)await capture(page,"1440-shop-footer-directory");
      }
      for(const [path,expected] of [["/cart","/bag"],["/shop","/"],["/shop/product/certification-unpublished","/product/certification-unpublished"]]){
        await page.goto("http://127.0.0.1:4175"+path);assert.equal(new URL(page.url()).pathname,expected);
      }
      return {contrast,scrollWidth:geometryResult.scrollWidth,headerGeometry:shopGeometry.header,shopRoutes:routeEvidence,interactionChecks:["search clear","collection clear","empty bag","navigation Escape/focus","legacy redirects","editorial assets","44px utility icons","live browser bag count","account all widths","footer responsive disclosure"]};
    });
    if(width===390||width===1440) await record(width+" Shop five department routes",async()=>{
      for(const department of ["drive","home","pet","travel","work"]){
        await page.goto("http://127.0.0.1:4175/"+department);
        await page.locator("h1").first().waitFor();
        const g=await geometry(page);
        assert.ok(g.headingVisible&&!g.headingOverflow&&g.scrollWidth<=width+2,"Shop department failed "+department+" "+JSON.stringify(g));
        assert.ok(!g.heading.includes("outside the product house"),"Department not found "+department);
      }
      await page.goto("http://127.0.0.1:4175/companion");
      assert.equal(new URL(page.url()).pathname,"/pet");
      await page.goto("http://127.0.0.1:4175/home-outdoor");
      assert.equal(new URL(page.url()).pathname,"/home");
      const missing=await page.goto("http://127.0.0.1:4175/outside-the-product-house");
      assert.equal(missing?.status(),404);
      return {departments:5,legacyRedirects:2,unknownStatus:404};
    });

    await record(width+" Shop populated fixture journey",async()=>{
      // The browser alone gets a synthetic catalogue; no hosted database, provider,
      // account, order or payment is touched. All non-local traffic remains denied.
      const fixtureId="11111111-1111-4111-8111-111111111111",v1="22222222-2222-4222-8222-222222222222",v2="33333333-3333-4333-8333-333333333333";
      const base={id:fixtureId,slug:"certification-fixture",name:"Certification travel fixture",collection:"travel",description:"Controlled test fixture, not a product for sale.",currency:"USD",specs:[{label:"Material",value:"Fixture material"}],media_id:"fixture-media-1",asset_url:"/qs-shop-002/hero.webp",media_type:"product",sort_order:1,alt_text:"Editorial fixture image"};
      const rows=[{...base,variant_id:v1,sku:"FIX-STD",option_values:{finish:"Standard"},price_amount:1200},{...base,variant_id:v2,sku:"FIX-GRAPHITE",option_values:{finish:"Graphite"},price_amount:1800},{...base,id:"fixture-eur",slug:"certification-home",name:"Certification home fixture",collection:"home",variant_id:"fixture-eur-v",sku:"FIX-EUR",option_values:{finish:"Standard"},currency:"EUR",price_amount:2000}];
      const fixtureUrl="https://certification.invalid/rest/v1/commerce_catalog*";
      const checkoutUrl="http://127.0.0.1:4175/api/commerce-checkout";
      const requests=[];
      await page.route(fixtureUrl,async route=>{
        const headers={"access-control-allow-origin":"*","access-control-allow-headers":"authorization,apikey,x-client-info,content-type,range,range-unit,accept-profile,prefer","access-control-allow-methods":"GET,OPTIONS","access-control-expose-headers":"content-range"};
        if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers});
        assert.equal(route.request().method(),"GET");
        return route.fulfill({status:200,headers,json:rows});
      });
      await page.route(checkoutUrl,async route=>{
        assert.equal(route.request().method(),"POST");
        requests.push(route.request().postDataJSON());
        await route.fulfill({status:409,json:{error:"Fixture: availability changed. No checkout was created."}});
      });
      try {
        await page.goto("http://127.0.0.1:4175/products");
        await page.getByRole("link",{name:/Certification travel fixture/}).waitFor();
        await page.getByRole("combobox",{name:"Currency",exact:true}).selectOption("USD");
        assert.equal(await page.getByRole("link",{name:/Certification home fixture/}).count(),0);
        await page.getByLabel("Search products").fill("graphite travel");
        await page.getByRole("link",{name:/Certification travel fixture/}).click();
        await page.getByRole("heading",{name:"Certification travel fixture",exact:true}).waitFor();
        assert.equal(await page.getByRole("button",{name:"Choose an option",exact:true}).isEnabled(),false);
        await page.getByRole("radio",{name:/Graphite/i}).check();
        await page.getByRole("combobox",{name:"Quantity",exact:true}).selectOption("2");
        if(width===390||width===1440)await capture(page,width+"-shop-fixture-product");
        assert.ok((await geometry(page)).scrollWidth<=width+2,"Populated product overflow");
        await page.getByRole("button",{name:"Add to bag",exact:true}).click();
        await page.getByText("Added to your bag.",{exact:true}).waitFor();
        await page.getByRole("link",{name:"Bag, 2 items",exact:true}).click();
        await page.getByRole("link",{name:"Certification travel fixture",exact:true}).waitFor();
        assert.match(await page.locator(".qs3-summary-row strong").textContent(),/36\.00/);
        await page.getByRole("combobox",{name:/Quantity for Certification travel fixture/i}).selectOption("3");
        await page.locator(".qs3-summary-row strong").filter({hasText:/54\.00/}).waitFor();
        assert.match(await page.locator(".qs3-summary-row strong").textContent(),/54\.00/);
        if(width===390||width===1440)await capture(page,width+"-shop-fixture-bag");
        assert.ok((await geometry(page)).scrollWidth<=width+2,"Populated bag overflow");
        await page.getByLabel("Email address",{exact:true}).fill("fixture@example.invalid");
        for(let attempt=0;attempt<2;attempt++){
          await page.getByRole("button",{name:"Continue to secure checkout",exact:true}).click();
          await page.getByText("Fixture: availability changed. No checkout was created.",{exact:true}).waitFor();
        }
        assert.equal(requests.length,2);
        for(const request of requests){
          assert.deepEqual(Object.keys(request).sort(),["checkoutAttemptId","email","items"]);
          assert.equal(request.email,"fixture@example.invalid");
          assert.deepEqual(request.items,[{variantId:v2,quantity:3}]);
          assert.match(request.checkoutAttemptId,/^[a-f0-9-]{36}$/);
        }
        assert.equal(requests[0].checkoutAttemptId,requests[1].checkoutAttemptId);
        await page.getByRole("button",{name:"Remove",exact:true}).click();
        await page.getByText("Your bag is empty.",{exact:true}).waitFor();
        return {catalog:"intercepted fixture only",currencyFilter:true,variantSelection:true,quantity:3,subtotalMinor:5400,checkoutRequests:2,retryIdempotency:true,serverRejectionPreserved:true,bagRemoval:true,providerTouched:false};
      }finally{
        await page.unroute(fixtureUrl);
        await page.unroute(checkoutUrl);
        await page.evaluate(()=>{localStorage.removeItem("qs-commerce-cart");sessionStorage.removeItem("qs-commerce-checkout-attempt");window.dispatchEvent(new Event("qs-cart-change"));});
      }
    });
    await record(width+" signup",async()=>{
      await page.goto("http://127.0.0.1:4174/sign-up");
      await page.getByRole("heading",{name:"What should we call you?",exact:true}).waitFor();
      assert.equal(await page.locator("input").count(),2);
      const progress=page.getByRole("list",{name:"Signup progress",exact:true});
      assert.equal(await progress.locator('[aria-current="step"]').textContent(),"Your name");
      const bg=await page.locator(".identity-entry").evaluate(el=>getComputedStyle(el).backgroundColor);
      assert.equal(bg,"rgb(8, 8, 8)");
      await page.getByLabel("First name",{exact:true}).fill("Visual");
      await page.getByLabel("Last name",{exact:true}).fill("Review");
      await page.getByRole("button",{name:"Continue",exact:true}).click();
      const signInStep=page.getByRole("heading",{name:"Set up your sign-in",exact:true});
      await signInStep.waitFor();
      assert.ok(await signInStep.evaluate(el=>el===document.activeElement));
      assert.equal(await progress.locator('[aria-current="step"]').textContent(),"Sign-in details");
      assert.ok(await page.getByText("Nice to meet you, Visual.",{exact:false}).isVisible());
      assert.equal(await page.locator("input").count(),3);
      await page.getByLabel("Email",{exact:true}).focus();
      const focus=await page.getByLabel("Email",{exact:true}).evaluate(el=>({focused:document.activeElement===el,outline:getComputedStyle(el).outlineStyle}));
      assert.ok(focus.focused); assert.notEqual(focus.outline,"none");
      assert.ok((await page.getByRole("link",{name:"Sign in",exact:true}).getAttribute("href")).startsWith("/sign-in?next="));
      await capture(page,width+"-signup-focus");
      await page.getByRole("button",{name:"Back",exact:true}).click();
      await page.getByRole("heading",{name:"What should we call you?",exact:true}).waitFor();
      assert.equal(await progress.locator('[aria-current="step"]').textContent(),"Your name");
      assert.equal(await page.getByLabel("First name",{exact:true}).inputValue(),"Visual");
      const g=await geometry(page); assert.equal(g.width,width); assert.ok(g.scrollWidth<=width+2,"Signup horizontal overflow");
      return { ...g,background:bg,steps:2,focus,submitted:false };
    });
    await record(width+" normal-motion content visibility",async()=>{
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.goto("http://127.0.0.1:4173/");
      const hidden=await page.locator(".qs-reveal").evaluateAll(nodes=>nodes.filter(el=>getComputedStyle(el).opacity!=="1"||getComputedStyle(el).visibility==="hidden").map(el=>el.className));
      assert.deepEqual(hidden,[],"Editorial content hidden without reduced motion");
      await page.locator("#commerce").scrollIntoViewIfNeeded();
      assert.ok(await page.locator("#commerce").getByText("Built around demand.",{exact:false}).isVisible());
      assert.ok(await page.getByRole("link",{name:/Explore Quincestone Commerce/}).isVisible());
      await capture(page,width+"-commerce-normal-motion");
      await page.emulateMedia({reducedMotion:"reduce"});
      assert.ok(await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches));
      assert.equal(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==="running").length),0);
      return {allEditorialContentVisible:true,reducedMotionRespected:true};
    });
    await record(width+" contact client validation",async()=>{
      await page.goto("http://127.0.0.1:4173/contact");
      await page.getByRole("button",{name:"Submit securely",exact:true}).click();
      await page.getByRole("alert").first().waitFor();
      assert.equal(await page.getByRole("alert").count(),3);
      assert.equal(await page.locator('[aria-invalid="true"]').count(),3);
      await capture(page,width+"-contact-errors");
      return {blankSubmissionBlocked:true,associatedErrors:3,liveSubmission:false};
    });
    // Auth is deliberately network-isolated; runtime service behavior has its own gate.
    await record(width+" Corporate JavaScript errors",async()=>{ assert.deepEqual(errors,[]); return { errors }; });
    await context.close();
  }

  await record("native browser zoom 200%",async()=>{
    const extension="/tmp/quincestone-zoom-extension";
    await mkdir(extension,{recursive:true});
    await writeFile(extension+"/manifest.json",JSON.stringify({manifest_version:3,name:"Quincestone controlled zoom verification",version:"1.0",permissions:["tabs"],background:{service_worker:"worker.js"}}));
    await writeFile(extension+"/worker.js","chrome.runtime.onInstalled.addListener(()=>{});");
    const zoomContext=await chromium.launchPersistentContext("/tmp/qs-zoom-profile",{headless:false,viewport:null,args:["--window-size=1440,1000","--disable-extensions-except="+extension,"--load-extension="+extension]});
    try {
      await isolate(zoomContext);
      const page=await zoomContext.newPage();
      await page.goto("http://127.0.0.1:4173/build");
      const before=await page.evaluate(()=>({width:innerWidth,dpr:devicePixelRatio}));
      const worker=zoomContext.serviceWorkers()[0]||await zoomContext.waitForEvent("serviceworker");
      const factor=await worker.evaluate(async()=>{const tabs=await chrome.tabs.query({});const tab=tabs.find(t=>t.url?.includes("127.0.0.1:4173/build"));if(!tab)throw Error("Zoom tab missing");await chrome.tabs.setZoom(tab.id,2);return chrome.tabs.getZoom(tab.id);});
      assert.equal(factor,2);
      await page.waitForFunction(before=>innerWidth<=before.width/2+2,before);
      const after=await geometry(page);
      assert.ok(after.scrollWidth<=after.width+2,"200% zoom overflow");assert.ok(!after.headingOverflow,"200% heading overflow");
      await capture(page,"native-200percent-build");
      for(const path of ["/","/assessment","/business","/edge","/about","/contact","/privacy"]) {
        await page.goto("http://127.0.0.1:4173"+path);
        const g=await geometry(page);assert.ok(g.scrollWidth<=g.width+2,"Zoom overflow "+path);assert.ok(!g.headingOverflow,"Zoom clipped heading "+path);
        await capture(page,"native-200percent-"+(path.slice(1)||"home"));
      }
      return {factor,before,after,method:"Chromium extension chrome.tabs.setZoom, measured CSS viewport reflow"};
    } finally {await zoomContext.close();}
  });

} finally {
  await browser?.close();
  children.forEach(child=>child.kill("SIGTERM"));
  await writeFile("certification-evidence/report.json",JSON.stringify(report,null,2));
  const summary=["# Controlled-width browser certification","Source: "+report.source,"Target: "+report.target,"Passes: "+report.results.length,"Failures: "+report.failures.length,...report.failures.map(x=>"- "+x.name+": "+x.error)].join("\n");
  console.log(summary);
  if(process.env.GITHUB_STEP_SUMMARY) await writeFile(process.env.GITHUB_STEP_SUMMARY,summary+"\n",{flag:"a"});
}
if(report.failures.length) process.exitCode=1;
