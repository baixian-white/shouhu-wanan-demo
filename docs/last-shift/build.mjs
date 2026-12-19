import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('.',import.meta.url))
const read=path=>readFileSync(root+path,'utf8').replace(/^\uFEFF/,'')
const result=await build({absWorkingDir:root,entryPoints:['story.js'],format:'iife',bundle:true,minify:true,write:false,charset:'utf8'})
const code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
writeFileSync(root+'index.html',read('view.tpl').replace('/*STYLE*/',()=>read('scene.css')).replace('/*CODE*/',()=>code)+'\n<!--\n'+read('../../node_modules/three/LICENSE')+'-->\n')
