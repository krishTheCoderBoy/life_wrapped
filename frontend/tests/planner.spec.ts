import {expect,test} from "@playwright/test";
test("landscape, registration, module navigation and durable task undo",async({page},info)=>{
 await page.goto("/");
 for(const phase of ["Morning","Noon","Evening","Night"]){const button=page.getByRole("button",{name:phase,exact:true});await button.click();await expect(button).toHaveAttribute("aria-pressed","true")}
 await page.getByRole("button",{name:"Create an account"}).click();
 await page.getByLabel("Name",{exact:true}).fill("River");await page.getByLabel("Email").fill("river"+Date.now()+"@example.org");await page.getByLabel("Password").fill("a-test-only-password");await page.getByRole("button",{name:"Create account",exact:true}).click();
 await expect(page.getByRole("heading",{name:"On the horizon"})).toBeVisible();
 await page.screenshot({path:info.outputPath("landscape.png"),fullPage:true});
 const moduleList=page.getByRole("region",{name:"Life modules"});
 const task=moduleList.getByRole("link",{name:"Tasks",exact:true});
 if(info.project.name==="desktop")await task.hover();
 await task.click();await page.getByRole("button",{name:"Add entry"}).click();
 await page.getByLabel("Title",{exact:true}).fill("Walk by the river");await page.getByRole("button",{name:"Save entry"}).click();await page.getByRole("button",{name:"Complete Walk by the river"}).click();
 await page.getByRole("button",{name:"Undo"}).click();await expect(page.getByRole("button",{name:"Complete Walk by the river"})).toBeVisible();
 const nav=page.getByRole("navigation",{name:"Planner"});
 await nav.getByRole("link",{name:"Today",exact:true}).click();
 await nav.getByRole("link",{name:"Calendar",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Calendar",exact:true})).toBeVisible();
 await nav.getByRole("link",{name:"Tasks",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Tasks",exact:true})).toBeVisible();
 await page.reload();await expect(page.getByRole("button",{name:"Complete Walk by the river"})).toBeVisible()
});