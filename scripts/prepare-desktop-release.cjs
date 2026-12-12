'use strict';
// Owner-only publishing tool. The private key is read from a separate private file,
// never copied into source, the installer, or the public download site.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {verifyManifest,canonical,compareVersions,MAX_INSTALLER}=require('../desktop/updater.cjs');
async function main(){
 const options={};for(let i=2;i<process.argv.length;i+=2){if(!['--installer','--site','--signing-key'].includes(process.argv[i])||!process.argv[i+1])throw Error('Usage: node scripts/prepare-desktop-release.cjs --installer FILE --site DIRECTORY --signing-key PRIVATE_PEM');options[process.argv[i]]=path.resolve(process.argv[i+1])}
 for(const key of ['--installer','--site','--signing-key'])if(!options[key])throw Error('Missing '+key);
 const version=require('../package.json').version;compareVersions(version,version);
 const publicPem=await fs.readFile(path.join(__dirname,'../desktop/update-public-key.pem'),'utf8'),privateKey=crypto.createPrivateKey(await fs.readFile(options['--signing-key']));
 if(crypto.createPublicKey(privateKey).export({type:'spki',format:'pem'}).trim()!==publicPem.trim())throw Error('Release key does not match the application trust key.');
 const bytes=await fs.readFile(options['--installer']);if(bytes.length<2||bytes.length>MAX_INSTALLER||bytes.subarray(0,2).toString()!=='MZ')throw Error('Invalid Windows installer.');
 if(!bytes.includes(Buffer.from('Coinlog NSIS update protocol 1','utf16le')))throw Error('Use the Coinlog NSIS installer built by npm run dist:win; automatic-update protocol is missing.');
 const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),filename=`Coinlog-Review-Setup-${version}.exe`,chunks=[];
 if(path.basename(options['--installer'])!==filename)throw Error('Installer filename does not match the app version.');
 for(let start=0,i=0;start<bytes.length;start+=8388608,i++){const b=bytes.subarray(start,start+8388608);chunks.push({path:`/files/${version}/part-${String(i).padStart(3,'0')}.bin`,bytes:b.length,sha256:hash(b)})}
 const payload={schema:1,platform:'win32',arch:'x64',installerProtocol:1,version,filename,bytes:bytes.length,sha256:hash(bytes),publishedAt:new Date().toISOString(),chunks};
 const envelope={payload,signature:crypto.sign(null,Buffer.from(canonical(payload)),privateKey).toString('base64')};verifyManifest(envelope,publicPem);
 const site=options['--site'],hosting=JSON.parse(await fs.readFile(path.join(site,'.openai/hosting.json'),'utf8'));if(hosting.project_id!=='appgprj_6b00b843a13c8191a3c146930579cad2')throw Error('Unexpected download site.');
 const files=path.join(site,'dist/files'),chunkdir=path.join(files,version);await fs.mkdir(chunkdir,{recursive:true});
 for(let i=0;i<chunks.length;i++)await fs.writeFile(path.join(chunkdir,`part-${String(i).padStart(3,'0')}.bin`),bytes.subarray(i*8388608,(i+1)*8388608));
 const release=JSON.parse(await fs.readFile(path.join(files,'releases.json'),'utf8'));Object.assign(release,{version,filename,bytes:payload.bytes,sha256:payload.sha256,chunks:chunks.map(c=>({url:c.path,bytes:c.bytes,sha256:c.sha256}))});
 await fs.writeFile(path.join(files,'releases.json'),JSON.stringify(release,null,2)+'\n');await fs.writeFile(path.join(files,'desktop-update.json'),JSON.stringify(envelope,null,2)+'\n');
 console.log(JSON.stringify({version,filename,bytes:bytes.length,sha256:payload.sha256,chunks:chunks.length,signed:true}));
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
