#!/bin/bash
# Πίνακας σεναρίων. Κάθε γραμμή: όνομα | ορίσματα
cd /home/claude/sim
cat > jobs.txt <<'J'
A_mixed_1|--scenario mixed --seed 11
A_mixed_2|--scenario mixed --seed 12
A_mixed_3|--scenario mixed --seed 13
A_mixed_4|--scenario mixed --seed 14
A_base_1|--scenario baseline --seed 21
A_base_2|--scenario baseline --seed 22
A_base_3|--scenario baseline --seed 23
A_base_4|--scenario baseline --seed 24
A_stars_1|--scenario stars --seed 31
A_stars_2|--scenario stars --seed 32
A_stars_3|--scenario stars --seed 33
A_sharks_1|--scenario sharks --seed 41
A_sharks_2|--scenario sharks --seed 42
A_sharks_3|--scenario sharks --seed 43
A_attr_1|--scenario attrition --seed 51
A_attr_2|--scenario attrition --seed 52
A_attr_3|--scenario attrition --seed 53
A_misers_1|--scenario misers --seed 61
A_misers_2|--scenario misers --seed 62
A_misers_3|--scenario misers --seed 63
B_mixed_1|--scenario mixed --seed 11 --patch fix_auto.sql
B_mixed_2|--scenario mixed --seed 12 --patch fix_auto.sql
B_mixed_3|--scenario mixed --seed 13 --patch fix_auto.sql
B_base_1|--scenario baseline --seed 21 --patch fix_auto.sql
B_base_2|--scenario baseline --seed 22 --patch fix_auto.sql
B_base_3|--scenario baseline --seed 23 --patch fix_auto.sql
B_sharks_1|--scenario sharks --seed 41 --patch fix_auto.sql
B_sharks_2|--scenario sharks --seed 42 --patch fix_auto.sql
B_sharks_3|--scenario sharks --seed 43 --patch fix_auto.sql
C_bud400_1|--scenario baseline --seed 21 --patch fix_auto.sql --set budget=400000
C_bud400_2|--scenario mixed --seed 12 --patch fix_auto.sql --set budget=400000
C_bud650_1|--scenario baseline --seed 21 --patch fix_auto.sql --set budget=650000
C_bud650_2|--scenario mixed --seed 12 --patch fix_auto.sql --set budget=650000
C_win12_1|--scenario baseline --seed 22 --patch fix_auto.sql --set win_bonus=12000 --set draw_bonus=4000
C_win12_2|--scenario mixed --seed 13 --patch fix_auto.sql --set win_bonus=12000 --set draw_bonus=4000
C_fr2_1|--scenario sharks --seed 41 --patch fix_auto.sql --set friendly_fee=2000 --set friendly_week_max=2
C_fr2_2|--scenario mixed --seed 11 --patch fix_auto.sql --set friendly_fee=2000 --set friendly_week_max=2
C_flat_1|--scenario baseline --seed 23 --patch fix_auto.sql --set prizes=[80000,70000,60000,55000,50000,45000,40000,35000]
C_flat_2|--scenario stars --seed 31 --patch fix_auto.sql --set prizes=[80000,70000,60000,55000,50000,45000,40000,35000]
C_npc100_1|--scenario sharks --seed 42 --patch fix_auto.sql --set npc_pay_pct=100
C_npc100_2|--scenario mixed --seed 14 --patch fix_auto.sql --set npc_pay_pct=100
J
run() { name="${1%%|*}"; args="${1#*|}"; python3 sim.py $args --out out2/$name.json > logs2/$name.log 2>&1; echo "$name $(tail -1 logs2/$name.log)"; }
export -f run
mkdir -p out2 logs2
cat jobs.txt | xargs -P 2 -I{} bash -c 'run "{}"' > batch_progress2.txt 2>&1
echo DONE >> batch_progress2.txt
