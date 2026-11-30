-- Ζωντανές ρυθμίσεις, λίγκες και σύλλογοι (30/11/2026)
delete from config;
insert into config(key,value) values
('activation_hours','72'),('assistant_daily_limit','20'),('bids_per_round','8'),('budget','500000'),('catalog_min_ovr','70'),
('contract_seasons','2'),('counter_rounds','4'),('cover_max_ovr','65'),('draw_bonus','6000'),
('efb_gp','{"64":5000,"65":7000,"66":8000,"67":9000,"68":10000,"69":12000,"70":15000,"71":18000,"72":22000,"73":28000,"74":35000,"75":45000,"76":55000,"77":70000,"78":90000,"79":110000,"80":130000,"81":150000,"82":220000,"83":300000,"84":420000,"85":450000}'),
('efel_ratio','1'),('forfeit_days','3'),('forfeit_mode','"sim"'),('friendly_fee','4000'),('friendly_pair_week_max','1'),('friendly_week_max','3'),
('friendly_win','2000'),('home_gate','3000'),('max_roster','30'),('md_every_days','3'),('min_price','5000'),('min_zone','{"GK":2,"DEF":5,"FWD":3,"MID":5}'),
('npc_cooldown_days','21'),('npc_max_raise_pct','30'),('npc_offers_week','2'),('npc_pay_pct','120'),('offer_hours','72'),('phase','"season"'),
('prizes','[120000,90000,70000,55000,45000,35000,30000,25000]'),('quota','{"GK":4,"DEF":10,"FWD":8,"MID":10}'),('renew_pct','30'),('report_days','4'),
('reserve_to','18'),('rule_version','"2026-11-26"'),('season_no','1'),('season_start','"2026-11-07"'),('squad_target','25'),('win_bonus','18000'),
('window_auto','true'),('window_days','7'),('window_mid_after_md','9'),('window_open','false');
delete from leagues;
insert into leagues(id,name,kind,sort) values (1,'EFEL Premier','human',1),(2,'EFEL Europa','auto',2),(3,'EFEL Classic','auto',3);
delete from clubs;
insert into clubs(id,league_id,name,abbr,color,is_auto,status,budget) values
(1,1,'Real Madrid','RMA','#d6a72a',false,'seeking_manager',500000),(2,1,'Barcelona','BAR','#a50044',false,'seeking_manager',500000),
(3,1,'Manchester City','MCI','#6cabdd',false,'seeking_manager',500000),(4,1,'Bayern München','BAY','#0066b2',false,'seeking_manager',500000),
(5,1,'Liverpool','LIV','#c8102e',false,'seeking_manager',500000),(6,1,'Arsenal','ARS','#ef0107',false,'seeking_manager',500000),
(7,1,'Paris Saint-Germain','PSG','#004170',false,'seeking_manager',500000),(8,1,'Inter','INT','#111111',false,'seeking_manager',500000),
(9,2,'Juventus','JUV','#333333',true,'active',500000),(10,2,'Chelsea','CHE','#034694',true,'active',500000),(11,2,'AC Milan','MIL','#c00000',true,'active',500000),
(12,2,'Atlético Madrid','ATM','#cb3524',true,'active',500000),(13,2,'Borussia Dortmund','BVB','#f5c400',true,'active',500000),(14,2,'Napoli','NAP','#12a0d7',true,'active',500000),
(15,2,'Manchester United','MUN','#da291c',true,'active',500000),(16,2,'Tottenham','TOT','#132257',true,'active',500000),
(17,3,'Benfica','SLB','#e30613',true,'active',500000),(18,3,'FC Porto','POR','#00428c',true,'active',500000),(19,3,'Ajax','AJA','#d2122e',true,'active',500000),
(20,3,'Olympiacos','OLY','#e2001a',true,'active',500000),(21,3,'Panathinaikos','PAO','#007a3d',true,'active',500000),(22,3,'PAOK','PAOK','#1c1c1c',true,'active',500000),
(23,3,'AEK Athens','AEK','#f7d117',true,'active',500000),(24,3,'Celtic','CEL','#008c4a',true,'active',500000);
select setval('clubs_id_seq',24); select setval('leagues_id_seq',3);
create schema if not exists efel_backup;
-- admin (Billy) + 8 εικονικοί managers
insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000000000','admin@sim');
update profiles set is_admin=true, display_name='Admin' where id='00000000-0000-4000-8000-000000000000';
