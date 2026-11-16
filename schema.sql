-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- USERS TABLE
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('Admin', 'Supervisor', 'Collector', 'Citizen')),
    phone TEXT,
    eco_points INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- SCHEDULES TABLE
CREATE TABLE IF NOT EXISTS public.schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    division TEXT NOT NULL,
    date TEXT NOT NULL,
    time_slot TEXT DEFAULT '08:00 AM - 11:30 AM',
    waste_type TEXT DEFAULT 'General Waste',
    truck TEXT NOT NULL DEFAULT 'TRK-001',
    collector TEXT DEFAULT 'Kamal Perera',
    status TEXT NOT NULL DEFAULT 'Scheduled',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- REQUESTS / ISSUES TABLE
CREATE TABLE IF NOT EXISTS public.requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    citizen_id UUID REFERENCES public.users(id),
    request_type TEXT NOT NULL CHECK (request_type IN ('collection', 'issue', 'feedback')),
    description TEXT,
    status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Resolved')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- TRUCKS TABLE
CREATE TABLE IF NOT EXISTS public.trucks (
    id TEXT PRIMARY KEY,
    division TEXT NOT NULL,
    driver TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Active',
    gps_active BOOLEAN DEFAULT false,
    speed TEXT DEFAULT '0 km/h',
    current_location TEXT DEFAULT 'Municipal Depot',
    next_stop TEXT DEFAULT '',
    bins_collected TEXT DEFAULT '0 / 0',
    plate_no TEXT DEFAULT '',
    color TEXT DEFAULT '#10b981',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ROUTES TABLE
CREATE TABLE IF NOT EXISTS public.routes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    division TEXT NOT NULL,
    description TEXT,
    waste_type TEXT DEFAULT 'General Waste',
    frequency TEXT DEFAULT 'Daily',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- NEWS & ANNOUNCEMENTS TABLE
CREATE TABLE IF NOT EXISTS public.news (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    tag TEXT DEFAULT 'Notice',
    category TEXT DEFAULT 'Municipal',
    priority TEXT DEFAULT 'normal',
    author TEXT DEFAULT 'Gampaha Municipal Council',
    date TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'info',
    is_read BOOLEAN DEFAULT false,
    user_id UUID REFERENCES public.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- SET ROW LEVEL SECURITY (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trucks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Policies for News & Notifications
DROP POLICY IF EXISTS "Enable all access for news" ON public.news;
CREATE POLICY "Enable all access for news" ON public.news FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable all access for notifications" ON public.notifications;
CREATE POLICY "Enable all access for notifications" ON public.notifications FOR ALL USING (true) WITH CHECK (true);

-- Policies for Trucks & Routes
DROP POLICY IF EXISTS "Enable all access for trucks" ON public.trucks;
CREATE POLICY "Enable all access for trucks" ON public.trucks FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable all access for routes" ON public.routes;
CREATE POLICY "Enable all access for routes" ON public.routes FOR ALL USING (true) WITH CHECK (true);

-- Create Policies for Users
DROP POLICY IF EXISTS "Enable read access for all users" ON public.users;
CREATE POLICY "Enable read access for all users" ON public.users FOR SELECT USING (true);

DROP POLICY IF EXISTS "Enable insert for all users" ON public.users;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.users;
CREATE POLICY "Enable insert for all users" ON public.users FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Enable update for users based on email" ON public.users;
CREATE POLICY "Enable update for users based on email" ON public.users FOR UPDATE USING (true);

-- Create Policies for Schedules
DROP POLICY IF EXISTS "Enable read access for all users" ON public.schedules;
DROP POLICY IF EXISTS "Enable all access for schedules" ON public.schedules;
CREATE POLICY "Enable all access for schedules" ON public.schedules FOR ALL USING (true) WITH CHECK (true);

-- Create Policies for Requests
DROP POLICY IF EXISTS "Enable read access for all users" ON public.requests;
CREATE POLICY "Enable read access for all users" ON public.requests FOR SELECT USING (true);

DROP POLICY IF EXISTS "Enable insert for all users" ON public.requests;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.requests;
CREATE POLICY "Enable insert for all users" ON public.requests FOR INSERT WITH CHECK (true);
