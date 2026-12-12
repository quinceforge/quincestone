import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const checks = ["route /","route /platform","route /discover","route /build","route /operate","route /scale","route /edge","route /business","route /commerce","route /about","route /security","route /privacy","route /terms","route /cookies","route /assessment","route /demo/experience","route /demo/operations","route /contact","route /outside-the-map","route /intelligence","route /knowledge","route /policies","route /workflows","route /escalations","route /integrations","route /qualification","route /operations","route /workflow-routing","route /industries","route /industries/roofing","route /industries/solar","route /industries/dental","route /industries/professional-services","route /process","route /apply","route /pricing","route /onboarding","route /product-discovery","navigation","decision states","assessment","signup","normal-motion content visibility","contact client validation","Corporate JavaScript errors"];
export function verify(report, sha) {
  assert.match(sha ?? "", /^[a-f0-9]{40}$/);
  assert.ok(report && typeof report === "object");
  assert.equal(report.source, sha, "Source mismatch");
  assert.ok(Array.isArray(report.failures) && report.failures.length === 0, "Failures or missing failure register");
  assert.ok(Array.isArray(report.results) && report.results.length > 0, "Missing results");
  const names = new Set();
  for (const result of report.results) {
    assert.ok(typeof result.name === "string" && result.name.trim() && !names.has(result.name), "Invalid or duplicate result");
    assert.equal(result.status, "PASS");
    names.add(result.name);
  }
  for (const width of [320,375,390,768,1024,1280,1440,1920]) {
    for (const check of checks) {
      assert.ok(names.has(width+" "+check), "Missing required check: "+width+" "+check);
    }
  }
  assert.ok(names.has("native browser zoom 200%"), "Missing zoom evidence");
  return names.size;
}
if (process.argv[2] === "--self-test") {
  const sha = "a".repeat(40);
  const results = [320,375,390,768,1024,1280,1440,1920].flatMap(width => checks.map(check=>({name:width+" "+check,status:"PASS"})));
  results.push({name:"native browser zoom 200%",status:"PASS"});
  const good = {source:sha,results,failures:[]};
  assert.equal(verify(good,sha),361);
  assert.throws(()=>verify({...good,results:results.filter(r=>r.name!=="320 route /platform")},sha));
  for (const bad of [null,{}, {...good,source:"b".repeat(40)}, {...good,failures:[{name:"deliberate failure"}]}, {...good,results:[]}, {...good,results:results.slice(1)}, {...good,results:[...results,results[0]]}, {...good,results:[...results.slice(0,-1),{name:"native browser zoom 200%",status:"FAIL"}]}]) assert.throws(()=>verify(bad,sha));
  assert.throws(()=>verify(good,""));
  console.log("Artemis: positive and ten negative assertions passed");
} else {
  const count = verify(JSON.parse(readFileSync(process.argv[2],"utf8")),process.env.CERTIFIED_SOURCE_SHA);
  console.log("Artemis: validated "+count+" passing checks for "+process.env.CERTIFIED_SOURCE_SHA);
}
