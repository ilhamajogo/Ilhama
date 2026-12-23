import { mkdir, copyFile } from 'node:fs/promises';
await mkdir(new URL('../dist-global/', import.meta.url), {recursive:true});
await copyFile(new URL('./index.html', import.meta.url),new URL('../dist-global/index.html',import.meta.url));
