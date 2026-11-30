import re,sys
s=open(sys.argv[1],encoding='utf-8').read()
s=re.sub(r'\bclock_timestamp\(\)','public.sim_now()',s)
s=re.sub(r'(?<![a-z_\.])now\(\)','public.sim_now()',s)
s=re.sub(r'\bcurrent_date\b','public.sim_today()',s)
sys.stdout.write(s)
