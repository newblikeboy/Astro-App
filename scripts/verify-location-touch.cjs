const assert=require("node:assert/strict");
const fs=require("node:fs");
const {chromium,webkit,devices}=require("../web/node_modules/playwright");

const pickers=[
  {id:"birth",path:"/",input:"#birthplace",options:"#place-options button"},
  {id:"planets",path:"/planet-positions?date=2026-12-03&time=12:00&place_id=delhi",input:"#tool-city",options:"#tool-places [role=option]",url:true},
  {id:"panchang",path:"/panchang?date=2026-12-03&place_id=delhi",input:"#tool-city",options:"#tool-places [role=option]",url:true},
  {id:"bride",path:"/kundli-matching",input:".matching-place input",index:0,options:".matching-place-popup [role=option]"},
  {id:"groom",path:"/kundli-matching",input:".matching-place input",index:1,options:".matching-place-popup [role=option]"},
  {id:"vivah",path:"/vivah-muhurat?month=2026-12&place_id=delhi",input:"#vivah-city",options:"#vivah-places [role=option]",url:true},
];

/** chooseCity searches real trusted suggestions and verifies selection through touch, mouse or the existing keyboard control. */
async function chooseCity(page,picker,mode){
  const input=page.locator(picker.input).nth(picker.index||0);
  await input.focus();
  await input.fill("Darbhanga");
  const option=page.locator(picker.options).first();await option.waitFor();
  if(mode==="keyboard"){
    await input.press("ArrowDown");
    if(picker.id==="birth")await option.press("Enter");else await input.press("Enter");
  }else if(mode==="touch")await option.tap();else await option.click();
  try{
    await page.waitForFunction(({selector,index})=>document.querySelectorAll(selector)[index]?.value.includes("Darbhanga,"),{selector:picker.input,index:picker.index||0});
  }catch(error){
    throw new Error(`${picker.id}/${mode}: value=${await input.inputValue()}, expanded=${await input.getAttribute("aria-expanded")}, active=${await input.getAttribute("aria-activedescendant")}: ${error.message}`);
  }
  assert.equal(await page.locator(picker.options).count(),0,`${picker.id}: suggestions did not close`);
  if(picker.url)assert.equal(new URL(page.url()).searchParams.get("place_id"),"geonames-1273491");
  else if(["bride","groom"].includes(picker.id))assert.equal(await input.evaluate(node=>!!node.closest(".is-selected")),true);
}

