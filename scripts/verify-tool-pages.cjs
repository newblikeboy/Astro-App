const assert=require("node:assert/strict");
const fs=require("node:fs");
const {chromium}=require("../web/node_modules/playwright");
const AxeBuilder=require("../web/node_modules/@axe-core/playwright").default;

const toolPages=[
  {id:"panchang",path:"/panchang",api:"/panchang?place_id=delhi&date=2026-12-03&sunrise=upper-limb",selector:".tool-limb-card",group:"daily"},
  {id:"timings",path:"/daily-timings",selector:".tool-period-list li",group:"daily"},
  {id:"choghadiya",path:"/choghadiya",selector:".tool-period-list li",group:"daily"},
  {id:"hora",path:"/hora",selector:".tool-period-list li",group:"daily"},
  {id:"positions",path:"/planet-positions",api:"/sky/positions?place_id=delhi&date=2026-12-03&time=12%3A00",selector:".tool-planet-table tbody tr",group:"planets"},
  {id:"transits",path:"/planet-transits",api:"/sky/transits?place_id=delhi&year=2026",selector:".tool-month li",group:"planets"},
  {id:"combustion",path:"/planet-combustion",api:"/sky/combustion?place_id=delhi&year=2026",selector:".tool-month li",group:"planets"},
  {id:"retrograde",path:"/planet-retrograde",selector:".tool-month li",group:"planets"},
  {id:"eclipses",path:"/eclipses",api:"/sky/eclipses?place_id=delhi&year=2026",selector:".tool-eclipse-card",group:"eclipses"},
];

