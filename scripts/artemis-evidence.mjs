import assert from "node:assert/strict";
import { readFileSync, lstatSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
const target = "exact-source production builds on CI localhost; auth network fixture; no live submissions";
const checks = ["route /","route /platform","route /discover","route /build","route /operate","route /scale","route /edge","route /business","route /commerce","route /deal","route /about","route /security","route /privacy","route /terms","route /cookies","route /assessment","route /demo/experience","route /demo/operations","route /contact","route /outside-the-map","route /intelligence","route /knowledge","route /policies","route /workflows","route /escalations","route /integrations","route /qualification","route /operations","route /workflow-routing","route /industries","route /industries/roofing","route /industries/solar","route /industries/dental","route /industries/professional-services","route /process","route /apply","route /pricing","route /onboarding","route /product-discovery","navigation","decision states","assessment","Shop home contrast and overflow","Shop populated fixture journey","signup","normal-motion content visibility","contact client validation","Corporate JavaScript errors"];
const departmentWidths = [390,1440];
const shopScreenshotWidths = [320,390,1440];
const shopRoutePaths = ["/products","/discover","/featured","/new","/collections","/drive","/home","/pet","/travel","/work","/search","/compare","/bag","/checkout","/standard","/field-notes","/shipping","/returns","/support","/product/certification-unpublished","/order/certification-unverified"];
const shopInteractionChecks = ["search clear","collection clear","empty bag","navigation Escape/focus","legacy redirects","editorial assets","44px utility icons","live browser bag count","account all widths","footer responsive disclosure"];
const shopRouteScreenshots = ["products","travel","search","bag","compare","standard","support"];
const shopNavigationScreenshots = ["390-shop-mobile-menu.png","390-shop-footer-expanded.png","1440-shop-footer-directory.png","390-shop-fixture-product.png","390-shop-fixture-bag.png","1440-shop-fixture-product.png","1440-shop-fixture-bag.png"];
const expectedCheckCount = 387;
const fixtureDetail={catalog:"intercepted fixture only",currencyFilter:true,variantSelection:true,quantity:3,subtotalMinor:5400,checkoutRequests:2,retryIdempotency:true,serverRejectionPreserved:true,bagRemoval:true,providerTouched:false};
export function verify(report, sha) {
  assert.match(sha ?? "", /^[a-f0-9]{40}$/);
  assert.ok(report && typeof report === "object");
  assert.equal(report.source, sha, "Source mismatch");
  assert.equal(report.target, target, "Target mismatch");
  assert.ok(Array.isArray(report.failures) && report.failures.length === 0, "Failures or missing failure register");
  assert.ok(Array.isArray(report.results) && report.results.length > 0, "Missing results");
  const names = new Set();
  for (const result of report.results) {
    assert.ok(typeof result.name === "string" && result.name.trim() && !names.has(result.name), "Invalid or duplicate result");
    assert.equal(result.status, "PASS");
    assert.ok(result.detail !== null && typeof result.detail === "object" && !Array.isArray(result.detail) && Object.keys(result.detail).length > 0, "Missing check detail");
    if (result.name.endsWith(" Shop home contrast and overflow")) {
      const width = Number(result.name.split(" ")[0]);
      assert.deepEqual(result.detail.shopRoutes?.map(entry=>entry.path),shopRoutePaths,"Incomplete or unordered Shop route evidence");
      for (const entry of result.detail.shopRoutes) {
        assert.ok(typeof entry.heading === "string" && entry.heading.trim(),"Missing Shop heading evidence");
        assert.ok(Number.isFinite(entry.scrollWidth) && entry.scrollWidth<=width+2,"Shop route overflow evidence");
      }
      assert.deepEqual(result.detail.interactionChecks,shopInteractionChecks,"Incomplete Shop interaction evidence");
    }
    if(result.name.endsWith(" Shop populated fixture journey")) assert.deepEqual(result.detail,fixtureDetail,"Missing or incorrect populated Shop fixture evidence");
    names.add(result.name);
  }
  for (const width of [320,375,390,768,1024,1280,1440,1920]) {
    for (const check of checks) {
      assert.ok(names.has(width+" "+check), "Missing required check: "+width+" "+check);
    }
  }
  for (const width of departmentWidths) assert.ok(names.has(width+" Shop five department routes"), "Missing Shop department evidence: "+width);
  assert.ok(names.has("native browser zoom 200%"), "Missing zoom evidence");
  assert.equal(names.size, expectedCheckCount, "Unexpected check inventory");
  return names.size;
}
if (process.argv[2] === "--self-test") {
  const sha = "a".repeat(40);
  const results = [320,375,390,768,1024,1280,1440,1920].flatMap(width => checks.map(check=>({name:width+" "+check,status:"PASS",detail:check==="Shop home contrast and overflow"?{shopRoutes:shopRoutePaths.map(path=>({path,heading:"Fixture",scrollWidth:width})),interactionChecks:shopInteractionChecks}:check==="Shop populated fixture journey"?fixtureDetail:{fixture:true}})));
  for (const width of departmentWidths) results.push({name:width+" Shop five department routes",status:"PASS",detail:{fixture:true}});
  results.push({name:"native browser zoom 200%",status:"PASS",detail:{fixture:true}});
  const good = {source:sha,target,results,failures:[]};
  assert.throws(()=>verify({...good,target:"wrong"},sha));
  assert.throws(()=>verify({...good,results:[...results,{name:"extra",status:"PASS",detail:{}}]},sha));
  assert.throws(()=>verify({...good,results:results.map(({name,status})=>({name,status}))},sha));
  assert.throws(()=>verify({...good,results:results.map(r=>({...r,detail:{}}))},sha));
  assert.throws(()=>verify({...good,results:results.map(r=>({...r,detail:[]}))},sha));
  assert.equal(verify(good,sha),expectedCheckCount);
  assert.throws(()=>verify({...good,results:results.map(r=>r.name==="390 Shop populated fixture journey"?{...r,detail:{...fixtureDetail,providerTouched:true}}:r)},sha));
  assert.throws(()=>verify({...good,results:results.map(r=>r.name==="390 Shop home contrast and overflow"?{...r,detail:{...r.detail,shopRoutes:r.detail.shopRoutes.slice(1)}}:r)},sha));
  assert.throws(()=>verify({...good,results:results.map(r=>r.name==="390 Shop home contrast and overflow"?{...r,detail:{...r.detail,interactionChecks:[]}}:r)},sha));
  assert.throws(()=>verify({...good,results:results.filter(r=>r.name!=="390 Shop five department routes")},sha));
  assert.throws(()=>verify({...good,results:results.filter(r=>r.name!=="320 route /platform")},sha));
  for (const bad of [null,{}, {...good,source:"b".repeat(40)}, {...good,failures:[{name:"deliberate failure"}]}, {...good,results:[]}, {...good,results:results.slice(1)}, {...good,results:[...results,results[0]]}, {...good,results:[...results.slice(0,-1),{name:"native browser zoom 200%",status:"FAIL"}]}]) assert.throws(()=>verify(bad,sha));
  assert.throws(()=>verify(good,""));
  const root = mkdtempSync(join(tmpdir(),"artemis-manifest-"));
  try {
    const png = Buffer.from("89504e470d0a1a0a","hex");
    for (const width of [320,375,390,768,1024,1280,1440,1920]) {
      for (const check of checks.filter(c=>c.startsWith("route "))) {
        const slug = check.slice(7).replaceAll("/","-") || "home";
        writeFileSync(join(root,width+"-"+slug+".png"),png);
        if ([375,1440].includes(width)) writeFileSync(join(root,"axe-"+width+"-"+slug+".json"),"[]");
      }
      for (const suffix of ["edge-policy","business-authority","assessment-filled","signup-focus","commerce-normal-motion","contact-errors"]) writeFileSync(join(root,width+"-"+suffix+".png"),png);
      if(width>1100) writeFileSync(join(root,width+"-search-empty.png"),png);
    }
    for (const width of shopScreenshotWidths) writeFileSync(join(root,width+"-shop-home.png"),png);
    for (const width of departmentWidths) for (const slug of shopRouteScreenshots) writeFileSync(join(root,width+"-shop-"+slug+".png"),png);
    for (const name of shopNavigationScreenshots) writeFileSync(join(root,name),png);
    for (const slug of ["build","home","assessment","business","edge","about","contact","privacy"]) writeFileSync(join(root,"native-200percent-"+slug+".png"),png);
    const reportPath = join(root,"report.json");
    writeFileSync(reportPath,JSON.stringify(good));
    const run = (...args) => spawnSync(process.execPath,[process.argv[1],reportPath,...args],{env:{...process.env,CERTIFIED_SOURCE_SHA:sha},encoding:"utf8"});
    const generated = run();
    assert.equal(generated.status,0,generated.stderr);
    const verified = run("--verify-manifest");
    assert.equal(verified.status,0,verified.stderr);
    const missingShop = join(root,"390-shop-home.png");
    rmSync(missingShop);
    assert.equal(run("--verify-manifest").status,1);
    writeFileSync(missingShop,png);
    const artifact = join(root,"320-home.png");
    writeFileSync(artifact,Buffer.concat([png,Buffer.from("changed")]));
    assert.equal(run("--verify-manifest").status,1);
    writeFileSync(artifact,png);
    writeFileSync(join(root,"unexpected.txt"),"extra");
    assert.equal(run("--verify-manifest").status,1);
    rmSync(join(root,"unexpected.txt"));
    rmSync(artifact);
    assert.equal(run("--verify-manifest").status,1);
    writeFileSync(artifact,png);
    const manifestPath = join(root,"manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath,"utf8"));
    manifest.source = "b".repeat(40);
    writeFileSync(manifestPath,JSON.stringify(manifest));
    assert.equal(run("--verify-manifest").status,1);
  } finally { rmSync(root,{recursive:true,force:true}); }
  console.log("Artemis: report and manifest positive and negative assertions passed");
} else {
  const count = verify(JSON.parse(readFileSync(process.argv[2],"utf8")),process.env.CERTIFIED_SOURCE_SHA);
  const root = dirname(process.argv[2]);
  const required = [];
  for (const width of [320,375,390,768,1024,1280,1440,1920]) {
    for (const check of checks.filter(c=>c.startsWith("route "))) {
      const slug = check.slice(7).replaceAll("/","-") || "home";
      required.push(`${width}-${slug}.png`);
      if ([375,1440].includes(width)) required.push(`axe-${width}-${slug}.json`);
    }
    for (const suffix of ["edge-policy","business-authority","assessment-filled","signup-focus","commerce-normal-motion","contact-errors"]) required.push(`${width}-${suffix}.png`);
    if(width>1100) required.push(`${width}-search-empty.png`);
  }
  for (const width of shopScreenshotWidths) required.push(`${width}-shop-home.png`);
  for (const width of departmentWidths) for (const slug of shopRouteScreenshots) required.push(`${width}-shop-${slug}.png`);
  required.push(...shopNavigationScreenshots);
  for (const slug of ["build","home","assessment","business","edge","about","contact","privacy"]) required.push(`native-200percent-${slug}.png`);
  required.push("report.json");
  const manifestPath = join(root,"manifest.json");
  const verifying = process.argv[3] === "--verify-manifest";
  const expected = [...required, ...(verifying ? ["manifest.json"] : [])].sort();
  assert.deepEqual(readdirSync(root).sort(),expected,"Unexpected or missing evidence files");
  const artifacts = [];
  for (const name of required.sort()) {
    const path = join(root,name);
    const stat = lstatSync(path);
    assert.ok(stat.isFile() && stat.size>0, "Missing or invalid artifact: "+name);
    const bytes = readFileSync(path);
    artifacts.push({name,bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")});
    if(name === "report.json") continue;
    if(name.endsWith(".json")) assert.deepEqual(JSON.parse(bytes.toString("utf8")),[], "Accessibility evidence failed: "+name);
    else assert.equal(bytes.subarray(0,8).toString("hex"),"89504e470d0a1a0a","Invalid PNG: "+name);
  }
  const manifest = {version:1,source:process.env.CERTIFIED_SOURCE_SHA,target,artifacts};
  if(verifying) {
    assert.ok(lstatSync(manifestPath).isFile(),"Invalid manifest file");
    assert.deepEqual(JSON.parse(readFileSync(manifestPath,"utf8")),manifest,"Evidence manifest mismatch");
  } else writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});
  console.log("Artemis: verified "+required.length+" required supporting artifacts");
  console.log("Artemis: validated "+count+" passing checks for "+process.env.CERTIFIED_SOURCE_SHA);
}
