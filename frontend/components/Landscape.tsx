export default function Landscape({hour}:{hour:number}) {
  const night = hour<6 || hour>=20;
  const afternoon = hour>=11 && hour<16;
  const dusk = hour>=16 && hour<20;
  const sky = night?["#172844","#63668a"]:afternoon?["#8fcacf","#f3e5b7"]:dusk?["#b191ac","#ffc98b"]:["#c8cab9","#ffe2a6"];
  return <svg aria-hidden="true" className="landscape" viewBox="0 0 1200 460" preserveAspectRatio="xMidYMax slice">
    <defs><linearGradient id="sky" x2="0" y2="1"><stop stopColor={sky[0]}/><stop offset="1" stopColor={sky[1]}/></linearGradient>
    <pattern id="water" width="53" height="19" patternUnits="userSpaceOnUse"><path d="M1 4h18m12 10h8" stroke="#f8edd1" opacity=".33"/></pattern></defs>
    <rect width="1200" height="460" fill="url(#sky)"/>
    <g opacity={night?1:0}>{Array.from({length:36},(_,i)=><circle key={i} cx={i*139%1187} cy={i*47%218} r={1+i%2} fill="ivory"/>)}</g>
    <circle className="sun" cx={665+hour*4} cy={afternoon?73:145} r={night?31:47} fill={night?"#edecd5":"#ffedbc"}/>
    <g className="clouds" fill="#fff2d9" opacity=".55"><path d="M80 125q30-26 63-12 24-42 66-12 36-5 64 24zM655 70q18-14 43-12 19-25 52-9 21-2 42 21z"/></g>
    <g className="birds" fill="none" stroke="#3b5c52" strokeWidth="2" opacity={night?0:.7}><path d="M540 114q6-5 12 1 5-9 13-10m12 16q4-4 9 0 3-6 8-7m13 9q4-3 8 0 3-5 7-6"/></g>
    <path fill="#819e96" d="M0 254Q100 210 204 238T420 200Q520 134 645 218T880 219Q1000 120 1200 201V460H0Z"/>
    <path fill="#547e76" d="M0 199Q98 178 227 256T461 266L591 290Q695 278 804 243T1038 236L1200 210V460H0Z"/>
    <path fill="#98b8a5" d="M0 301Q384 285 687 296T1200 275V460H0Z"/><path fill="url(#water)" d="M0 305H1200V460H0Z"/>
    <g fill="#30594e">{Array.from({length:82},(_,i)=>{const x=i*19-45,y=269+Math.sin(i/11)*25,h=17+i*17%36;return <path key={i} d={`M${x} ${y}l7 -${h} 7 ${h}z`}/>})}</g>
    <path fill="#244a3c" d="M0 299Q111 288 209 347T486 424Q327 411 206 429L0 460ZM1200 276Q1104 306 1041 355T836 445L1200 460Z"/>
    <g fill="#143e34">{[0,25,53,101,150,1080,1141,1170,1190].map((x,i)=><g transform={`translate(${x} ${270+(i%3)*35}) scale(${.7+i%4*.13})`} key={x}><path d="M0 55V0l-16 26h9l-19 28h12l-24 32h31v35h9V84h29L10 54h11L6 29h9Z"/></g>)}</g>
    <rect width="1200" height="460" fill="#162845" opacity={night?.38:0}/>
  </svg>
}