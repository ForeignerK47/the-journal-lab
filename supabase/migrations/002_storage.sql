begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('screens','screens',false,5242880,array['image/webp','image/jpeg','image/png']);
create policy journal_files on storage.objects for all to authenticated
using (bucket_id='screens' and (storage.foldername(name))[1]=auth.uid()::text and public.is_owner())
with check (bucket_id='screens' and (storage.foldername(name))[1]=auth.uid()::text and public.is_owner());
commit;
