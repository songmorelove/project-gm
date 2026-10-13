import {readFileSync} from 'node:fs';
import {Client} from 'pg';

// Intentionally fixed validation target. No connection URI or browser secret.
export function createValidationClient(){
 const password=process.env.PIPE03_DATABASE_PASSWORD;
 if(!password)throw Error('LOCAL_PASSWORD_REQUIRED');
 return new Client({host:'aws-0-ap-southeast-1.pooler.supabase.com',port:5432,user:'postgres.fkfzuvuiqlvioamcnyqe',database:'postgres',password,
  ssl:{rejectUnauthorized:true,ca:readFileSync(new URL('./supabase-prod-ca-2021.crt',import.meta.url),'utf8')},
  connectionTimeoutMillis:10000,query_timeout:15000,application_name:'project-gm-pipe03-validation'});
}
