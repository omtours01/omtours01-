-- OM Tours & Travels PostgreSQL / Supabase schema
create extension if not exists pgcrypto;

create table if not exists vehicle_categories (
  id uuid primary key default gen_random_uuid(), name text not null, sort_order integer default 0, created_at timestamptz default now()
);
create table if not exists vehicles (
  id uuid primary key default gen_random_uuid(), category_id uuid references vehicle_categories(id) on delete set null,
  name text not null, description text, capacity integer default 0, luggage_capacity integer default 0, ac boolean default true,
  images text[] default '{}', available boolean default true, featured boolean default false, sort_order integer default 0,
  specs text[] default '{}', created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists pricing_rules (
  id uuid primary key default gen_random_uuid(), vehicle_id uuid not null unique references vehicles(id) on delete cascade,
  trip_type text not null default 'Outstation', per_km numeric(12,2) default 0, minimum_km numeric(12,2) default 0,
  driver_allowance numeric(12,2) default 0, night_charges numeric(12,2) default 0, toll_charges numeric(12,2) default 0,
  parking_charges numeric(12,2) default 0, permit_charges numeric(12,2) default 0, extra_hour_charges numeric(12,2) default 0,
  fixed_package_price numeric(12,2) default 0, advance_amount numeric(12,2) default 0
);
create table if not exists bookings (
  id text primary key, customer_name text not null, mobile_number text not null, pickup_location text not null,
  destination text not null, travel_date date not null, return_date date, pickup_time text, passengers integer,
  vehicle_id uuid references vehicles(id), vehicle_name text, trip_type text, requirements text,
  status text not null default 'PENDING' check (status in ('PENDING','CONTACTED','CONFIRMED','CANCELLED')),
  admin_notes text default '', created_at timestamptz default now()
);
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(), customer_name text not null, rating integer not null check (rating between 1 and 5),
  description text not null, vehicle_id uuid references vehicles(id), service_id text,
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED')),
  featured boolean default false, created_at timestamptz default now()
);
create table if not exists website_settings (
  id text primary key default 'main', website_name text, headline text, hero_subtitle text, hero_images text[] default '{}',
  phone text, whatsapp text, email text, address text, map_query text, about text, announcement text,
  social_links jsonb default '{}', seo_title text, seo_description text
);
create table if not exists services (id text primary key, name text not null, description text, active boolean default true, sort_order integer default 0);
create table if not exists destinations (id text primary key, name text not null, description text, active boolean default true, sort_order integer default 0);
create table if not exists media (id uuid primary key default gen_random_uuid(), url text not null, name text, type text, created_at timestamptz default now());
create table if not exists admin_users (
  id uuid primary key default gen_random_uuid(), name text not null, email text unique not null,
  password_hash text not null, role text not null default 'ADMIN', active boolean default true
);

alter table vehicle_categories enable row level security;
alter table vehicles enable row level security;
alter table pricing_rules enable row level security;
alter table bookings enable row level security;
alter table reviews enable row level security;
alter table website_settings enable row level security;
alter table services enable row level security;
alter table destinations enable row level security;
alter table media enable row level security;
alter table admin_users enable row level security;

create policy "public read categories" on vehicle_categories for select using (true);
create policy "public read vehicles" on vehicles for select using (available);
create policy "public read public services" on services for select using (active);
create policy "public read destinations" on destinations for select using (active);
create policy "public read settings" on website_settings for select using (true);
create policy "public read approved reviews" on reviews for select using (status = 'APPROVED');
create policy "public insert reviews" on reviews for insert with check (status = 'PENDING');
create policy "public insert enquiries" on bookings for insert with check (status = 'PENDING');

-- Admin access: attach role via Supabase auth app_metadata.role = 'ADMIN' or 'SUPER_ADMIN'.
create policy "admin manage categories" on vehicle_categories for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('ADMIN','SUPER_ADMIN'));
create policy "admin manage vehicles" on vehicles for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('ADMIN','SUPER_ADMIN'));
create policy "admin manage pricing" on pricing_rules for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('ADMIN','SUPER_ADMIN'));
create policy "admin manage bookings" on bookings for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('ADMIN','SUPER_ADMIN'));
create policy "admin manage reviews" on reviews for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('ADMIN','SUPER_ADMIN'));
create policy "admin manage settings" on website_settings for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('ADMIN','SUPER_ADMIN'));
create policy "admin manage services" on services for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('ADMIN','SUPER_ADMIN'));
create policy "admin manage destinations" on destinations for all using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('ADMIN','SUPER_ADMIN'));

