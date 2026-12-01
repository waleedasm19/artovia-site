-- يوريا (2026-12-01): مساعد إرتوفيا الذكي. محادثات كل عضو خاصة به، وحدّ يومي عام للأسئلة بتوقيت الرياض.
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default 'محادثة جديدة' check (char_length(title) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_conversations_user_idx on public.ai_conversations (user_id, updated_at desc);
alter table public.ai_conversations enable row level security;

create table if not exists public.ai_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','model')),
  content text not null check (char_length(content) <= 20000),
  sources jsonb not null default '[]'::jsonb,
  tokens int,
  created_at timestamptz not null default now()
);
create index if not exists ai_messages_conv_idx on public.ai_messages (conversation_id, id);
alter table public.ai_messages enable row level security;

-- العضو يقرأ محادثاته ويعيد تسميتها ويحذفها فقط؛ الكتابة من الدالة (service role)
drop policy if exists "ai_conv: own read" on public.ai_conversations;
drop policy if exists "ai_conv: own update" on public.ai_conversations;
drop policy if exists "ai_conv: own delete" on public.ai_conversations;
drop policy if exists "ai_msg: own read" on public.ai_messages;
create policy "ai_conv: own read" on public.ai_conversations for select to authenticated using (user_id = auth.uid());
create policy "ai_conv: own update" on public.ai_conversations for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "ai_conv: own delete" on public.ai_conversations for delete to authenticated using (user_id = auth.uid());
create policy "ai_msg: own read" on public.ai_messages for select to authenticated using (user_id = auth.uid());
revoke all on public.ai_conversations, public.ai_messages from anon, authenticated;
grant select, update (title), delete on public.ai_conversations to authenticated;
grant select on public.ai_messages to authenticated;
revoke all on sequence public.ai_messages_id_seq from anon, authenticated;

create table if not exists public.ai_usage_daily (
  day date primary key,
  count int not null default 0
);
alter table public.ai_usage_daily enable row level security;
revoke all on public.ai_usage_daily from anon, authenticated;

-- يأخذ سؤالًا من رصيد اليوم ذرّيًّا؛ يعيد العدد بعد الأخذ، أو -1 إن بلغ الحد
create or replace function public.ai_take_quota(cap int default 1000) returns int
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Asia/Riyadh')::date; n int;
begin
  insert into public.ai_usage_daily as u (day, count) values (d, 1)
  on conflict (day) do update set count = u.count + 1 where u.count < cap
  returning u.count into n;
  return coalesce(n, -1);
end $$;
-- يعيد السؤال إن فشل النموذج
create or replace function public.ai_refund_quota() returns void
language sql security definer set search_path = public as $$
  update public.ai_usage_daily set count = greatest(count - 1, 0) where day = (now() at time zone 'Asia/Riyadh')::date;
$$;
revoke execute on function public.ai_take_quota(int) from public, anon, authenticated;
revoke execute on function public.ai_refund_quota() from public, anon, authenticated;
grant execute on function public.ai_take_quota(int) to service_role;
grant execute on function public.ai_refund_quota() to service_role;
