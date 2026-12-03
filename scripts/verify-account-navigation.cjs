const fs=require("node:fs");
const assert=require("node:assert/strict");
const {chromium}=require("../web/node_modules/playwright");
const AxeBuilder=require("../web/node_modules/@axe-core/playwright").default;

/** openMobileAccount opens the hamburger drawer and its account disclosure after the session resolves. */
async function openMobileAccount(page){
  await page.locator(".site-menu-toggle").click();
  await page.locator("button.site-drawer-account").click();
  await page.locator(".profile-inline").waitFor();
  assert.equal(await page.locator(".site-header-controls .profile-trigger").count(),0);
}

/** verify checks shared signed-in actions, mobile drawer entry and simulated logout outcomes without changing a real session. */
async function verify(){
  const origin=process.env.NAV_QA_URL||"http://127.0.0.1:5173";
  const browser=await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
  const errors=[];let views=0,signedIn=true,failLogout=true,logoutRequests=0;
  const account={user:{id:"header-fixture",email:"header@example.test",phone:"",marketing:false},csrf:"header-fixture-csrf",reports:[],bookings:[],orders:[],pdf_jobs:[]};
  fs.mkdirSync("tmp/navigation-qa",{recursive:true});
  try{
    const context=await browser.newContext({reducedMotion:"reduce"});
    await context.addInitScript(()=>{localStorage.setItem("m4y-language","en");localStorage.setItem("m4y-analytics","no");});
    const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/api/**",route=>{
      const path=new URL(route.request().url()).pathname;
      if(path==="/api/me")return route.fulfill(signedIn?{json:account}:{status:401,json:{error:"Login required"}});
      if(path==="/api/logout"){
        logoutRequests++;assert.equal(route.request().headers()["x-csrf-token"],account.csrf);
        if(failLogout)return route.fulfill({status:503,json:{error:"Please retry logout"}});
        signedIn=false;return route.fulfill({json:{ok:true}});
      }
      return route.request().method()==="GET"?route.fallback():route.abort();
    });
    await page.goto(origin);await page.locator(".profile-trigger").waitFor();
    for(const language of ["hi","en"]){
      await page.locator(".language-selector select").selectOption(language);
      for(const width of [320,390,768,1180,1181,1440]){
        await page.setViewportSize({width,height:844});
        if(width<=1180)await openMobileAccount(page);
        else {const trigger=page.locator(".profile-trigger");await trigger.focus();await page.keyboard.press("Enter");}
        const actions=page.locator(width<=1180?".profile-inline":".profile-options");await actions.waitFor();
        assert.deepEqual(await actions.locator("a").evaluateAll(nodes=>nodes.map(node=>node.getAttribute("href"))),["/account","/account?tab=bookings","/account?tab=orders"]);
        assert.equal(await page.locator(".profile-options:visible,.profile-inline:visible").count(),1);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,`${language}/${width} overflow`);
        if(width<=1180){
          const bounds=await page.getByRole("dialog").boundingBox();assert.equal(Math.round(bounds.x+bounds.width),width);
          assert.equal(await page.locator(".site-drawer-account").getAttribute("aria-expanded"),"true");
        }
        if(width===390||width===1440){
          await page.screenshot({path:`tmp/navigation-qa/account-${language}-${width}.png`});
          const scan=await new AxeBuilder({page}).include(".site-header-grouped").analyze();assert.deepEqual(scan.violations.filter(item=>["serious","critical"].includes(item.impact)),[]);
        }
        await page.keyboard.press("Escape");views++;
      }
    }
    await page.setViewportSize({width:390,height:844});
    for(const href of ["/account","/account?tab=bookings","/account?tab=orders"]){
      await openMobileAccount(page);await page.locator(`.profile-inline a[href="${href}"]`).click();
      await page.waitForURL(origin+href);await page.locator(".account-page h1").waitFor();
      assert.equal(await page.locator("main").evaluate(node=>node.inert),false);
      await page.goto(origin);await page.locator(".site-menu-toggle").waitFor();
    }
    for(const path of ["/bhakti","/puja-vidhi","/kundli-matching","/vivah-muhurat","/shop"]){
      await page.goto(origin+path);await openMobileAccount(page);await page.locator(".profile-inline").waitFor();
      assert.equal(await page.locator(".profile-inline a").count(),3);await page.locator(".site-drawer-close").click();
    }
    await page.goto(origin);await openMobileAccount(page);
    await page.locator(".profile-inline .profile-logout").click();await page.locator(".profile-inline [role=alert]").waitFor();
    assert.equal(logoutRequests,1);assert.equal(signedIn,true);assert.equal(await page.getByRole("dialog").isVisible(),true);
    failLogout=false;await page.locator(".profile-inline .profile-logout").click();await page.locator(".account-button").waitFor();
    assert.equal(logoutRequests,2);assert.equal(signedIn,false);assert.equal(await page.locator(".profile-trigger").count(),0);
    await page.locator(".site-menu-toggle").click();assert.equal(await page.locator(".profile-inline").count(),0);assert.equal(await page.locator("a.site-drawer-account").isVisible(),true);
    await page.locator(".site-drawer-close").click();await page.reload();await page.locator(".account-button").waitFor();
    assert.deepEqual(errors,[]);
    const result={views,mobileProfileIcon:false,desktopProfileIcon:true,sharedActions:true,publicPages:5,allDestinations:true,failedLogoutRetainsSession:true,successfulLogout:true,noRealSessionChanges:true,seriousAccessibilityViolations:0,errors};
    fs.writeFileSync("tmp/navigation-qa/account-validation.json",JSON.stringify(result,null,2));console.log(JSON.stringify(result));
  }finally{await browser.close();}
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