insert into vehicle_categories (id, name, sort_order) values
  ('00000000-0000-4000-8000-000000000001', '50 Seater Bus', 1),
  ('00000000-0000-4000-8000-000000000002', '30 Seater Bus', 2),
  ('00000000-0000-4000-8000-000000000003', '15 Seater Tempo Traveller', 3),
  ('00000000-0000-4000-8000-000000000004', 'Cars for Rent', 4)
on conflict (id) do nothing;

insert into vehicles (id, category_id, name, description, capacity, luggage_capacity, ac, images, available, featured, sort_order, specs) values
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'Executive 50 Seater Coach', 'Comfortable long-distance coach for events and group travel.', 50, 50, true, array['https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=85'], true, true, 1, array['Pushback or reclining seats', 'Air conditioning', 'Experienced driver']),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000002', 'Premium 30 Seater Bus', 'Compact group coach for outings, family trips and corporate travel.', 30, 30, true, array['https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=1200&q=85'], true, true, 2, array['Comfortable seating', 'Air conditioning', 'Music and microphone']),
  ('00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000003', '15 Seater Tempo Traveller', 'Flexible premium vehicle for family and small-group journeys.', 15, 12, true, array['https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1200&q=85'], true, true, 3, array['Pushback seats', 'Air conditioning', 'Charging points']),
  ('00000000-0000-4000-8000-000000000014', '00000000-0000-4000-8000-000000000004', 'Premium SUV', 'Private, comfortable travel for families and airport transfers.', 6, 4, true, array['https://images.unsplash.com/photo-1502877338535-766e1452684a?auto=format&fit=crop&w=1200&q=85'], true, true, 4, array['Comfortable seating', 'Air conditioning', 'Airport-ready'])
on conflict (id) do nothing;

insert into website_settings (id, website_name, headline, hero_subtitle, hero_images, phone, whatsapp, email, address, map_query, about, social_links, seo_title, seo_description)
values ('main', 'OM Tours & Travels', 'Every Journey Deserves Comfort.', 'Premium buses, Tempo Travellers and cars for family trips, weddings, corporate travel and outstation journeys.',
  array['https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=1800&q=85'],
  '+91 90671 59983', '919067159983', 'omtoursandtravel01@gmail.com', 'Chhatrapati Sambhajinagar, Maharashtra', 'Chhatrapati Sambhajinagar, Maharashtra',
  'OM Tours & Travels provides carefully planned, comfortable group travel with reliable vehicles and professional drivers.',
  '{"instagram":"","facebook":""}'::jsonb,
  'OM Tours & Travels | Premium Vehicle Rentals', 'Book buses, Tempo Travellers and cars for local, outstation and custom tours.')
on conflict (id) do nothing;

insert into services (id, name, description, active, sort_order) values
  ('service-local', 'Local travel', 'Comfortable local movement for guests and teams.', true, 1),
  ('service-outstation', 'Outstation trips', 'Reliable one-way and round-trip travel.', true, 2),
  ('service-family', 'Family tours', 'Thoughtfully planned family journeys.', true, 3),
  ('service-corporate', 'Corporate travel', 'Punctual transport for meetings and events.', true, 4),
  ('service-group', 'Group transportation', 'Coordinated transport for every group size.', true, 5),
  ('service-wedding', 'Wedding transportation', 'Elegant guest movement for your celebration.', true, 6),
  ('service-airport', 'Airport transfers', 'On-time airport pickup and drop service.', true, 7),
  ('service-custom', 'Custom tour packages', 'Itineraries built around your plans.', true, 8)
on conflict (id) do nothing;

insert into destinations (id, name, description, active, sort_order) values
  ('dest-ajanta', 'Ajanta', 'Heritage and caves', true, 1),
  ('dest-ellora', 'Ellora', 'Monuments and heritage', true, 2),
  ('dest-konkan', 'Konkan', 'Coastal escapes', true, 3)
on conflict (id) do nothing;
