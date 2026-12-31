import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch();
const origin="http://localhost:3419";
const rows=["drive","home","pet","travel","work"].map((collection,i)=>({
  collection, name:"Fixture "+collection,slug:collection,id:collection,
  variant_id:"variant-"+i,price_amount:1250,currency:"USD",sku:i===4?"CJ-test":"test-"+i,
  specs:[{title:"Material",value:"Sample"}]
}));
await mkdir("shop-evidence",{recursive:true});
await writeFile("shop-evidence/source.txt",process.env.CERTIFIED_SOURCE_SHA);
try {
for(const width of [320,390,768,1024,1440]){
  const page=await browser.newPage({viewport:{width,height:780},isMobile:width<768,hasTouch:width<768});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  let payload;
  let checkoutState="conflict";
  let catalog=rows;
  await page.route("**/qa-image.png",route=>route.fulfill({contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64")}));
  await page.route("https://certification.invalid/**",route=>route.fulfill({json:catalog,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*"}}));
  await page.route("**/api/commerce-checkout",route=>{
    payload=route.request().postDataJSON();
    if(checkoutState==="delivery")return route.fulfill({status:409,json:{code:"delivery_review"}});
    if(checkoutState==="disabled")return route.fulfill({status:503,json:{code:"checkout_unavailable"}});
    if(checkoutState==="open")return route.fulfill({status:200,json:{checkoutUrl:"https://checkout.stripe.com/isolated-fixture"}});
    return route.fulfill({status:409,json:{error:"Test rejection"}});
  });
  const check=async name=>{
    if(name!=="menu")await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:"shop-evidence/"+width+"-"+name+".png",fullPage:name!=="menu"});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+" overflow "+name);
  };
  await page.goto(origin);
  await page.getByText("Fixture drive",{exact:true}).waitFor();
  assert.equal(await page.locator('main img[src^="/editorial/"]').count(),6);
  await page.locator('main img[src^="/editorial/"]').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
  await check("storefront");
  await page.getByRole("button",{name:"Menu",exact:true}).click();
  const dialog=page.getByRole("dialog");
  assert((await dialog.boundingBox()).height>=770);
  await dialog.locator("img").evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
  await check("menu");
  await dialog.locator("summary").filter({hasText:"Account"}).click();
  await dialog.getByText("Addresses").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"Menu",exact:true}).click();
  await dialog.getByText("Work",{exact:true}).click();
  await page.waitForURL(origin+"/work");
  await page.getByRole("heading",{name:"Work",exact:true}).waitFor();
  await page.getByText("Fixture work",{exact:true}).waitFor();
  assert.equal(await page.locator(".tiles article:visible").count(),1);
  await page.getByRole("button",{name:"Save Fixture work"}).click();
  await page.goto(origin+"/saved");
  await page.getByText("Fixture work",{exact:true}).click();
  await page.getByText("Add to bag").click();
  await page.getByText("Added to your bag.").waitFor();
  await check("product");
  await page.getByText("View bag").click();
  await page.waitForURL(origin+"/bag");
  await page.getByLabel("Quantity").selectOption({label:"2"});
  await page.getByText("Subtotal $25.00").waitFor();
  await check("bag");
  for(const [key,val] of Object.entries({email:"qa@example.invalid",name:"Test",line1:"Fixture",city:"Test",country:"US",state:"MA",postal_code:"2108"}))await page.locator("input[name="+key+"]").fill(val);
  await page.getByText("Continue to secure checkout").click();
  assert.equal(payload,undefined);
  await page.locator("input[name=postal_code]").fill("02108");
  await page.getByText("Continue to secure checkout").click();
  await page.getByText(/Your selection needs review/).first().waitFor();
  assert.deepEqual(payload.items,[{variantId:"variant-4",quantity:2}]);
  if(width===390){
    const attempt=payload.checkoutAttemptId;
    assert.equal(payload.shippingAddress.postal_code,"02108");
    checkoutState="delivery";
    await page.getByText("Continue to secure checkout").click();
    await page.getByText(/Your bag is saved/).first().waitFor();
    assert.equal(payload.checkoutAttemptId,attempt);
    await page.getByText("Subtotal $25.00").waitFor();
    checkoutState="disabled";
    await page.getByText("Continue to secure checkout").click();
    await page.getByText(/Checkout is temporarily unavailable/).waitFor();
    assert.equal(payload.checkoutAttemptId,attempt);
    await check("payment-unavailable");
    await page.route("https://checkout.stripe.com/isolated-fixture",route=>route.fulfill({status:200,contentType:"text/html",body:"Isolated checkout fixture"}));
    checkoutState="open";
    await page.getByText("Continue to secure checkout").click();
    await page.waitForURL("https://checkout.stripe.com/isolated-fixture");
    assert.equal(payload.checkoutAttemptId,attempt);
    await page.goto(origin+"/order/42?session_id=isolated-fixture");
    await page.getByText("Check your payment status.").waitFor();
    await check("payment-return");
    await page.goto(origin+"/bag");
    await page.getByText("Subtotal $25.00").waitFor();
  }
  await page.evaluate(()=>localStorage.setItem("qs-commerce-cart",'[{"variantId":"missing","quantity":1}]'));
  await page.reload();
  await page.getByText(/remove to continue/).waitFor();
  assert.equal(await page.locator("form").count(),0);
  await page.goto(origin+"/product/missing");
  await page.getByText("This product is not published.").waitFor();
  await page.goto(origin+"/compare");
  await page.getByLabel("Fixture drive").check();
  await page.getByText("Sample").waitFor();
  await check("compare");
  for(const path of ["products","search?q=drive","returns","shipping","support","standard","field-notes","order/test","checkout","home","pet","travel"]){
    await page.goto(origin+"/"+path,{waitUntil:"load"});
    await page.getByText("Loading products…").waitFor({state:"hidden"});
    await check(path.split(/[/?]/)[0]);
  }
  catalog=[];
  await page.goto(origin);
  await page.getByText("There are no products available right now.").waitFor();
  await check("empty");
  await page.getByText("Browse departments").click();
  await page.waitForURL(origin+"/#departments");
  assert(await page.locator("#departments h2").evaluate(el=>el.getBoundingClientRect().top>=0));
  if(width<761){
    await page.locator("footer summary").filter({hasText:"Help"}).click();
    await page.locator("footer").getByText("Shipping").waitFor();
  }
  assert.equal(await page.locator(".tiles article").count(),0);
  await page.goto(origin+"/travel");
  await page.getByText("Will it fit on board?").waitFor();
  await check("guide");
  await page.locator(".guidance .action").click();
  await page.waitForFunction(()=>document.querySelector("input[name=item]")?.value==="Compression backpack");
  catalog=[{...rows[0],media_id:"fixture",media_type:"image",asset_url:"/qa-image.png",alt_text:"Test image"}];
  await page.goto(origin);
  await page.locator(".tiles img").waitFor();
  await page.locator(".tiles img").evaluate(img=>img.decode());
  await check("media");
  await page.goto(origin+"/products/drive");
  await page.waitForURL(origin+"/product/drive");
  await page.getByText("Add to bag").waitFor();
  await page.getByText("Compare options →").click();
  await page.getByText("Sample").waitFor();
  await page.waitForURL(origin+"/compare?product=drive");
  await page.locator("table").getByText("Sample").waitFor();
  assert(await page.getByRole("checkbox",{name:"Fixture drive",exact:true}).isChecked());
  await page.goto(origin+"/bag?checkout=cancelled");
  await page.getByText(/Checkout cancelled/).first().waitFor();
  await page.getByRole("button",{name:"Remove",exact:true}).click();
  await page.getByText("Your bag is empty.").waitFor();
  await page.goto(origin);
  await page.locator("main").getByRole("link",{name:/Request a quote/}).first().click();
  await page.waitForURL(origin+"/sourcing");
  await page.locator("input[name=item]").fill("Sample");
  await page.locator("input[name=quantity]").fill("100");
  await page.locator("input[name=destination]").fill("Test city");
  await page.locator("input[name=name]").fill("Shop QA");
  await page.locator("input[name=email]").fill("qa@example.invalid");
  await page.locator("textarea").fill("Sample requirements");
  await check("sourcing");
  if(width===390){
    let sent=0, inserts=0;
    await page.route("**/rest/v1/contact_messages*",route=>{
      if(route.request().method()!=="POST")return route.fallback();
      const body=route.request().postDataJSON();
      assert(body.message.includes("Quantity: 100"));
      assert.equal(body.company_site,"");
      assert.match(body.id,/^[a-f0-9-]{36}$/);
      inserts++;
      return route.fulfill({status:201,body:"",headers:{"access-control-allow-origin":"*"}});
    });
    await page.route("**/rpc/submit_public_form*",route=>{
      if(route.request().method()!=="POST")return route.fallback();
      const data=route.request().postDataJSON();
      assert(data.payload.message.includes("Quantity: 100"));
      sent++;
      if(sent===2)return route.fulfill({status:404,json:{code:"PGRST202",message:"Missing function"},headers:{"access-control-allow-origin":"*"}});
      return route.fulfill({status:sent===1?400:200,body:sent===1?'{"message":"test"}':'"qa-reference"',headers:{"content-type":"application/json","access-control-allow-origin":"*"}});
    });
    await page.waitForTimeout(2700);
    await page.getByText("Send quote request").click();
    await page.getByText(/couldn’t confirm receipt/).waitFor();
    const draft=new URL(await page.getByText("Open email draft").getAttribute("href"));
    assert.equal(draft.protocol,"mailto:");
    assert(draft.searchParams.get("body").includes("Quantity: 100"));
    assert.equal(inserts,0);
    await check("quote-recovery");
    await page.getByText("Send quote request").click();
    await page.getByText("Request received").waitFor();
    assert.equal(inserts,1);
    await check("quote-reference");
    await page.goto(origin+"/sourcing");
    for(const [k,v] of Object.entries({item:"Sample",quantity:"100",destination:"Test city",name:"Shop QA",email:"qa@example.invalid"}))await page.locator("input[name="+k+"]").fill(v);
    await page.locator("textarea").fill("Sample requirements");
    await page.waitForTimeout(2700);
    await page.getByText("Send quote request").click();
    await page.getByText("Reference qa-reference").waitFor();
    assert.equal(inserts,1);
    await page.route("**/rest/v1/commerce_catalog*",async route=>{await new Promise(r=>setTimeout(r,12000));await route.abort().catch(()=>{});});
    await page.goto(origin);
    await page.locator("main").getByRole("link",{name:/Request a quote/}).waitFor();
    assert.equal(await page.getByText("Loading products…").count(),0);
    await page.getByText("Try again").waitFor({timeout:8500});
    await check("timeout");
  }
  await page.goto(origin+"/contact");
  await page.getByText("Send message").waitFor();
  await check("contact");
  assert.deepEqual(errors,[]);
  console.log("Verified",width);
  await page.close();
}
}finally{await browser.close();}
