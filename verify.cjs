'use strict'
const {execFileSync}=require('node:child_process'),path=require('node:path')
const bundle=path.resolve('build/release/DandeLion-darwin-arm64/DandeLion.app')
const exe=path.join(bundle,'Contents','MacOS','DandeLion')
execFileSync('codesign',['--verify','--deep','--strict',bundle])
const log=execFileSync(exe,['--smoke'],{encoding:'utf8',timeout:120000})
process.stdout.write(log)
if(!log.includes('PASS isolated source-beta first launch'))throw Error('Self-test did not finish')