/** verifyToolPages checks dedicated routes, real API result parity, the existing theme and responsive controls without customer writes. */
async function verifyToolPages({group="all"}={}){
  const origin=process.env.TOOL_QA_URL||"http://127.0.0.1:5173";
  const browser=await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
  fs.mkdirSync("tmp/tool-pages-qa",{recursive:true});
  const errors=[],views=[],cache=new Map();
  try{
    const context=await browser.newContext({reducedMotion:"reduce"});
    await context.addInitScript(()=>{localStorage.setItem("m4y-language","en");localStorage.setItem("m4y-analytics","no");});
    const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/api/**",async route=>{
      if(route.request().method()!=="GET")return route.abort();
      const url=new URL(route.request().url());
      if(!/^\/api\/(?:sky\/|panchang\?|places\/)/.test(url.pathname+url.search))return route.fallback();
      const key=url.pathname+url.search;
      if(!cache.has(key))cache.set(key,(async()=>{const response=await route.fetch();return {status:response.status(),json:await response.json()};})());
      try{await route.fulfill(await cache.get(key));}catch{/* A superseded view may have aborted its read-only request. */}
    });
    const payloads={};
    for(const tool of toolPages.filter(item=>item.api)){
      const response=await context.request.get(origin+"/api"+tool.api);assert.equal(response.status(),200,tool.api);payloads[tool.id]=await response.json();
    }
    const daily=payloads.panchang;
    const expected={panchang:4,timings:daily.timings.length,choghadiya:daily.choghadiya_day.length+daily.choghadiya_night.length,hora:daily.hora_day.length+daily.hora_night.length,positions:payloads.positions.planets.length,transits:payloads.transits.events.filter(event=>event.kind==="Sign ingress").length,combustion:payloads.combustion.events.length,retrograde:payloads.transits.events.filter(event=>["Retrograde begins","Direct motion begins"].includes(event.kind)).length,eclipses:payloads.eclipses.events.length};
    const selected=toolPages.filter(tool=>group==="all"||tool.group===group);
    for(const language of ["hi","en"]){
      for(const width of [320,390,1440]){
        await page.setViewportSize({width,height:950});
        for(const tool of selected){
          const query=tool.group==="daily"||tool.id==="positions"?"date=2026-12-03&time=12:00&place_id=delhi":"year=2026&place_id=delhi";
          await page.goto(origin+tool.path+"?"+query);await page.locator(".tool-page h1").waitFor();
          await page.locator(".language-selector select").selectOption(language);
          await page.locator(tool.selector).first().waitFor({timeout:60000});
          assert.equal(await page.locator(tool.selector).count(),expected[tool.id],`${language}/${width}/${tool.id} result count`);
          assert.equal(await page.locator(".daily-tabs,.sky-switch,#kundli").count(),0,"old combined layout is still mounted");
          assert.equal(await page.locator(".tool-page-aside,.tool-related-links").count(),0,"redundant navigation cards must be absent");
          assert.equal(await page.locator('meta[data-portal-robots]').count(),0,"public tool was marked private");
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,`${language}/${width}/${tool.id} overflow`);
          assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector(".tool-page")).getPropertyValue("--tool-accent").trim()===getComputedStyle(document.documentElement).getPropertyValue("--maroon").trim()),true,"brand theme changed");
          if(language==="en")assert.ok(!/[\u0900-\u097f]/.test(await page.locator(".tool-page-banner p").innerText()),"description is untranslated");
          if(tool.id==="positions"){
            for(const planet of payloads.positions.planets){
              const row=page.locator(`[data-planet="${planet.name}"]`);
              assert.equal(await row.locator("td").nth(1).innerText(),planet.degree_dms);
              assert.ok((await row.locator("td").last().innerText()).includes(planet.longitude_speed_deg_per_day.toFixed(4)));
            }
          }
          if(["transits","combustion","retrograde"].includes(tool.id)){
            const source=tool.id==="combustion"?payloads.combustion.events:payloads.transits.events;
            const wanted=source.filter(event=>tool.id==="transits"?event.kind==="Sign ingress":tool.id==="retrograde"?["Retrograde begins","Direct motion begins"].includes(event.kind):true).map(event=>event.at);
            assert.deepEqual(await page.locator(".tool-month li time").evaluateAll(nodes=>nodes.map(node=>node.getAttribute("datetime"))),wanted,"native event times changed");
          }
          if(["timings","choghadiya","hora"].includes(tool.id)){
            const source=tool.id==="timings"?daily.timings:tool.id==="choghadiya"?[...daily.choghadiya_day,...daily.choghadiya_night]:[...daily.hora_day,...daily.hora_night];
            assert.deepEqual(await page.locator(".tool-period-list time").evaluateAll(nodes=>nodes.map(node=>node.getAttribute("datetime"))),source.flatMap(period=>[period.start,period.end]),"timing boundaries changed");
          }
          if(language==="hi"&&[390,1440].includes(width))await page.screenshot({path:`tmp/tool-pages-qa/${tool.id}-${width}.png`});
          if(["positions","eclipses","choghadiya"].includes(tool.id)&&[390,1440].includes(width)&&language==="en"){
            const scan=await new AxeBuilder({page}).include("#main").analyze();assert.deepEqual(scan.violations.filter(item=>["serious","critical"].includes(item.impact)),[]);
          }
          views.push({language,width,id:tool.id});
        }
      }
    }
    await page.setViewportSize({width:1440,height:950});await page.goto(origin);
    await page.locator(".tool-directory-card").first().waitFor();assert.equal(await page.locator(".tool-directory-card").count(),9);assert.equal(await page.locator(".daily-tabs").count(),0);
    await page.locator('[data-nav-group="planets"]>button').focus();await page.keyboard.press("ArrowDown");await page.locator('#site-nav-planets a[href="/planet-positions"]').click();await page.waitForURL("**/planet-positions");await page.locator(".tool-planet-table tbody tr").first().waitFor();
    await page.goto(origin+"/planet-transits?year=2026&place_id=delhi");await page.locator(".tool-month li").first().waitFor();
    await page.locator("#tool-planet").selectOption("Sun");assert.equal(await page.locator(".tool-month li").count(),payloads.transits.events.filter(event=>event.kind==="Sign ingress"&&event.planet==="Sun").length);await page.reload();await page.locator(".tool-month li").first().waitFor();assert.equal(await page.locator("#tool-planet").inputValue(),"Sun");
    await page.goto(origin+"/planet-positions?date=2026-12-03&time=12:00&place_id=delhi");await page.locator(".tool-planet-table tbody tr").first().waitFor();
    await page.locator("#tool-city").fill("Darbhanga");await page.locator('#tool-places [role="option"]').first().waitFor();await page.locator("#tool-city").press("ArrowDown");await page.locator("#tool-city").press("Enter");
    assert.equal(new URL(page.url()).searchParams.get("place_id"),"geonames-1273491");await page.locator(".tool-planet-table tbody tr").first().waitFor();await page.reload();await page.locator(".tool-planet-table tbody tr").first().waitFor();assert.equal(new URL(page.url()).searchParams.get("time"),"12:00");
    await page.goto(origin+"/?tool=positions&date=2026-12-03&time=12:00&place_id=delhi#panchang");await page.waitForURL("**/planet-positions?**");await page.locator(".tool-planet-table tbody tr").first().waitFor();
    await page.goto(origin+"/planet-positions?date=2026-13-90&time=99:99&place_id=delhi");await page.locator(".tool-planet-table tbody tr").first().waitFor();assert.notEqual(await page.locator("#tool-date").inputValue(),"2026-13-90");assert.notEqual(await page.locator("#tool-time").inputValue(),"99:99");
    await page.goto(origin+"/eclipses?year=2026&place_id=delhi");await page.locator(".tool-eclipse-card").first().waitFor();await page.locator("#tool-eclipse-kind").selectOption("Lunar");assert.equal(await page.locator(".tool-eclipse-card").count(),payloads.eclipses.events.filter(event=>event.kind==="Lunar").length);
    await page.locator(".tool-visible-only input").check();assert.equal(await page.locator(".tool-eclipse-card").count(),payloads.eclipses.events.filter(event=>event.kind==="Lunar"&&event.visible).length);
    let fail=true;await page.route("**/api/sky/positions?**",route=>fail?route.fulfill({status:503,json:{error:"unavailable"}}):route.fallback());
    await page.goto(origin+"/planet-positions?date=2026-12-03&time=12:00&place_id=delhi");await page.locator(".tool-status[role=alert]").waitFor();assert.equal(await page.locator(".tool-planet-table").count(),0);fail=false;await page.locator(".tool-status button").click();await page.locator(".tool-planet-table tbody tr").first().waitFor();
    assert.deepEqual(errors,[]);
    const result={group,views:views.length,pages:selected.length,exactNativeValues:true,themePreserved:true,dedicatedRoutes:true,legacyBookmarks:true,filtersAndReload:true,citySearch:true,retry:true,seriousAccessibilityViolations:0,errors};
    fs.writeFileSync(`tmp/tool-pages-qa/validation-${group}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));return result;
  }finally{await browser.close();}
}
module.exports={verifyToolPages};
if(require.main===module)verifyToolPages().catch(error=>{console.error(error);process.exitCode=1;});
