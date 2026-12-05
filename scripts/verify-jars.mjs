/* SPDX-License-Identifier: MIT */
import { readFile } from 'node:fs/promises';
import { parseJar } from '../src/core/archive.js';

const cases = [
  { file: 'JBenchmark.jar', entry: 'JBenchmark/JBenchmark', profile: 'MIDP-1.0' },
  { file: 'JBenchmark2.jar', entry: 'JBenchmark2/JBenchmark2', profile: 'MIDP-2.0' },
  { file: 'JBenchmark 3D.jar', entry: 'JBenchmark3D/JBenchmark3D', profile: 'MIDP-2.0' }
];
let failed = false;
for (const test of cases) {
  try {
    const bytes = new Uint8Array(await readFile(new URL(`../test-jars/${encodeURIComponent(test.file)}`, import.meta.url)));
    const jar = await parseJar(bytes, test.file);
    const entry = jar.midlets.find(m => m.className === test.entry);
    const malformed = jar.classes.filter(c => c.parseError);
    const info = `${jar.classes.length} class files / ${jar.classes.reduce((n,c)=>n+(c.methods?.length||0),0)} methods`;
    if (!entry || malformed.length) {
      failed = true;
      console.error(`FAIL ${test.file}: ${!entry ? `missing MIDlet entry ${test.entry}` : ''} ${malformed.length ? `${malformed.length} malformed class files` : ''}`);
    } else {
      console.log(`PASS ${test.file}: ${entry.className}, ${jar.manifest['microedition-profile']}, ${info}`);
    }
  } catch (error) {
    failed = true;
    console.error(`FAIL ${test.file}: ${error.stack || error.message}`);
  }
}
if (failed) process.exitCode = 1;
