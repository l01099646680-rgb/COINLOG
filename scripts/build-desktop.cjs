'use strict';
const {execFileSync}=require('node:child_process'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..'),pkg=require('../package.json');
execFileSync(process.execPath,[require.resolve('electron-builder/cli.js'),'--win','dir','--x64'],{cwd:root,stdio:'inherit'});
const source=path.join(root,'dist/win-unpacked'),output=path.join(root,'dist',`Coinlog-Review-Setup-${pkg.version}.exe`),compiler=process.env.COINLOG_MAKENSIS||'makensis',prefix=process.platform==='win32'?'/':'-';
execFileSync(compiler,[prefix+'V2',prefix+'DAPP_SOURCE='+source,prefix+'DOUTPUT_FILE='+output,path.join(root,'desktop/installer-source.nsi')],{cwd:root,stdio:'inherit'});
if(!fs.readFileSync(output).includes(Buffer.from('Coinlog NSIS update protocol 1','utf16le')))throw Error('Installer update protocol verification failed.');
