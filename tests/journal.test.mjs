import {test} from 'node:test'
import assert from 'node:assert/strict'
import {amount,defaults,isDate,rollup} from '../app/journal.ts'

test('Денежные суммы и даты',()=>{
 assert.equal(amount('17,26'),1726)
 assert.equal(amount('17.26'),1726)
 assert.equal(amount('0'),0)
 assert.equal(amount(''),null)
 assert.equal(amount('0.035'),null)
 assert(!isDate('2026-02-29T12:00'))
})
test('Итог, просадка, лимит и новый день по UTC',()=>{
 const trades=[-1300,2700,100,0].map((cents,i)=>({id:String(i),time:i===3?'2026-03-02T00:00':'2026-03-01T22:00',created:i,cents,risk:1300,plan:'unset'}))
 const s=rollup({settings:defaults,trades})
 assert.equal(s.net,1500)
 assert.equal(s.draw,1300)
 assert.equal(s.wins,2)
 assert.deepEqual([...s.over],['2'])
 assert.equal(s.days.get('2026-03-02').reason,'')
})
