import {financeKinds} from "./finance";
export type ModuleSpec={name:string;kind:string;fields:string[]};
export const modules:ModuleSpec[]=[
 {name:"Tasks",kind:"task",fields:["Priority","Category","Tags","Time","Reminder","Notes"]},
 {name:"Calendar",kind:"event",fields:["Time","Duration","Category","Notes"]},
 {name:"Habits",kind:"habit",fields:["Frequency","Reminder","Notes"]},
 {name:"Gym",kind:"workout",fields:["Exercise","Sets","Reps","Weight","Duration","Muscle group","Notes"]},
 {name:"Sports",kind:"sport",fields:["Activity","Duration","Distance","Notes"]},
 {name:"Health",kind:"wellness",fields:["Amount","Target","Unit","Notes"]},
 {name:"Finance",kind:"expense",fields:["Amount","Currency","Category","Notes"]},
 {name:"Learning",kind:"book",fields:["Type","Author","Progress","Resource","Notes"]},
 {name:"Goals",kind:"goal",fields:["Milestone","Progress","Category","Notes"]},
 {name:"Journal",kind:"journal",fields:["Mood","Gratitude","Reflection","Notes"]},
 {name:"Travel",kind:"trip",fields:["Destination","Itinerary","Budget","Currency","Packing list"]},
 {name:"Relationships",kind:"person",fields:["Occasion","Responsibility","Reminder","Notes"]}
];
export function belongs(kind:string,group:string){return group==="expense"?financeKinds.includes(kind):kind===group}