/** verifyLocationTouch checks taps and focus-loss ordering without creating accounts, reports or other customer writes. */
async function verifyLocationTouch(){
  const origin=process.env.LOCATION_QA_URL||"http://127.0.0.1:5173";
  const engines=(process.env.LOCATION_QA_BROWSERS||"chromium").split(","),results=[],errors=[];
  fs.mkdirSync("tmp/location-qa",{recursive:true});
  for(const engine of engines){
    assert.ok(["chromium","webkit"].includes(engine));
    const browser=await (engine==="webkit"?webkit:chromium).launch({headless:true,...(engine==="chromium"?{executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"}:process.env.LOCATION_QA_WEBKIT_PATH?{executablePath:process.env.LOCATION_QA_WEBKIT_PATH}:{})});
    try{
      const context=await browser.newContext({...devices["iPhone 13"],reducedMotion:"reduce"});
      await context.addInitScript(()=>{
        localStorage.setItem("m4y-language","en");localStorage.setItem("m4y-analytics","no");
        window.forceLocationBlur=false;window.locationPresses=[];window.locationPointer="";
        document.addEventListener("pointerdown",event=>window.locationPointer=event.pointerType,true);
        document.addEventListener("mousedown",event=>{
          if(!event.target.closest('[role="option"]'))return;
          window.locationPresses.push({prevented:event.defaultPrevented,pointerType:window.locationPointer});
          // Reproduce a browser losing input focus before delivering a suggestion click.
          if(window.forceLocationBlur&&!event.defaultPrevented)document.activeElement?.blur();
        });
      });
      const page=await context.newPage();page.on("pageerror",error=>errors.push(`${engine}: ${error.message}`));
      await page.route("**/api/**",route=>route.request().method()==="GET"?route.fallback():route.abort());
      for(const picker of pickers){
        await page.goto(origin+picker.path);
        await chooseCity(page,picker,"touch");
        const presses=await page.evaluate(()=>window.locationPresses);
        assert.ok(presses.some(press=>press.pointerType==="touch"&&press.prevented),`${picker.id}: touch press did not retain input focus`);
        // Editing the city again must work with the early-blur regression enabled.
        await page.evaluate(()=>window.forceLocationBlur=true);
        await chooseCity(page,picker,"touch");
        await chooseCity(page,picker,"keyboard");
        if(!["bride","groom"].includes(picker.id)){
          await page.reload();
          await page.waitForFunction(selector=>document.querySelector(selector)?.value.includes("Darbhanga,"),picker.input);
        }
        const input=page.locator(picker.input).nth(picker.index||0);await input.fill("Darbhanga");await page.locator(picker.options).first().waitFor();
        await page.locator("main h1").first().tap();assert.equal(await page.locator(picker.options).count(),0,`${picker.id}: outside tap did not dismiss suggestions`);
        results.push({engine,picker:picker.id,touch:true,simulatedEarlyBlur:true,keyboard:true,outsideTap:true});
        console.log(`${engine}: ${picker.id} touch, repeat selection and keyboard passed`);
      }
      // Pointer cancellation during scrolling must not select a city.
      if(engine==="chromium"){
        await page.goto(origin+"/planet-positions?place_id=delhi&date=2026-12-03&time=12:00");
        const input=page.locator("#tool-city");await input.fill("pur");
        await page.locator("#tool-places [role=option]").first().waitFor();
        const list=page.locator("#tool-places"),bounds=await list.boundingBox();
        const cdp=await context.newCDPSession(page);const x=bounds.x+bounds.width/2,y=bounds.y+Math.min(bounds.height-12,170);
        await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
        for(let step=1;step<=8;step++)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x,y:y-step*14}]});
        await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
        assert.equal(new URL(page.url()).searchParams.get("place_id"),"delhi","scrolling selected a city");
        assert.equal(await input.getAttribute("aria-expanded"),"true");
        assert.ok(await list.evaluate(node=>node.scrollTop)>0,"native touch scrolling was blocked");
        await cdp.detach();
      }
      // Demonstrate that the regression is detected if the shared focus guard is absent.
      const regression=await context.newPage();
      await regression.route("**/api/**",route=>route.request().method()==="GET"?route.fallback():route.abort());
      await regression.route("**/src/location-interaction.ts*",route=>route.fulfill({contentType:"application/javascript",body:"export function keepLocationInputFocus() {}"}));
      await regression.goto(origin);
      await regression.evaluate(()=>window.forceLocationBlur=true);
      await regression.locator("#birthplace").fill("Darbhanga");
      await regression.locator("#place-options button").first().tap();
      assert.equal(await regression.locator("#birthplace").inputValue(),"Darbhanga","the early-blur regression control unexpectedly selected a city");
      await regression.close();
      await context.close();
      const desktop=await browser.newContext({viewport:{width:1440,height:950}}),mouse=await desktop.newPage();
      await desktop.addInitScript(()=>{localStorage.setItem("m4y-language","en");localStorage.setItem("m4y-analytics","no");});
      await mouse.route("**/api/**",route=>route.request().method()==="GET"?route.fallback():route.abort());
      for(const picker of pickers){await mouse.goto(origin+picker.path);await chooseCity(mouse,picker,"mouse");}
      await desktop.close();
    }finally{await browser.close();}
  }
  assert.deepEqual(errors,[]);
  const result={engines,mobileViews:results.length,desktopViews:engines.length*pickers.length,simulatedBlurControlFailsWithoutGuard:true,nativeTouchScroll:engines.includes("chromium"),results,errors};
  fs.writeFileSync("tmp/location-qa/validation.json",JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}

verifyLocationTouch().catch(error=>{console.error(error);process.exitCode=1;});
