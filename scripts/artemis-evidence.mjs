import assert from "node:assert/strict";
import { readFileSync, lstatSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
const target = "exact-source production builds on CI localhost; auth network fixture; no live submissions";
const checks = ["route /","route /platform","route /discover","route /build","route /operate","route /scale","route /edge","route /business","route /commerce","route /deal","route /opportunities","route /research","route /careers","route /about","route /security","route /privacy","route /terms","route /cookies","route /assessment","route /demo/experience","route /demo/operations","route /contact","route /outside-the-map","route /intelligence","route /knowledge","route /policies","route /workflows","route /escalations","route /integrations","route /qualification","route /operations","route /workflow-routing","route /industries","route /industries/roofing","route /industries/solar","route /industries/dental","route /industries/professional-services","route /process","route /apply","route /pricing","route /onboarding","route /product-discovery","navigation","decision states","assessment","signup","normal-motion content visibility","contact client validation","Corporate conversion navigation","Corporate JavaScript errors"];
const conversionFlags = ["platform","industry","pricing","discovery","shopDestination","proposal","sourcing","partnership","onboardingFallback","demoNavigation","keyboardTabs"];
function verifyConversion(detail, width) {
  for (const field of conversionFlags) assert.equal(detail[field],true,"Missing conversion evidence: "+field);
  assert.equal(detail.liveSubmission,false,"Unexpected live submission");
  for (const path of ["/business","/contact","/demo/experience","/product-discovery",...([320,375,390,1440].includes(width)?["/demo/run"]:[])]) {
    const box=detail.firstFold?.[path];
    assert.ok(box && [box.top,box.bottom,box.viewport].every(Number.isFinite) && box.top>=0 && box.bottom>box.top && box.viewport>0,"Invalid conversion geometry: "+path);
    if ([320,375,390,1440].includes(width)) assert.ok(path==="/contact"?box.top<box.viewport:box.bottom<=box.viewport,"Conversion below first viewport: "+path);
  }
}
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
    const conversion = result.name.match(/^(\d+) Corporate conversion navigation$/);
    if (conversion) verifyConversion(result.detail,Number(conversion[1]));
    names.add(result.name);
  }
  for (const width of [320,375,390,768,1024,1280,1440,1920]) {
    for (const check of checks) {
      assert.ok(names.has(width+" "+check), "Missing required check: "+width+" "+check);
    }
  }
  assert.ok(names.has("native browser zoom 200%"), "Missing zoom evidence");
  assert.equal(names.size, 401, "Unexpected check inventory");
  return names.size;
}
if (process.argv[2] === "--self-test") {
  const sha = "a".repeat(40);
  const conversionFixture = {...Object.fromEntries(conversionFlags.map(field=>[field,true])),liveSubmission:false,firstFold:Object.fromEntries(["/business","/contact","/demo/experience","/demo/run","/product-discovery"].map(path=>[path,{top:100,bottom:200,viewport:812}]))};
  const results = [320,375,390,768,1024,1280,1440,1920].flatMap(width => checks.map(check=>({name:width+" "+check,status:"PASS",detail:check==="Corporate conversion navigation"?conversionFixture:{fixture:true}})));
  results.push({name:"native browser zoom 200%",status:"PASS",detail:{fixture:true}});
  const good = {source:sha,target,results,failures:[]};
  assert.throws(()=>verify({...good,target:"wrong"},sha));
  assert.throws(()=>verify({...good,results:[...results,{name:"extra",status:"PASS",detail:{}}]},sha));
  assert.throws(()=>verify({...good,results:results.map(({name,status})=>({name,status}))},sha));
  assert.throws(()=>verify({...good,results:results.map(r=>({...r,detail:{}}))},sha));
  assert.throws(()=>verify({...good,results:results.map(r=>({...r,detail:[]}))},sha));
  assert.equal(verify(good,sha),401);
  for (const replacement of [{...conversionFixture,sourcing:false},{...conversionFixture,liveSubmission:true},{...conversionFixture,firstFold:{...conversionFixture.firstFold,"/product-discovery":{top:800,bottom:860,viewport:812}}}]) assert.throws(()=>verify({...good,results:results.map(r=>r.name==="320 Corporate conversion navigation"?{...r,detail:replacement}:r)},sha));
  assert.throws(()=>verify({...good,results:results.filter(r=>r.name!=="320 route /platform")},sha));
  assert.throws(()=>verify({...good,results:results.filter(r=>r.name!=="375 Corporate conversion navigation")},sha));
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
      for (const suffix of ["edge-policy","business-authority","assessment-filled","signup-focus","commerce-normal-motion","contact-errors","conversion-assessment"]) writeFileSync(join(root,width+"-"+suffix+".png"),png);
      if(width>1100) writeFileSync(join(root,width+"-search-empty.png"),png);
    }
    for (const slug of ["build","home","assessment","business","edge","about","contact","privacy"]) writeFileSync(join(root,"native-200percent-"+slug+".png"),png);
    const reportPath = join(root,"report.json");
    writeFileSync(reportPath,JSON.stringify(good));
    const run = (...args) => spawnSync(process.execPath,[process.argv[1],reportPath,...args],{env:{...process.env,CERTIFIED_SOURCE_SHA:sha},encoding:"utf8"});
    const generated = run();
    assert.equal(generated.status,0,generated.stderr);
    const verified = run("--verify-manifest");
    assert.equal(verified.status,0,verified.stderr);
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
  console.log("Artemis: report and manifest positive tests and twenty-three negative assertions passed");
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
    for (const suffix of ["edge-policy","business-authority","assessment-filled","signup-focus","commerce-normal-motion","contact-errors","conversion-assessment"]) required.push(`${width}-${suffix}.png`);
    if(width>1100) required.push(`${width}-search-empty.png`);
  }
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
