import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {project} from './build/core.js';
for(const fixture of ['synthetic','sample']) {
  const dataset=JSON.parse(await readFile(`data/${fixture}.json`,'utf8'));
  await mkdir(`public/bundles/${fixture}`,{recursive:true});
  for(let boundary=0;boundary<=3;boundary++) await writeFile(`public/bundles/${fixture}/${boundary}.json`,JSON.stringify(project(dataset,boundary)));
}
await copyFile('build/core.js','public/core.js'); await copyFile('build/viewer.js','public/viewer.js');
