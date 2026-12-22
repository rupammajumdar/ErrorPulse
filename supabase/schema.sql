Build the Log Mistake page in src/pages/LogMistake.jsx. It should include:

A clean drag-and-drop image upload box (with image preview) for a mock test question or rough sheet photo.

Dropdown for Subject (Physics, Chemistry, Maths) and an optional short text input ('What did you think went wrong?').

An 'Analyze with AI' button with a loading skeleton/spinner that calls analyzeMistakeImage().

Once analyzed, display an editable AI Diagnosis Card showing the detected Chapter, Category badge (color-coded), Sub-tag, Mistake Summary, and Fix Tip, with a 'Save to Vault' button that saves the record to Supabase (or localStorage fallback for testing)."-- ErrorPulse PostgreSQL Schema for Supabase
-- Run this entire script in the Supabase Dashboard -> SQL Editor.

-- 1. Tests Table
create table if not exists public.tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  test_name text not null,
  test_date date not null default current_date,
  total_marks int not null check (total_marks > 0),
  -- Note: JEE scores can be negative due to negative marking, so no >= 0 constraint.
  score int not null check (score <= total_marks),
  created_at timestamptz not null default now()
);

-- 2. Mistakes Table
create table if not exists public.mistakes (
  id uuid primary key default gen_random_uuid(),
  test_id uuid references public.tests(id) on delete set null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  image_url text,
  subject text not null check (subject in ('Physics', 'Chemistry', 'Maths')),
  chapter text not null,
  category text not null check (
    category in (
      'Concept Gap',
      'Calculation Error',
      'Reading Error',
      'Panic / Time Pressure'
    )
  ),
  sub_tag text,
  student_mistake_summary text not null,
  fix_tip text,
  created_at timestamptz not null default now()
);

-- 3. Helpful Indexes
create index if not exists idx_tests_user_id on public.tests(user_id);
create index if not exists idx_tests_test_date on public.tests(test_date desc);

create index if not exists idx_mistakes_user_id on public.mistakes(user_id);
create index if not exists idx_mistakes_test_id on public.mistakes(test_id);
create index if not exists idx_mistakes_subject on public.mistakes(subject);
create index if not exists idx_mistakes_category on public.mistakes(category);
create index if not exists idx_mistakes_created_at on public.mistakes(created_at desc);

-- 4. Enable Row Level Security (RLS)
alter table public.tests enable row level security;
alter table public.mistakes enable row level security;

-- 5. RLS Policies for public.tests
create policy "Users can view their own tests"
  on public.tests
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own tests"
  on public.tests
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own tests"
  on public.tests
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own tests"
  on public.tests
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 6. RLS Policies for public.mistakes
create policy "Users can view their own mistakes"
  on public.mistakes
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own mistakes"
  on public.mistakes
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own mistakes"
  on public.mistakes
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own mistakes"
  on public.mistakes
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 7. Public Storage Bucket: mistake-images
insert into storage.buckets (id, name, public)
values ('mistake-images', 'mistake-images', true)
on conflict (id) do update set public = true;

-- Storage RLS Policies (upload paths should follow: {user_id}/{filename})
create policy "Public read access for mistake images"
  on storage.objects
  for select
  to public
  using (bucket_id = 'mistake-images');

create policy "Users can upload their own mistake images"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'mistake-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can update their own mistake images"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'mistake-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'mistake-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete their own mistake images"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'mistake-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
