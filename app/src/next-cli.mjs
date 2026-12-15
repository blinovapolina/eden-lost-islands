import {readFileSync,statSync} from 'node:fs';
import {solve} from './next-runner.mjs';
try{
 if(process.argv.length!==3)throw Error('Использование: node app/src/next-cli.mjs app/data/next-ga.json');
 const p=process.argv[2];if(statSync(p).size>2*1024*1024)throw Error('Файл входных данных превышает 2 МиБ');
 let x;try{x=JSON.parse(readFileSync(p,'utf8'));}catch(e){throw Error(`Ошибка чтения JSON: ${e.message}`);}
 process.stdout.write(JSON.stringify(solve(x),null,2)+'\n');
}catch(e){process.stderr.write(`Ошибка: ${e.message}\n`);process.exitCode=2;}
