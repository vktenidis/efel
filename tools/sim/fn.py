import sys,re
s=open('/home/claude/sim/allfuncs.sql',encoding='utf-8').read()
parts=re.split(r'(?=CREATE OR REPLACE FUNCTION )',s)
for n in sys.argv[1:]:
    for p in parts:
        if p.startswith('CREATE OR REPLACE FUNCTION public.'+n+'('):
            body=p.split('AS $function$',1)[1].rsplit('$function$',1)[0]
            print('### '+n+' '+p.split('\n')[0][34+len(n):]); print(body.strip())
