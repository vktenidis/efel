import re
s=open('allfuncs.sql',encoding='utf-8').read()
parts=[p for p in re.split(r'(?=CREATE OR REPLACE FUNCTION )',s) if p.startswith('CREATE')]
out=['''-- Ελεγχόμενο ρολόι για την προσομοίωση: now()/current_date/clock_timestamp() → sim_now()/sim_today()
create table if not exists public.sim_clock(id int primary key default 1, t timestamptz not null);
insert into public.sim_clock values (1, now()) on conflict (id) do nothing;
create or replace function public.sim_now() returns timestamptz language sql stable as $$ select t from public.sim_clock where id=1 $$;
create or replace function public.sim_today() returns date language sql stable as $$ select (t at time zone 'UTC')::date from public.sim_clock where id=1 $$;
''']
n=0
for p in parts:
    q=p.rstrip()
    q2=re.sub(r'\bclock_timestamp\(\)','public.sim_now()',q)
    q2=re.sub(r'(?<![a-z_\.])now\(\)','public.sim_now()',q2)
    q2=re.sub(r'\bcurrent_date\b','public.sim_today()',q2)
    if q2!=q:
        n+=1; out.append(q2+';\n')
open('03_simclock.sql','w',encoding='utf-8').write('\n'.join(out))
print('rewritten',n)
