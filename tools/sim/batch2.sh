#!/bin/bash
cd /home/claude/sim
while ! grep -q DONE batch_progress2.txt; do sleep 10; done
cat > jobs2.txt <<'J'
D_mixed_1|--scenario mixed --seed 11 --patch fix_auto.sql --patch fix_rules.sql
D_mixed_2|--scenario mixed --seed 12 --patch fix_auto.sql --patch fix_rules.sql
D_mixed_3|--scenario mixed --seed 13 --patch fix_auto.sql --patch fix_rules.sql
D_sharks_1|--scenario sharks --seed 41 --patch fix_auto.sql --patch fix_rules.sql
D_sharks_2|--scenario sharks --seed 42 --patch fix_auto.sql --patch fix_rules.sql
D_sharks_3|--scenario sharks --seed 43 --patch fix_auto.sql --patch fix_rules.sql
D_attr_1|--scenario attrition --seed 51 --patch fix_auto.sql --patch fix_rules.sql
D_attr_2|--scenario attrition --seed 52 --patch fix_auto.sql --patch fix_rules.sql
D_long_1|--scenario baseline --seed 71 --patch fix_auto.sql --patch fix_rules.sql --seasons 4
D_long_2|--scenario mixed --seed 72 --patch fix_auto.sql --patch fix_rules.sql --seasons 4
J
run() { name="${1%%|*}"; args="${1#*|}"; python3 sim.py $args --out out2/$name.json > logs2/$name.log 2>&1; echo "$name $(tail -1 logs2/$name.log)"; }
export -f run
cat jobs2.txt | xargs -P 2 -I{} bash -c 'run "{}"' > batch2_progress2.txt 2>&1
echo DONE >> batch2_progress2.txt
