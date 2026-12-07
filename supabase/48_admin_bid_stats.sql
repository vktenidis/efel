-- 48 (07/12, Billy): η Διαχείριση έδειχνε «0 προσφορές από 0 συλλόγους» στον ανοιχτό γύρο,
-- γιατί το RLS των bids δείχνει μόνο τις προσφορές του δικού σου συλλόγου και ο διοργανωτής δεν έχει σύλλογο.
-- Η συνάρτηση δίνει στον διοργανωτή μόνο το πλήθος (προσφορές, σύλλογοι), όχι ποσά ή παίκτες.
create or replace function efel_round_bid_stats()
returns json language plpgsql stable security definer set search_path = public as $$
declare r bid_rounds;
begin
  if not efel_is_admin() then raise exception 'Μόνο για τη διοργάνωση.'; end if;
  select * into r from bid_rounds where status = 'open' order by id desc limit 1;
  if not found then return null; end if;
  return (select json_build_object('round', r.no, 'n', count(*), 'clubs', count(distinct club_id)) from bids where round_id = r.id);
end $$;
revoke all on function efel_round_bid_stats() from public, anon;
grant execute on function efel_round_bid_stats() to authenticated;
