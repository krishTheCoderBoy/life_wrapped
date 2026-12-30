import type { Metadata } from "next";
import "./globals.css";
import PlannerDock from "@/components/PlannerDock";
import ThemeControl from "@/components/ThemeControl";
export const metadata: Metadata = {title:"Life Wrapped 2027",description:"Your personal day planner"};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}<PlannerDock/><footer><ThemeControl/></footer></body></html>
}