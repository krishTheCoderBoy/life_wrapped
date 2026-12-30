"use client";
import {useState} from "react";
import {RecordItem} from "@/lib/api";
import {financeReport} from "@/lib/finance";
import {localDate} from "@/lib/summary";
export default function FinanceSummary({rows}:{rows:RecordItem[]}){
 const [month,setMonth]=useState(localDate(new Date()).slice(0,7));
 const groups=financeReport(rows,month);
 return <section><h2>Monthly balance</h2><label>Month<input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label>{groups.map(([currency,g])=><article key={currency}><div><strong>{currency} {(g.income-g.expense).toLocaleString()} net</strong><p>Income {g.income.toLocaleString()} · Expenses {g.expense.toLocaleString()} · Savings {g.saving.toLocaleString()}</p>{g.budget>0&&<><p>{g.expense.toLocaleString()} of {g.budget.toLocaleString()} budget used</p><progress max={g.budget} value={g.expense}/></>}</div></article>)}{!groups.length&&<p>No transactions or budgets recorded for this month.</p>}</section>
}