import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {readFileSync as file,writeFileSync as write} from 'node:fs'
import {join} from 'node:path'

const dest=process.cwd()
const read=path=>file(path,'utf8')
const sh='index.html'
const files=[sh,'journal.js','journal.css','favicon.svg','notebook.svg','taiga.svg','apple-touch-icon.png','icon-192.png','icon-512.png','manifest.webmanifest']
const html='<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="application-name" content="br15-shell"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#090e15"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Сделки"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><title>Дневник трейдера</title><link rel="icon" href="./favicon.svg"><link rel="apple-touch-icon" href="./apple-touch-icon.png"><link rel="manifest" href="./manifest.webmanifest"><link rel="stylesheet" href="./journal.css"></head><body><div id="br15"></div><script src="./journal.js" defer></script></body></html>'
write(join(dest,sh),html)
write(join(dest,'journal.css'),read('app/globals.css').replaceAll('url("/taiga.svg")','url("./taiga.svg")'))
await build({
 stdin:{contents:"import {createRoot} from 'react-dom/client';import Journal from './app/screen';createRoot(document.getElementById('br15')).render(<Journal/>);",loader:'tsx',resolveDir:process.cwd()},
 bundle:true,minify:true,jsx:'automatic',target:['safari16','chrome95','firefox105'],legalComments:'inline',
 define:{'process.env.NODE_ENV':'"production"'},outfile:join(dest,'journal.js')
})
const id=createHash('sha256')
for(const name of files)id.update(file(join(dest,name)))
const template=read('scripts/sw-template.js')
const version=id.update(template).digest('hex').slice(0,16)
write(join(dest,'sw.js'),template.replace('__BUILD__',version).replace('__SHELL__',sh).replace('__FILES__',JSON.stringify(files)))
console.log(sh,version)
