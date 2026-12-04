import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);

export async function localWebp(bytes, directory, file, thumbnails = false) {
  if (!/^[a-f0-9]{16}-\d+\.webp$/.test(file) || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error('Invalid editorial JPEG or target.');
  }
  await mkdir(directory,{recursive:true});
  const input = new URL(randomUUID()+'.jpg',directory);
  const thumbnail = file.replace('.webp','-small.webp');
  const sizes = thumbnails ? [[file,960],[thumbnail,480]] : [[file,960]];
  try {
    await writeFile(input,bytes,{flag:'wx'});
    for (const [name,width] of sizes) {
      const output=new URL(randomUUID()+'.webp',directory);
      try {
        await run('ffmpeg',['-v','error','-nostdin','-f','mjpeg','-i',fileURLToPath(input),
          '-vf','scale=min('+width+'\\,iw):-2','-frames:v','1','-map_metadata','-1','-c:v','libwebp',
          '-quality','78',fileURLToPath(output)],{timeout:12000,windowsHide:true});
        await rename(output,new URL(name,directory));
      } finally {
        await rm(output,{force:true});
      }
    }
  } finally {
    await rm(input,{force:true});
  }
  return thumbnails ? {thumbnail,width:960} : {};
}
