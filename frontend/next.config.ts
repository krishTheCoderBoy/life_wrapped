import type { NextConfig } from "next";
const backend = process.env.BACKEND_ORIGIN || "http://127.0.0.1:8000";
const config: NextConfig = {devIndicators:false,async redirects(){return [{source:"/planner",destination:"/",permanent:false}]},async rewrites() {return [
  {source:"/api/:path*",destination:backend+"/api/:path*"},
  {source:"/planner",destination:backend+"/"},
  ...["app.js","style.css"].map(name=>({source:"/"+name,destination:backend+"/"+name}))
]}};
export default config;