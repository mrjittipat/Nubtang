// ติ๊ก [x] ทุกช่องของขั้นที่ระบุใน NUBTUNG_PLAN.md: node scripts/tick-plan.mjs 3
import { readFileSync, writeFileSync } from 'node:fs'
const n = process.argv[2]
const lines = readFileSync('NUBTUNG_PLAN.md', 'utf8').split('\n')
let inStep = false
for (let i = 0; i < lines.length; i++) {
  if (lines[i].startsWith('## ')) inStep = lines[i].startsWith(`## ขั้นที่ ${n} `)
  if (inStep) lines[i] = lines[i].replace('- [ ]', '- [x]')
}
writeFileSync('NUBTUNG_PLAN.md', lines.join('\n'))
