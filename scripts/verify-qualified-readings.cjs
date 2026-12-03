const fs=require("node:fs");
const assert=require("node:assert/strict");
const {chromium}=require("../web/node_modules/playwright");
const AxeBuilder=require("../web/node_modules/@axe-core/playwright").default;

/** verify exercises the reported Darbhanga chart, source conditions, shared decisions and stale-guest refresh without saving records. */
async function verify(){
  const report=JSON.parse(fs.readFileSync("tmp/faladesh-rule-audit/qualified-report.json","utf8").replace(/^\uFEFF/,""));
  assert.equal(report.chart.lagna.rashi_number,11);
  const browser=await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
  const errors=[];let views=0;
  try{
    const context=await browser.newContext({reducedMotion:"reduce"});
    await context.addInitScript(r=>{localStorage.setItem("m4y-language","hi");localStorage.setItem("m4y-analytics","no");sessionStorage.setItem("m4y-birth",JSON.stringify(r.birth));sessionStorage.setItem("m4y-guest-report",JSON.stringify(r));},report);
    const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/api/**",route=>route.request().method()==="GET"?route.fallback():route.abort());
    await page.goto((process.env.SOURCE_APP_URL||"http://127.0.0.1:5173")+"/kundli");
    await page.locator(".kundli-summary").waitFor();
    for(const language of ["hi","en"]){
      await page.locator(".language-selector select").selectOption(language);
      for(const width of [320,390,1440]){
        await page.setViewportSize({width,height:1000});
        const section=page.locator(".kundli-section-select select");if(await section.isVisible())await section.selectOption("reading");else await page.locator("#kundli-tab-reading").click();
        await page.locator("#faladesh-topic-general").click();
        const general=report.source_interpretation.general_readings;
        assert.equal(await page.locator(".guruji-topic-excerpt").count(),general.length);
        assert.deepEqual(await page.locator(".guruji-topic-excerpt [data-source-start]").allTextContents(),general.flatMap(excerpt=>excerpt.parts.map(part=>part.text)));
        const generalText=(await page.locator(".guruji-unified-reading").innerText()).replace(/\s+/g," ");
        for(const excerpt of general)assert.ok(!generalText.includes(report.source_readings[excerpt.reference].title.replace(/\s+/g," ")),"General contains an umbrella title");
        if(language==="hi"&&(width===390||width===1440)){
          await page.locator(".guruji-unified-reading h3").evaluate(node=>window.scrollTo(0,window.scrollY+node.getBoundingClientRect().top-125));
          await page.screenshot({path:`tmp/faladesh-rule-audit/scoped-general-${width}.png`});
        }
        for(const topic of report.source_interpretation.topics){
          await page.locator("#faladesh-topic-"+topic.category).click();
          assert.equal(await page.locator(".guruji-qualified-reading").getAttribute("data-reading-assessment"),topic.assessment);
          assert.equal(await page.locator(".guruji-qualified-conclusion,.guruji-decision-reasons,.guruji-selection-basis,.guruji-assessment-label,.guruji-house-resolution,.guruji-house-guide").count(),0);
          assert.deepEqual(await page.locator(".guruji-actor-reading").evaluateAll(nodes=>nodes.map(node=>({planet:node.dataset.readingPlanet,state:node.dataset.actorAssessment,role:node.dataset.actorRole}))),topic.findings.map(f=>({planet:f.planet,state:f.assessment,role:f.role})));
          const parts=await page.locator(".guruji-topic-excerpt[data-source-reference]").evaluateAll(nodes=>nodes.flatMap(node=>[...node.querySelectorAll("[data-source-start]")].map(part=>({reference:Number(node.dataset.sourceReference),start:Number(part.dataset.sourceStart),end:Number(part.dataset.sourceEnd),text:part.textContent}))));
          for(const part of parts)assert.equal(part.text,report.source_readings[part.reference].text.slice(part.start,part.end),"source words changed");
          const text=await page.locator(".guruji-qualified-reading").innerText();
          assert.ok(!text.includes(topic.conclusion[language]),"internal summary shown to customer");
          for(const finding of topic.findings)for(const reason of finding.reasons)assert.ok(!text.includes(reason[language]),"internal reason shown to customer");
          const expected=topic.birth_readings.concat(topic.findings.flatMap(f=>f.excerpts),topic.house_readings).flatMap(excerpt=>excerpt.parts.map(part=>({reference:excerpt.reference,start:part.start,end:part.end,text:part.text})));
          assert.deepEqual(parts,expected,"selected reading changed while hiding explanations");
          assert.ok(!text.includes("प्रथम भाव का नकारात्मक फला देश"));
          assert.ok(!text.includes("10th भाव का नकारात्मक फलादेश"));
          if(topic.category==="dasha"){
            assert.deepEqual(await page.locator(".guruji-actor-reading").evaluateAll(nodes=>nodes.map(node=>node.dataset.readingPlanet)),["Saturn","Mercury"]);
            const mercury=page.locator('[data-reading-planet="Mercury"]');
            assert.ok(!(await mercury.innerText()).includes("बलवान बुध"));
            assert.ok(topic.findings.find(f=>f.planet==="Mercury").weak_condition,"backend Mercury condition changed");
            assert.equal(await page.locator(".guruji-source-group").allTextContents().then(labels=>labels.length),topic.house_readings.length?2:1,"empty reading heading shown");
            assert.equal(await page.locator('.guruji-topic-excerpt[data-source-category="ग्रहों का फला देश"]').count(),0);
            if(language==="hi"&&(width===390||width===1440)){
              await page.locator(".guruji-qualified-reading").scrollIntoViewIfNeeded();
              await page.screenshot({path:`tmp/faladesh-rule-audit/fixed-dasha-${width}.png`});
              const scan=await new AxeBuilder({page}).include("#faladesh-topic-panel").analyze();assert.deepEqual(scan.violations.filter(v=>v.impact==="critical"||v.impact==="serious"),[]);
            }
          }
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,`${language}/${width}/${topic.category} overflow`);views++;
        }
      }
    }
    const stale=structuredClone(report);stale.source_reading_version="guruji-qualified-reading-2026-12-03-v4";stale.source_interpretation.version=stale.source_reading_version;delete stale.source_interpretation.general_readings;for(const topic of stale.source_interpretation.topics)delete topic.birth_readings;
    const oldContext=await browser.newContext();await oldContext.addInitScript(r=>{localStorage.setItem("m4y-analytics","no");sessionStorage.setItem("m4y-birth",JSON.stringify(r.birth));sessionStorage.setItem("m4y-guest-report",JSON.stringify(r));},stale);
    const oldPage=await oldContext.newPage();let refreshed=0;await oldPage.route("**/api/kundli",route=>{refreshed++;return route.fulfill({json:report});});await oldPage.route("**/api/**",route=>route.request().method()==="GET"||new URL(route.request().url()).pathname==="/api/kundli"?route.fallback():route.abort());
    await oldPage.goto((process.env.SOURCE_APP_URL||"http://127.0.0.1:5173")+"/kundli");await oldPage.locator("#kundli-tab-reading").click();await oldPage.locator("#faladesh-topic-dasha").click();await oldPage.locator(".guruji-qualified-reading").waitFor();assert.equal(refreshed,1);
    assert.deepEqual(errors,[]);fs.writeFileSync("tmp/faladesh-rule-audit/qualified-browser-validation.json",JSON.stringify({views,internalExplanationsHidden:true,staleGuestRefreshed:true,exactSourceWords:true,noContradictoryHouseBranches:true,noFalseStrongMercury:true,errors},null,2));
    console.log(JSON.stringify({views,internalExplanationsHidden:true,staleGuestRefreshed:true,noContradictoryHouseBranches:true,noFalseStrongMercury:true,seriousAccessibilityViolations:0}));
  }finally{await browser.close();}
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
