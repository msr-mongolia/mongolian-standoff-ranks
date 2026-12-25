-- MSR Awards ceremony: room for the countdown, the opening film and the finale in the shared show state.
-- Only touches the awards tables. Existing rows keep their values. NOT APPLIED YET: run it before the ceremony page goes live.
alter table public.msr_awards_state add column if not exists clock jsonb;
alter table public.msr_awards_state drop constraint if exists msr_awards_state_phase_check;
alter table public.msr_awards_state add constraint msr_awards_state_phase_check check (phase = any (array['opening','countdown','film','award','lineup','nominee','suspense','winner','hall','finale']));
alter table public.msr_awards_state drop constraint if exists msr_awards_state_clock_check;
alter table public.msr_awards_state add constraint msr_awards_state_clock_check check (clock is null or (jsonb_typeof(clock) = 'object' and pg_column_size(clock) < 400));

-- Player of the Season has 14 nominees, so the editor's limit goes from 12 to 20, and the four added on 25 Dec 2026 join the list.
create or replace function public.msr_awards_set_nominees(p_award text, p_nicks text[]) returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if coalesce(array_length(p_nicks, 1), 0) > 20 then raise exception 'At most 20 nominees'; end if;
  delete from public.msr_awards_nominees where award_id = p_award;
  insert into public.msr_awards_nominees(award_id, nick, sort) select p_award, t.n, (t.o - 1)::int from unnest(p_nicks) with ordinality t(n, o);
  delete from public.msr_awards_winners w where w.award_id = p_award and not (w.winner = any (coalesce(p_nicks, '{}'))); end $function$;
insert into public.msr_awards_nominees(award_id, nick, sort) values ('player', 'Genius', 10), ('player', 'hatsugami', 11), ('player', 'Label', 12), ('player', 'Ovalen', 13) on conflict do nothing;
