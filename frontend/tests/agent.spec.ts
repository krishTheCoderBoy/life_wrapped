import {test,expect} from "@playwright/test";
test("approved memory and edited proposals survive refresh",async({page})=>{
 await page.request.post("/api/signup",{data:{email:"agent"+Date.now()+"@example.org",name:"River",password:"pass-for-testing"}});
 await page.goto("/agent");
 await page.getByLabel("Preference",{exact:true}).fill("Plan study before lunch");
 await page.getByRole("button",{name:"Approve and remember"}).click();
 await expect(page.getByRole("button",{name:"Forget"})).toBeVisible();
 await page.getByRole("combobox",{name:"Provider",exact:true}).selectOption("auto");
 await page.getByLabel("Request",{exact:true}).fill("add task Study");
 await page.getByRole("button",{name:"Send request"}).click();
 await page.getByLabel("Proposed title").fill("Study biology");
 await page.getByRole("button",{name:"Approve and save"}).click();
 await expect(page.getByLabel("Proposed title")).toHaveCount(0);
 await page.reload();await expect(page.getByText("add task Study",{exact:true})).toBeVisible();
 await page.goto("/module/task");await expect(page.getByRole("button",{name:"Complete Study biology"})).toBeVisible()
});

