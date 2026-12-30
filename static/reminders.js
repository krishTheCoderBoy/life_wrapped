const everyday = [
 ['Stretch break','Take a moment to roll your shoulders.'],
 ['Screen break','Look away from the screen for a moment.'],
 ['Step outside','Have a few minutes for a short walk?'],
 ['Focus session','Choose one task and give it ten uninterrupted minutes.'],
 ['Reading break','Pick up your current book for a page or two.'],
 ['Journal prompt','What is one thing worth remembering about today?'],
 ['Learning check','Try explaining one thing you learned without looking at your notes.'],
 ['Workspace reset','Clear a little space for your next task.'],
 ['Keep in touch','Is there someone you have been meaning to check in with?'],
 ['Save an idea','Jot down a thought before you lose it.'],
 ['Progress check','What is one small win you can mark complete?'],
 ['Quiet moment','Pause for a slow breath before switching tasks.']
]

export function reminderChoices(base, records, day, now){
 const choices=[...base,...everyday.map(([title,message])=>['&#10022;',title,message])]
 const hour=now.getHours()
 if(hour>=17)choices.push(['&#9790;','Tomorrow’s first step','Choose the first thing you want to work on tomorrow.'])
 const pending=records.filter(r=>r.day===day && r.status!=='completed')
 const minutes=hour*60+now.getMinutes()
 const upcoming=pending.filter(r=>/^\d\d:\d\d$/.test(r.details?.time))
  .map(r=>({r,delta:Number(r.details.time.slice(0,2))*60+Number(r.details.time.slice(3))-minutes}))
  .filter(x=>x.delta>=0 && x.delta<=60).sort((a,b)=>a.delta-b.delta)[0]
 if(upcoming)choices.push(['&#9201;','Coming up',upcoming.r.details.time+' · '+upcoming.r.title])
 for(const [kind,label] of [['task','Task check-in'],['habit','Habit check-in'],['workout','Workout check-in'],['sport','Activity check-in']]){
  const record=pending.find(r=>r.kind===kind)
  if(record)choices.push(['&#10003;',label,record.title])
 }
 return choices
}

// Pick from unseen categories first, even when eligible records change.
export function chooseReminder(choices, recent){
 let pool=choices.filter(([,title])=>!recent.includes(title))
 if(!pool.length){
  const previous=recent.at(-1)
  recent.length=0
  pool=choices.filter(([,title])=>title!==previous)
 }
 const choice=pool[Math.floor(Math.random()*pool.length)]||choices[0]
 recent.push(choice[1])
 return choice
}
