-- ClassRescue Relational Supabase Schema
-- Execute this script once in your Supabase Dashboard -> SQL Editor.
-- Safe to re-run (idempotent) and immediately reloads PostgREST schema cache.

-- 1. Teachers directory
create table if not exists public.teachers (
  id text primary key,
  name text not null unique check (length(trim(name)) > 0),
  department text not null default 'Computer Engineering',
  subjects jsonb not null default '[]'::jsonb,
  secondary_subjects jsonb not null default '[]'::jsonb,
  free_periods jsonb not null default '[]'::jsonb,
  unavailable_windows jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Rooms & Labs directory
create table if not exists public.rooms (
  id text primary key,
  name text not null unique check (length(trim(name)) > 0),
  room_kind text not null check (room_kind in ('classroom', 'lab')),
  capacity integer not null default 60 check (capacity > 0),
  has_pcs boolean not null default false,
  free_periods jsonb not null default '[]'::jsonb,
  unavailable_windows jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Disruptions log
create table if not exists public.disruptions (
  id text primary key,
  prompt text not null check (length(trim(prompt)) > 0),
  parsed jsonb not null,
  outcome text not null check (outcome in ('rescued', 'partial', 'unresolvable', 'no_impact', 'unrecognized')),
  summary text not null,
  clash_checks jsonb not null default '[]'::jsonb,
  all_clashes_passed boolean not null default true,
  target_classes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 4. Live Timetable Entries (linked to teachers, rooms, and latest disruption)
create table if not exists public.timetable_entries (
  id text primary key,
  start_time text not null,
  end_time text not null,
  class_name text not null check (length(trim(class_name)) > 0),
  subject text not null check (length(trim(subject)) > 0),
  teacher_id text references public.teachers(id) on update cascade on delete set null,
  faculty text not null check (length(trim(faculty)) > 0),
  room_id text references public.rooms(id) on update cascade on delete set null,
  room text not null check (length(trim(room)) > 0),
  requires_lab boolean not null default false,
  status text not null default 'scheduled' check (status in ('scheduled', 'repaired', 'affected', 'unresolvable')),
  original_faculty text,
  original_room text,
  repair_reason text,
  last_disruption_id text references public.disruptions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_timetable_valid_slot check (start_time < end_time)
);

-- 5. Timetable Changes (relational audit records per affected entry)
create table if not exists public.timetable_changes (
  id text primary key,
  disruption_id text not null references public.disruptions(id) on delete cascade,
  timetable_entry_id text not null references public.timetable_entries(id) on delete cascade,
  class_name text not null,
  subject text not null,
  start_time text not null,
  end_time text not null,
  disruption_type text not null check (disruption_type in ('faculty', 'room')),
  disrupted_target text not null,
  before_faculty text not null,
  before_room text not null,
  after_faculty text not null,
  after_room text not null,
  replacement_name text,
  resolved boolean not null default false,
  explanation text not null,
  candidates jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 6. Student Notifications
create table if not exists public.student_notifications (
  id text primary key,
  disruption_id text references public.disruptions(id) on delete set null,
  target_classes jsonb not null default '[]'::jsonb,
  title text not null check (length(trim(title)) > 0),
  message text not null check (length(trim(message)) > 0),
  severity text not null default 'info' check (severity in ('info', 'warning', 'urgent')),
  status text not null default 'draft' check (status in ('draft', 'sent')),
  channel text not null default 'WhatsApp / SMS' check (channel in ('WhatsApp / SMS', 'Notice Board', 'Email')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Coordinator & Engine Settings
create table if not exists public.app_settings (
  id text primary key,
  strict_lab_requirement boolean not null default true,
  strict_subject_match boolean not null default true,
  coordinator_name text not null default 'Dr. A. Sharma',
  department_name text not null default 'Computer Engineering',
  college_day_start text not null default '10:00',
  college_day_end text not null default '13:00',
  updated_at timestamptz not null default now()
);

-- Helpful relational indexes
create index if not exists idx_timetable_start_time on public.timetable_entries(start_time);
create index if not exists idx_timetable_teacher_id on public.timetable_entries(teacher_id);
create index if not exists idx_timetable_room_id on public.timetable_entries(room_id);
create index if not exists idx_changes_disruption_id on public.timetable_changes(disruption_id);
create index if not exists idx_changes_entry_id on public.timetable_changes(timetable_entry_id);
create index if not exists idx_notifications_disruption_id on public.student_notifications(disruption_id);
create index if not exists idx_disruptions_created_at on public.disruptions(created_at desc);

-- Enable Row Level Security on all tables
alter table public.teachers enable row level security;
alter table public.rooms enable row level security;
alter table public.disruptions enable row level security;
alter table public.timetable_entries enable row level security;
alter table public.timetable_changes enable row level security;
alter table public.student_notifications enable row level security;
alter table public.app_settings enable row level security;

-- Scoped coordinator policies allowing publishable/anon key full workspace CRUD
-- with table-level CHECK constraints enforcing data integrity.
-- For multi-user production auth, restrict USING/WITH CHECK to authenticated coordinator roles.
drop policy if exists "ClassRescue teachers access" on public.teachers;
create policy "ClassRescue teachers access" on public.teachers
  for all to anon, authenticated
  using (true)
  with check (length(trim(name)) > 0);

drop policy if exists "ClassRescue rooms access" on public.rooms;
create policy "ClassRescue rooms access" on public.rooms
  for all to anon, authenticated
  using (true)
  with check (length(trim(name)) > 0 and capacity > 0);

drop policy if exists "ClassRescue disruptions access" on public.disruptions;
create policy "ClassRescue disruptions access" on public.disruptions
  for all to anon, authenticated
  using (true)
  with check (length(trim(prompt)) > 0);

drop policy if exists "ClassRescue timetable_entries access" on public.timetable_entries;
create policy "ClassRescue timetable_entries access" on public.timetable_entries
  for all to anon, authenticated
  using (true)
  with check (start_time < end_time and length(trim(class_name)) > 0 and length(trim(subject)) > 0);

drop policy if exists "ClassRescue timetable_changes access" on public.timetable_changes;
create policy "ClassRescue timetable_changes access" on public.timetable_changes
  for all to anon, authenticated
  using (true)
  with check (length(trim(disrupted_target)) > 0);

drop policy if exists "ClassRescue student_notifications access" on public.student_notifications;
create policy "ClassRescue student_notifications access" on public.student_notifications
  for all to anon, authenticated
  using (true)
  with check (length(trim(title)) > 0 and length(trim(message)) > 0);

drop policy if exists "ClassRescue app_settings access" on public.app_settings;
create policy "ClassRescue app_settings access" on public.app_settings
  for all to anon, authenticated
  using (true)
  with check (length(trim(coordinator_name)) > 0);

-- Seed exact initial sample teachers, rooms, timetable & settings (idempotent)
insert into public.teachers (id, name, department, subjects, secondary_subjects, free_periods, unavailable_windows)
values
  ('res-fac-joshi', 'Joshi', 'Computer Engineering', '["Maths","Discrete Maths"]'::jsonb, '["DSA","DBMS Lab"]'::jsonb, '[{"start":"10:00","end":"12:00"}]'::jsonb, '[]'::jsonb),
  ('res-fac-deshmukh', 'Deshmukh', 'Computer Engineering', '["DSA","DBMS","DBMS Lab","Maths"]'::jsonb, '[]'::jsonb, '[{"start":"11:00","end":"13:00"}]'::jsonb, '[]'::jsonb),
  ('res-fac-patil', 'Patil', 'Computer Engineering', '["DSA","Algorithms"]'::jsonb, '[]'::jsonb, '[{"start":"12:00","end":"13:00"}]'::jsonb, '[]'::jsonb),
  ('res-fac-kulkarni', 'Kulkarni', 'Computer Engineering', '["DBMS Lab","DBMS","SQL"]'::jsonb, '[]'::jsonb, '[{"start":"10:00","end":"11:00"},{"start":"12:00","end":"13:00"}]'::jsonb, '[]'::jsonb)
on conflict (id) do nothing;

insert into public.rooms (id, name, room_kind, capacity, has_pcs, free_periods, unavailable_windows)
values
  ('res-room-301', '301', 'classroom', 60, false, '[{"start":"11:00","end":"13:00"}]'::jsonb, '[]'::jsonb),
  ('res-room-302', '302', 'classroom', 60, false, '[{"start":"10:00","end":"11:00"}]'::jsonb, '[]'::jsonb),
  ('res-room-303', '303', 'classroom', 60, false, '[{"start":"10:00","end":"13:00"}]'::jsonb, '[]'::jsonb),
  ('res-room-lab2', 'Lab 2', 'lab', 30, true, '[{"start":"10:00","end":"11:00"},{"start":"12:00","end":"13:00"}]'::jsonb, '[]'::jsonb),
  ('res-room-lab1', 'Lab 1', 'lab', 30, true, '[{"start":"10:00","end":"13:00"}]'::jsonb, '[]'::jsonb)
on conflict (id) do nothing;

insert into public.timetable_entries (id, start_time, end_time, class_name, subject, teacher_id, faculty, room_id, room, requires_lab, status)
values
  ('tt-sya-dsa-10', '10:00', '11:00', 'SY-A', 'DSA', 'res-fac-patil', 'Patil', 'res-room-301', '301', false, 'scheduled'),
  ('tt-sya-dbms-11', '11:00', '12:00', 'SY-A', 'DBMS Lab', 'res-fac-kulkarni', 'Kulkarni', 'res-room-lab2', 'Lab 2', true, 'scheduled'),
  ('tt-syb-dsa-11', '11:00', '12:00', 'SY-B', 'DSA', 'res-fac-patil', 'Patil', 'res-room-302', '302', false, 'scheduled'),
  ('tt-syb-maths-12', '12:00', '13:00', 'SY-B', 'Maths', 'res-fac-joshi', 'Joshi', 'res-room-302', '302', false, 'scheduled')
on conflict (id) do nothing;

insert into public.app_settings (id, strict_lab_requirement, strict_subject_match, coordinator_name, department_name, college_day_start, college_day_end)
values
  ('default', true, true, 'Dr. A. Sharma', 'Computer Engineering', '10:00', '13:00')
on conflict (id) do nothing;

-- Force PostgREST to reload schema cache immediately
notify pgrst, 'reload schema';
