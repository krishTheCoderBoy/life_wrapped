import {NextResponse,type NextRequest} from "next/server";
export function proxy(req:NextRequest){
 if(!req.cookies.has("lw_session"))return NextResponse.redirect(new URL("/",req.url));
 return NextResponse.next()
}
export const config={matcher:["/module/:path*","/account","/wrapped","/agent"]};
