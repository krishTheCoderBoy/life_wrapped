import {expect,test} from "@playwright/test";
test("original planner navigates from Settings to Money, Calendar and Tasks",async({page})=>{
 const errors:string[]=[];
 page.on("pageerror",error=>errors.push(error.message));
 const account=await page.request.post("/api/signup",{data:{name:"Planner QA",email:"nav-"+Date.now()+"@example.org",password:"fixture-only-password"}});
 expect(account.ok()).toBeTruthy();
 const day=await page.evaluate(()=>new Date().toLocaleDateString("sv-SE"));
 for(const [title,time] of [["Older meeting",900],["New meeting","10:00"]]){
   const response=await page.request.post("/api/entries",{data:{kind:"event",title,day,details:{time}}});
   expect(response.ok()).toBeTruthy();
 }
 await page.route("**/original-planner",route=>route.fulfill({status:200,contentType:"text/html",body:'<div id="app"></div><div id="toast"></div><dialog id="editor"></dialog><script type="module" src="/app.js"></script>'}));
 await page.goto("/original-planner");
 for(const name of ["Settings","Money","Calendar","Tasks","Settings","Today"]){
   await page.locator('nav [data-nav="'+name+'"]').click();
   await expect(page.locator(".crumb")).toContainText(name);
 }
 expect(errors).toEqual([]);
});
