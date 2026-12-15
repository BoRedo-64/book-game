-- One-off migration for an existing database: the Double XP shop boost can give up to
-- ~290 XP in one log, so raise the hand-edit alarm from 200 to 350.
-- Run once in Supabase → SQL Editor. (schema.sql already includes it for fresh installs.)
create or replace function public.check_stats() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'monsters' then
    if new.xp - (case when tg_op = 'INSERT' then 0 else old.xp end) > 350 then
      perform flag(new.owner, 'xp_jump', current_date, new.xp - (case when tg_op = 'INSERT' then 0 else old.xp end));
    end if;
  elsif new.total_pages - old.total_pages > 100 then
    perform flag(new.id, 'pages_jump', current_date, new.total_pages - old.total_pages);
  end if;
  return new;
end $$;
