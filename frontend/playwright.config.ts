import {defineConfig,devices} from "@playwright/test";
import {mkdtempSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const database=join(mkdtempSync(join(tmpdir(),"life-wrapped-qa-")),"qa.sqlite3");
export default defineConfig({testDir:"./tests",workers:1,use:{baseURL:"http://127.0.0.1:3197",channel:"chrome"},projects:[
 {name:"desktop",use:{...devices["Desktop Chrome"],channel:"chrome"}},
 {name:"mobile",use:{...devices["Pixel 7"],channel:"chrome"}}
],webServer:[
 {command:(process.platform==="win32"?"..\\.venv\\Scripts\\python.exe":"../.venv/bin/python")+" -m uvicorn app:app --app-dir .. --host 127.0.0.1 --port 8197",url:"http://127.0.0.1:8197/openapi.json",env:{LW_DB:database,DATABASE_URL:'',DEFAULT_LLM_PROVIDER:'demo'}},
 {command:"npm run dev -- --hostname 127.0.0.1 --port 3197",url:"http://127.0.0.1:3197",env:{BACKEND_ORIGIN:"http://127.0.0.1:8197"},timeout:120000}
]});
