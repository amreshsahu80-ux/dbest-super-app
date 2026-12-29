-- Independent platform Super Admin identities. No member or partner identity references.
create table public.dbest_platform_super_admins (
 id uuid primary key default gen_random_uuid(),
 admin_id text not null unique,
 name text not null check (length(btrim(name)) between 1 and 160),
 email text not null unique check (email=lower(btrim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 mobile text,
 active boolean not null default true,
 created_by text not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 last_login_at timestamptz
);
create table public.dbest_platform_super_admin_challenges (
 admin_id uuid primary key references public.dbest_platform_super_admins(id),
 code_hash text not null,
 expires_at timestamptz not null,
 sent_at timestamptz not null,
 attempts integer not null default 0 check (attempts>=0)
);
create table public.dbest_platform_super_admin_sessions (
 token_hash text primary key,
 admin_id uuid not null references public.dbest_platform_super_admins(id),
 expires_at timestamptz not null,
 created_at timestamptz not null default now()
);
create index on public.dbest_platform_super_admin_sessions(admin_id);
create table public.dbest_platform_super_admin_audit (
 id bigint generated always as identity primary key,
 actor_type text not null,
 actor_id text not null,
 action text not null,
 target text,
 created_at timestamptz not null default now()
);
alter table public.dbest_platform_super_admins enable row level security;
alter table public.dbest_platform_super_admin_challenges enable row level security;
alter table public.dbest_platform_super_admin_sessions enable row level security;
alter table public.dbest_platform_super_admin_audit enable row level security;
revoke all on public.dbest_platform_super_admins,public.dbest_platform_super_admin_challenges,public.dbest_platform_super_admin_sessions,public.dbest_platform_super_admin_audit from public,anon,authenticated;
grant select,insert,update,delete on public.dbest_platform_super_admins,public.dbest_platform_super_admin_challenges,public.dbest_platform_super_admin_sessions,public.dbest_platform_super_admin_audit to service_role;
grant usage,select on sequence public.dbest_platform_super_admin_audit_id_seq to service_role;

create function public.dbest_super_admin_issue(p_email text,p_hash text) returns uuid
language plpgsql security invoker set search_path=public,pg_temp as $$
declare aid uuid; last_sent timestamptz;
begin
 select id into aid from public.dbest_platform_super_admins where email=p_email and active for update;
 if aid is null then return null; end if;
 select sent_at into last_sent from public.dbest_platform_super_admin_challenges where admin_id=aid;
 if last_sent is not null and last_sent>now()-interval '60 seconds' then return null; end if;
 insert into public.dbest_platform_super_admin_challenges(admin_id,code_hash,expires_at,sent_at,attempts)
 values(aid,p_hash,now()+interval '10 minutes',now(),0)
 on conflict(admin_id) do update set code_hash=excluded.code_hash,expires_at=excluded.expires_at,sent_at=excluded.sent_at,attempts=0;
 return aid;
end $$;
create function public.dbest_super_admin_verify(p_email text,p_hash text,p_token_hash text) returns uuid
language plpgsql security invoker set search_path=public,pg_temp as $$
declare aid uuid; c public.dbest_platform_super_admin_challenges%rowtype;
begin
 select id into aid from public.dbest_platform_super_admins where email=p_email and active for update;
 if aid is null then return null; end if;
 select * into c from public.dbest_platform_super_admin_challenges where admin_id=aid for update;
 if not found or c.expires_at<=now() or c.attempts>=5 then return null; end if;
 if c.code_hash<>p_hash then
  update public.dbest_platform_super_admin_challenges set attempts=attempts+1 where admin_id=aid;
  return null;
 end if;
 delete from public.dbest_platform_super_admin_challenges where admin_id=aid;
 insert into public.dbest_platform_super_admin_sessions(token_hash,admin_id,expires_at)
 values(p_token_hash,aid,now()+interval '8 hours');
 update public.dbest_platform_super_admins set last_login_at=now() where id=aid;
 insert into public.dbest_platform_super_admin_audit(actor_type,actor_id,action) values('super_admin',aid::text,'login');
 return aid;
end $$;
create function public.dbest_super_admin_authorize(p_token_hash text,p_action text) returns uuid
language plpgsql security invoker set search_path=public,pg_temp as $$
declare aid uuid;
begin
 select a.id into aid from public.dbest_platform_super_admin_sessions s
 join public.dbest_platform_super_admins a on a.id=s.admin_id
 where s.token_hash=p_token_hash and s.expires_at>now() and a.active;
 if aid is null then return null; end if;
 insert into public.dbest_platform_super_admin_audit(actor_type,actor_id,action) values('super_admin',aid::text,left(p_action,120));
 return aid;
end $$;
create function public.dbest_super_admin_set_active(p_id uuid,p_active boolean,p_owner text) returns boolean
language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 update public.dbest_platform_super_admins set active=p_active,updated_at=now() where id=p_id;
 if not found then return false; end if;
 if not p_active then
  delete from public.dbest_platform_super_admin_sessions where admin_id=p_id;
  delete from public.dbest_platform_super_admin_challenges where admin_id=p_id;
 end if;
 insert into public.dbest_platform_super_admin_audit(actor_type,actor_id,action,target)
 values('owner',p_owner,case when p_active then 'enable' else 'disable' end,p_id::text);
 return true;
end $$;
revoke all on function public.dbest_super_admin_issue(text,text),public.dbest_super_admin_verify(text,text,text),public.dbest_super_admin_authorize(text,text),public.dbest_super_admin_set_active(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.dbest_super_admin_issue(text,text),public.dbest_super_admin_verify(text,text,text),public.dbest_super_admin_authorize(text,text),public.dbest_super_admin_set_active(uuid,boolean,text) to service_role;

create function public.dbest_super_admin_create(p_name text,p_email text,p_mobile text,p_owner text) returns uuid
language plpgsql security invoker set search_path=public,pg_temp as $$
declare aid uuid;
begin
 insert into public.dbest_platform_super_admins(admin_id,name,email,mobile,created_by)
 values('SA-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,16)),btrim(p_name),lower(btrim(p_email)),nullif(btrim(p_mobile),''),p_owner)
 returning id into aid;
 insert into public.dbest_platform_super_admin_audit(actor_type,actor_id,action,target) values('owner',p_owner,'create',aid::text);
 return aid;
end $$;
revoke all on function public.dbest_super_admin_create(text,text,text,text) from public,anon,authenticated;
grant execute on function public.dbest_super_admin_create(text,text,text,text) to service_role;
