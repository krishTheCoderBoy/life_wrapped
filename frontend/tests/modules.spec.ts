import {expect,test} from "@playwright/test";
import {modules} from "../lib/modules";
test("each module creates, reloads, edits and deletes a record",async({page},info)=>{
 test.setTimeout(180000);
 const account=await page.request.post("/api/signup",{data:{email:info.project.name+Date.now()+"@example.org",name:"QA",password:"test-only-password"}});
 expect(account.ok()).toBeTruthy();
 for(const m of modules){
  await page.goto("/module/"+m.kind);
  await page.getByRole("button",{name:"Add entry",exact:true}).click();
  await page.getByLabel("Title",{exact:true}).fill(m.name+" entry");
  await page.getByRole("button",{name:"Save entry"}).click();
  await expect(page.getByRole("button",{name:"Edit",exact:true})).toBeVisible();
  await page.reload();
  await page.getByRole("button",{name:"Edit",exact:true}).click();
  await page.getByLabel("Title",{exact:true}).fill(m.name+" updated");
  await page.getByRole("button",{name:"Save entry"}).click();
  await expect(page.getByRole("button",{name:"Complete "+m.name+" updated",exact:true})).toBeVisible();
  page.once("dialog",dialog=>dialog.accept());
  await page.getByRole("button",{name:"Delete",exact:true}).click();
  await expect(page.getByRole("button",{name:"Edit",exact:true})).toHaveCount(0)
 }
 await page.goto("/account");await page.getByLabel("Timezone").fill("Asia/Kolkata");await page.getByLabel("Morning briefing").check();await page.getByRole("button",{name:"Save preferences"}).click();await expect(page.getByText("Preferences saved.")).toBeVisible();
 await page.goto("/");await page.getByRole("button",{name:"Search / quick add"}).click();await page.getByLabel("Search or add a task").fill("Walk tomorrow");await page.getByRole("button",{name:"Add task",exact:true}).click();await expect(page.getByText("Walk",{exact:true})).toBeVisible();
 await page.goto("/wrapped");await page.getByRole("button",{name:"year",exact:true}).click();await expect(page.getByRole("heading",{name:"0 completed"})).toBeVisible()
})
