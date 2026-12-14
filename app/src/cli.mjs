import { readFileSync, statSync } from 'node:fs';
import { solve } from './runner.mjs';
const usage='Использование: node app/src/cli.mjs app/data/example-ga.json';
try {
  if(process.argv.length!==3)throw Error(usage);
  const path=process.argv[2];
  if(statSync(path).size>2*1024*1024)throw Error('Файл входных данных превышает 2 МиБ');
  let input;try{input=JSON.parse(readFileSync(path,'utf8'));}catch(e){throw Error(`Ошибка чтения JSON: ${e.message}`);}
  const result=solve(input);
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
} catch(e) { process.stderr.write(`Ошибка: ${e.message}\n`);process.exitCode=2; }
