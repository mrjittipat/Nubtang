import { createWorker } from 'tesseract.js'
const w = await createWorker('tha+eng', 1, { langPath: process.cwd() + '/public/tessdata', cacheMethod: 'none' })
const { data } = await w.recognize(process.argv[2])
console.log(JSON.stringify(data.text))
await w.terminate()
