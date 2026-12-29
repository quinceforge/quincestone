import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
const browser=await chromium.launch();
const origin="http://localhost:3419";
const rows=["drive","home","pet","travel","work"].map((collection,i)=>({
  collection, name:"Fixture "+collection,slug:collection,id:collection,
  variant_id:"variant-"+i,price_amount:1250,currency:"USD",sku:"test-"+i,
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
  let catalog=rows;
  await page.route("**/qa-image.png",route=>route.fulfill({contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64")}));
  await page.route("https://certification.invalid/**",route=>route.fulfill({json:catalog,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*"}}));
  await page.route("**/api/commerce-checkout",route=>{
    payload=route.request().postDataJSON();
    return route.fulfill({status:409,json:{error:"Test rejection"}});
  });
  const check=async name=>{
    await page.screenshot({path:"shop-evidence/"+width+"-"+name+".png",fullPage:name!=="menu"});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+" overflow "+name);
  };
  await page.goto(origin);
  await page.getByText("Fixture drive",{exact:true}).waitFor();
  await check("storefront");
  await page.getByRole("button",{name:"Menu",exact:true}).click();
  const dialog=page.getByRole("dialog");
  assert((await dialog.boundingBox()).height>=770);
  await check("menu");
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
  for(const [key,val] of Object.entries({email:"qa@example.invalid",name:"Test",line1:"Fixture",city:"Test",country:"US"}))await page.locator("input[name="+key+"]").fill(val);
  await page.getByText("Continue to secure checkout").click();
  await page.getByText(/Your selection needs review/).first().waitFor();
  assert.deepEqual(payload.items,[{variantId:"variant-4",quantity:2}]);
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
  assert.equal(await page.locator(".tiles article").count(),0);
  catalog=[{...rows[0],media_id:"fixture",media_type:"image",asset_url:"/qa-image.png",alt_text:"Test image"}];
  await page.goto(origin);
  await page.locator(".hero img").waitFor();
  await page.locator(".hero img").evaluate(img=>img.decode());
  await check("media");
  await page.goto(origin+"/products/drive");
  await page.waitForURL(origin+"/product/drive");
  await page.getByText("Add to bag").waitFor();
  await page.goto(origin+"/bag?checkout=cancelled");
  await page.getByText(/Checkout cancelled/).first().waitFor();
  await page.getByRole("button",{name:"Remove",exact:true}).click();
  await page.getByText("Your bag is empty.").waitFor();
  assert.deepEqual(errors,[]);
  console.log("Verified",width);
  await page.close();
}
}finally{await browser.close();}
