-- Local test harness: stands in for Supabase's auth schema, then proves RLS isolation.
\set ON_ERROR_STOP on
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
create role anon nologin; create role authenticated nologin;
grant usage on schema auth, public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
\i schema.sql
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
insert into auth.users values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');

set role authenticated;
set request.jwt.sub = '11111111-1111-1111-1111-111111111111';
select save_scan('{"scan_type":"message","risk_score":88,"risk_level":"high","category":"Fake banking alert","input_preview":"x","entities":[{"kind":"domain","value":"evil.xyz"},{"kind":"bogus","value":"zzz"}]}');
select save_scan('{"scan_type":"url","risk_score":10,"risk_level":"low","category":"None","input_preview":"y","entities":[]}');
select save_chat('hi','hello');
select dashboard_stats() as alice_stats;

set request.jwt.sub = '22222222-2222-2222-2222-222222222222';
do $$ declare n int; begin
  select count(*) into n from scans; assert n = 0, 'bob can see alice scans';
  select count(*) into n from scan_results; assert n = 0, 'bob can see alice reports';
  select count(*) into n from threat_indicators; assert n = 0, 'bob can see alice indicators';
  select count(*) into n from chat_history; assert n = 0, 'bob can see alice chat';
  delete from scans; get diagnostics n = row_count; assert n = 0, 'bob deleted alice scans';
  assert (dashboard_stats()->>'total')::int = 0, 'bob stats leak';
  begin insert into scans (user_id, scan_type, risk_score, risk_level) values ('11111111-1111-1111-1111-111111111111','url',1,'low'); assert false, 'bob inserted as alice';
  exception when insufficient_privilege then null; end;
  raise notice 'RLS isolation: OK';
end $$;

set request.jwt.sub = '11111111-1111-1111-1111-111111111111';
do $$ declare n int; begin
  select count(*) into n from scans; assert n = 2, 'alice lost data';
  select count(*) into n from threat_indicators; assert n = 1, 'bogus indicator kind was stored';
  delete from scans where risk_level='high'; select count(*) into n from scan_results; assert n = 1, 'cascade failed';
  raise notice 'Owner access + cascade: OK';
end $$;

reset role; set role anon;
do $$ begin
  begin perform count(*) from scans; assert false, 'anon can read scans'; exception when insufficient_privilege then null; end;
  raise notice 'Anon blocked: OK';
end $$;
