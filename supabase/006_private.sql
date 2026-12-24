-- Dedicated MPlace project only. Review grants before applying.
begin;
revoke all on all tables in schema public from public,anon,authenticated;
revoke execute on all functions in schema public from public,anon,authenticated;
alter default privileges in schema public revoke all on tables from anon,authenticated;
alter default privileges in schema public revoke execute on functions from public,anon,authenticated;
do $$ begin
 if to_regclass('public.contents') is not null then
  alter table public.contents alter column status set default 'needs_review';
 end if;
end $$;
update storage.buckets set public=false where id='videos';
create policy private_legacy_media on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id <> 'videos') with check(bucket_id <> 'videos');
create table public.editorial(
 id int primary key check(id=1), revision bigint not null default 0,
 body jsonb not null
);
alter table public.editorial enable row level security;
revoke all on public.editorial from public,anon,authenticated;
grant select,update on public.editorial to service_role;
insert into public.editorial values(1,0,'{"viewers":[],"groups":[],"collections":[],"requests":[],"reports":[],"audit":[]}');
commit;
