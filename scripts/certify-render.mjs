import { mkdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const AXE_PATH="/tmp/qs-browser/node_modules/axe-core/axe.min.js";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE);
await mkdir("certification-evidence", { recursive: true });
const report = { source: process.env.CERTIFIED_SOURCE_SHA, target: "exact-source production builds on CI localhost; auth network fixture; no live submissions", results: [], failures: [] };
const children = [
  spawn("pnpm", ["--filter", "@quincestone/web", "exec", "vite", "preview", "--host", "127.0.0.1", "--port", "4173"], { stdio: "inherit" }),
  spawn("pnpm", ["--filter", "@quincestone/app", "exec", "next", "start", "--hostname", "127.0.0.1", "--port", "4174"], { stdio: "inherit" }),
];
let browser;
async function isolate(context) {
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    return ["http://127.0.0.1:4173","http://127.0.0.1:4174"].includes(url.origin) ? route.continue() : route.abort();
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
try {
  await Promise.all([ready("http://127.0.0.1:4173"),ready("http://127.0.0.1:4174/sign-up")]);
  browser=await chromium.launch();
  for (const [width,height] of [[320,812],[375,812],[390,844],[768,1024],[1024,768],[1280,900],[1440,900],[1920,1080]]) {
    const context=await browser.newContext({ viewport: {width,height}, reducedMotion:"reduce", serviceWorkers:"block" });
    // Deny external requests: this suite never creates accounts or submits production data.
    await isolate(context);
    await context.addInitScript(() => {
      const metrics = { lcpMs: null, cls: 0, supported: [] };
      window.__qsLabVitals = metrics;
      for (const type of ["largest-contentful-paint", "layout-shift"]) {
        if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
        metrics.supported.push(type);
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (type === "largest-contentful-paint") metrics.lcpMs = entry.startTime;
            else if (!entry.hadRecentInput) metrics.cls += entry.value;
          }
        }).observe({ type, buffered: true });
      }
    });
    const page=await context.newPage();
    const errors=[]; page.on("pageerror",error=>errors.push(error.message));
    for(const path of ["/","/platform","/discover","/build","/operate","/scale","/edge","/business","/commerce","/deal","/opportunities","/research","/careers","/about","/security","/privacy","/terms","/cookies","/assessment","/demo/experience","/demo/operations","/contact","/outside-the-map","/intelligence","/knowledge","/policies","/workflows","/escalations","/integrations","/qualification","/operations","/workflow-routing","/industries","/industries/roofing","/industries/solar","/industries/dental","/industries/professional-services","/process","/apply","/pricing","/onboarding","/product-discovery"]) {
      await record(width+" route "+path,async()=>{
        await page.goto("http://127.0.0.1:4173"+path);
        await page.locator("h1").first().waitFor();
        await page.evaluate(()=>document.fonts.ready);
        const conceptPath={"/":"institutional-motion.webp","/business":"business-workspace.webp"}[path];
        if(conceptPath){
          const image=page.locator('img[src="/experience/'+conceptPath+'"]').first();
          await image.evaluate(async img=>{await img.decode();});
          assert.deepEqual(await image.evaluate(img=>[img.naturalWidth,img.naturalHeight]),[1672,941],"Concept image dimensions incorrect");
          const asset=await page.request.get("http://127.0.0.1:4173/experience/"+conceptPath);
          assert.ok(asset.ok()&&asset.headers()["content-type"]?.includes("image/webp"),"Concept image not served");
          assert.ok((await asset.body()).length<100*1024,"Concept image exceeds budget");
        }
        if(path==="/"){
          const productImages=page.locator(".qs015-product-photo img");
          assert.equal(await productImages.count(),3,"Product artwork missing");
          for(const image of await productImages.all()){
            await image.evaluate(async img=>{await img.decode();});
            assert.ok(await image.evaluate(img=>img.complete&&img.naturalWidth>0),"Product artwork failed to decode");
          }
        }
        await capture(page,width+"-"+(path.slice(1).replaceAll("/","-")||"home"));
        const meta=await page.evaluate(()=>({robots:document.querySelector('meta[name="robots"]')?.content,canonical:document.querySelector('link[rel="canonical"]')?.getAttribute("href")}));
        const nonIndex=["/outside-the-map","/pricing","/onboarding","/demo/experience","/demo/operations"].includes(path);
        assert.ok(nonIndex ? meta.robots?.startsWith("noindex") : meta.robots?.startsWith("index"), "Wrong robots state "+JSON.stringify(meta));
        assert.equal(meta.canonical,"https://www.quincestone.com"+(path==="/outside-the-map"?"/":path));
        const imagePath={"/edge":"edge-precision.webp","/deal":"deals-structured.webp","/opportunities":"opportunities-horizon.webp","/assessment":"assessment-clarity.webp"}[path];
        if(imagePath){
          const hero=page.locator(path==="/assessment"?".edge-assessment--intro":".detail-hero");
          assert.ok((await hero.evaluate(el=>getComputedStyle(el).backgroundImage)).includes(imagePath),"Approved background missing");
          const asset=await page.request.get("http://127.0.0.1:4173/experience/"+imagePath);
          assert.ok(asset.ok()&&asset.headers()["content-type"]?.includes("image/"),"Approved asset not served");
        }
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
          if(link.text==="Get started") assert.equal(link.href,"/assessment","Invalid Corporate CTA");
          assert.notEqual(link.text,"Create account","Corporate registration prompt");
          if(link.text==="Client sign in") assert.ok(link.href.startsWith("https://app.quincestone.com/sign-in"),"Invalid sign-in CTA");
          if(/Start.*assessment/i.test(link.text)) assert.equal(link.href,"/assessment","Invalid assessment CTA");
          assert.ok(!/^javascript:/i.test(link.href),"Unsafe link");
        }
        const editorialQuality=await page.evaluate(()=>{
          const brokenWords=[];
          for(const heading of document.querySelectorAll(".detail-rule h2,.p6-page h1")){
            const walker=document.createTreeWalker(heading,NodeFilter.SHOW_TEXT);
            while(walker.nextNode()){
              const node=walker.currentNode;
              for(const word of node.textContent.matchAll(/\S+/g)){
                const range=document.createRange();
                range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);
                const rows=new Set([...range.getClientRects()].filter(r=>r.width>0).map(r=>Math.round(r.top)));
                if(rows.size>1)brokenWords.push(word[0]);
              }
            }
          }
          const cards=[...document.querySelectorAll(".corporate-content-card")];
          const rows=cards.reduce((acc,card)=>{
            const top=Math.round(card.getBoundingClientRect().top);
            acc[top]=(acc[top]||0)+1;return acc;
          },{});
          return {brokenWords,cardMinimums:cards.map(card=>getComputedStyle(card).minHeight),cardRows:Object.values(rows)};
        });
        assert.deepEqual(editorialQuality.brokenWords,[],"Editorial heading splits words");
        assert.ok(editorialQuality.cardMinimums.every(value=>value==="0px"),"Generic content cards have forced empty height");
        if(path==="/platform")assert.deepEqual(editorialQuality.cardRows,width<=640?[1,1,1,1]:[2,2],"Platform card grid has an orphan");
        if (["/discover","/build","/operate","/scale"].includes(path)) {
          const sequence = await page.locator(".pillar-flow > div").evaluateAll(items => items.map(item => {
            const label = item.querySelector("strong").getBoundingClientRect();
            const cell = item.getBoundingClientRect();
            return { bottomInset: Math.round(cell.bottom - label.bottom), column: getComputedStyle(item.querySelector("strong")).gridColumnStart };
          }));
          assert.equal(sequence.length, 4, "Operating sequence missing a step");
          assert.ok(sequence.every(item => item.column === "1"), "Operating sequence label escaped its column");
          assert.ok(Math.max(...sequence.map(item=>item.bottomInset))-Math.min(...sequence.map(item=>item.bottomInset)) <= 2, "Operating sequence labels are not aligned");
        }
        const labVitals=await page.evaluate(()=>({ ...window.__qsLabVitals, environment:"unthrottled CI localhost; diagnostic only; no field INP" }));
        return {...g,editorialQuality,labVitals};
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
        assert.ok(await page.locator("#mobile-panel a").first().evaluate(el=>document.activeElement===el));
        await page.getByRole("button",{name:"Close menu",exact:true}).click();
        assert.equal(await menu.getAttribute("aria-expanded"),"false");
        await menu.click(); await page.keyboard.press("Escape");
        assert.ok(await menu.evaluate(el=>document.activeElement===el));
        assert.notEqual(await page.evaluate(()=>document.body.style.overflow),"hidden");
        assert.equal(await menu.getAttribute("aria-expanded"),"false");
        await menu.click(); await page.locator("#mobile-panel").getByRole("button",{name:"Solutions"}).click();
        await page.locator("#mobile-panel").getByRole("link",{name:"Edge",exact:true}).click();
        assert.equal(new URL(page.url()).pathname,"/edge");
        assert.equal(await page.locator(".marketing-menu").getAttribute("aria-expanded"),"false");
      } else {
        await page.getByRole("button",{name:"Platform",exact:true}).click();
        await page.locator(".marketing-nav").getByRole("link",{name:/Discover/}).click();
        assert.equal(new URL(page.url()).pathname,"/discover");
        await page.getByRole("button",{name:"Search",exact:true}).click();
        await page.locator("#site-search").fill("Edge");
        assert.ok(await page.locator("#corporate-search").getByRole("link",{name:/^Edge /}).isVisible());
        await page.locator("#site-search").fill("zzznodestination");
        assert.ok(await page.getByRole("status").isVisible());
        await capture(page,width+"-search-empty");
        await page.keyboard.press("Escape");
        assert.equal(await page.locator("#corporate-search").count(),0);
      }
      await page.locator("footer").scrollIntoViewIfNeeded();
      if(width<=640) await page.locator(".corporate-footer__nav--mobile summary").filter({hasText:"Platform"}).click();
      await page.locator("footer").getByRole("link",{name:"Platform",exact:true}).click();
      assert.equal(await page.evaluate(()=>scrollY),0);
      return {wordmark:svg,menu:"open/close/Escape/route checked where available",scrollReset:0};
    });
    await record(width+" decision states",async()=>{
      await page.goto("http://127.0.0.1:4173/edge");
      await page.getByRole("tab",{name:/Facts/}).focus();
      await page.keyboard.press("ArrowRight");await page.keyboard.press("ArrowRight");
      assert.equal(await page.getByRole("tab",{name:/Policy/}).getAttribute("aria-selected"),"true");
      for(const root of [".edge-layer-tabs"]){
        assert.equal(await page.locator(root).locator('[role="tab"][tabindex="0"]').count(),1,"Expected one keyboard tab stop");
        const selected=page.locator(root).locator('[aria-selected="true"]');
        const panel=page.getByRole("tabpanel");
        assert.equal(await panel.getAttribute("aria-labelledby"),await selected.getAttribute("id"));
        assert.equal(await panel.getAttribute("id"),await selected.getAttribute("aria-controls"));
      }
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
      return {edge:"human review",business:"human review",commerce:"Learning"};
    });
    await record(width+" assessment",async()=>{
      await page.goto("http://127.0.0.1:4173/assessment");
      const background=await page.locator(".edge-assessment").evaluate(el=>getComputedStyle(el).backgroundColor);
      assert.equal(background,"rgb(7, 9, 8)");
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
    await record(width+" signup",async()=>{
      await page.goto("http://127.0.0.1:4174/sign-up");
      await page.getByRole("heading",{name:"Start with Quincestone",exact:true}).waitFor();
      assert.equal(await page.locator("input").count(),3);
      const bg=await page.locator(".qs-entry-signup").evaluate(el=>getComputedStyle(el).backgroundColor);
      assert.equal(bg,"rgb(7, 9, 8)");
      await page.getByLabel("Work email",{exact:true}).focus();
      const focus=await page.getByLabel("Work email",{exact:true}).evaluate(el=>({focused:document.activeElement===el,shadow:getComputedStyle(el).boxShadow}));
      assert.ok(focus.focused); assert.notEqual(focus.shadow,"none");
      assert.ok((await page.getByRole("link",{name:"Sign in",exact:true}).getAttribute("href")).startsWith("/sign-in?next="));
      await capture(page,width+"-signup-focus");
      const g=await geometry(page); assert.equal(g.width,width); assert.ok(g.scrollWidth<=width+2,"Signup horizontal overflow");
      return { ...g,background:bg,inputs:3,focus,submitted:false };
    });
    await record(width+" normal-motion content visibility",async()=>{
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.goto("http://127.0.0.1:4173/");
      const hidden=await page.locator(".qs-reveal").evaluateAll(nodes=>nodes.filter(el=>getComputedStyle(el).opacity!=="1"||getComputedStyle(el).visibility==="hidden").map(el=>el.className));
      assert.deepEqual(hidden,[],"Editorial content hidden without reduced motion");
      await page.locator("#gateway-commerce").scrollIntoViewIfNeeded();
      assert.ok(await page.getByRole("heading",{name:"Better access to products and possibilities."}).isVisible());
      assert.ok(await page.getByRole("link",{name:/Visit the Shop/}).first().isVisible());
      await capture(page,width+"-commerce-normal-motion");
      await page.emulateMedia({reducedMotion:"reduce"});
      assert.ok(await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches));
      assert.equal(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==="running").length),0);
      return {allEditorialContentVisible:true,reducedMotionRespected:true};
    });
    await record(width+" contact client validation",async()=>{
      await page.goto("http://127.0.0.1:4173/contact");
      assert.ok(await page.getByRole("button",{name:"Send enquiry",exact:true}).isDisabled(),"Missing verification must prevent submission");
      await page.locator("form.lead-form").dispatchEvent("submit");
      await page.getByRole("alert").first().waitFor();
      assert.equal(await page.getByRole("alert").count(),3);
      assert.equal(await page.locator('[aria-invalid="true"]').count(),3);
      await capture(page,width+"-contact-errors");
      return {blankSubmissionBlocked:true,associatedErrors:3,liveSubmission:false};
    });
    await record(width+" Corporate conversion navigation",async()=>{
      const base="http://127.0.0.1:4173";
      await page.goto(base+"/platform");
      await page.locator(".qs043-directory").getByRole("link",{name:/Build/}).click();
      assert.equal(new URL(page.url()).pathname,"/build");
      await page.locator(".qs043-editorial-next").getByRole("link",{name:"Request an implementation review"}).click();
      assert.equal(new URL(page.url()).pathname,"/apply");
      assert.ok(await page.getByRole("button",{name:"Send for implementation review"}).isDisabled());
      await page.getByRole("link",{name:/Not sure about your requirements/}).click();
      assert.equal(new URL(page.url()).pathname,"/assessment");
      await page.goto(base+"/industries");
      await page.locator(".qs043-directory").getByRole("link",{name:/Dental/}).click();
      assert.equal(new URL(page.url()).pathname,"/industries/dental");
      await page.locator(".qs043-editorial-next").getByRole("link",{name:"Discuss your business needs"}).click();
      assert.equal(new URL(page.url()).pathname,"/assessment");
      await page.goto(base+"/pricing");
      await page.getByRole("link",{name:"Request an implementation review"}).click();
      assert.equal(new URL(page.url()).pathname,"/apply");
      const locations={};
      for(const [path,selector] of [["/business",".business-hero .actions .button"],["/contact",".lead-form input[name=name]"],["/demo/experience","#demo-message"]]){
        await page.goto(base+path);
        const target=page.locator(selector).first();
        await target.waitFor({state:"visible"});
        const box=await target.boundingBox();
        locations[path]={top:Math.round(box.y),bottom:Math.round(box.y+box.height),viewport:height};
      }
      if([320,375,390,1440].includes(width)){
        assert.ok(locations["/business"].bottom<=height,"Business CTA below initial viewport");
        assert.ok(locations["/contact"].top<height,"Contact form starts below initial viewport");
        assert.ok(locations["/demo/experience"].bottom<=height,"Demo input is not fully visible in initial viewport");
        const runButton=await page.getByRole("button",{name:/Run Quincestone/}).boundingBox();
        assert.ok(runButton&&runButton.y+runButton.height<=height,"Demo run action below initial viewport");
        locations["/demo/run"]={top:Math.round(runButton.y),bottom:Math.round(runButton.y+runButton.height),viewport:height};
        assert.equal(await page.locator("#demo-message").getAttribute("aria-describedby"),"demo-safety");
        assert.match(await page.locator("#demo-safety").textContent(),/Never enter real customer or confidential information/);
      }
      await page.goto(base+"/commerce");
      assert.equal(await page.getByRole("link",{name:"Enter Quincestone Shop"}).first().getAttribute("href"),"https://shop.quincestone.com");
      const commerceTabs=page.getByRole("tablist",{name:"Commerce process"});
      await commerceTabs.getByRole("tab").first().focus();
      await page.keyboard.press("End");
      assert.equal(await commerceTabs.getByRole("tab",{name:/Learning/}).getAttribute("aria-selected"),"true");
      await page.goto(base+"/deal");
      await page.getByRole("link",{name:"Discuss a commercial opportunity"}).click();
      assert.equal(new URL(page.url()).searchParams.get("topic"),"proposal");
      assert.equal(await page.getByLabel("Reason").inputValue(),"discuss-implementation");
      await page.getByRole("heading",{name:"Commercial proposal"}).waitFor({state:"visible"});
      await page.goto(base+"/opportunities");
      for(const [label,topic,title] of [["Discuss product sourcing","sourcing","Product sourcing enquiry"],["Discuss a partnership","partnership","Partnership enquiry"]]){
        await page.getByRole("link",{name:new RegExp(label)}).click();
        assert.equal(new URL(page.url()).searchParams.get("topic"),topic);
        await page.getByRole("heading",{name:title}).waitFor({state:"visible"});
        assert.ok(await page.getByRole("button",{name:"Send enquiry"}).isDisabled());
        await page.goto(base+"/opportunities");
      }
      await page.goto(base+"/onboarding");
      await page.getByRole("link",{name:"Return to pricing"}).click();
      assert.equal(new URL(page.url()).pathname,"/pricing");
      await page.goto(base+"/demo/experience");
      await page.getByRole("link",{name:"Open operations desk"}).click();
      assert.equal(new URL(page.url()).pathname,"/demo/operations");
      await page.getByRole("heading",{name:"No runtime traces yet."}).waitFor({state:"visible"});
      await page.getByRole("link",{name:"Start an assessment"}).click();
      assert.equal(new URL(page.url()).pathname,"/assessment");
      await page.goto(base+"/product-discovery");
      const firstChoice=page.getByRole("button",{name:/More qualified enquiries/});
      const choiceBounds=await firstChoice.boundingBox();
      if([320,375,390,1440].includes(width)) assert.ok(choiceBounds&&choiceBounds.y+choiceBounds.height<=height,"Discovery first choice below initial viewport");
      locations["/product-discovery"]={top:Math.round(choiceBounds.y),bottom:Math.round(choiceBounds.y+choiceBounds.height),viewport:height};
      for(const option of ["A clearer buying journey","Checkout or transaction","High-risk decisions"]){
        await page.getByRole("button",{name:new RegExp(option)}).click();
      }
      await page.getByRole("link",{name:"Turn this into an assessment"}).click();
      assert.equal(new URL(page.url()).pathname,"/assessment");
      await capture(page,width+"-conversion-assessment");
      return {platform:true,industry:true,pricing:true,discovery:true,shopDestination:true,proposal:true,sourcing:true,partnership:true,onboardingFallback:true,demoNavigation:true,keyboardTabs:true,firstFold:locations,liveSubmission:false};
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
