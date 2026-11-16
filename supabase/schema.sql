-- SWMS Supabase Schema

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enum for User Roles
CREATE TYPE user_role AS ENUM ('Admin', 'Supervisor', 'Collector', 'Citizen');

-- Enum for Task and Request Status
CREATE TYPE status_enum AS ENUM ('Pending', 'In Progress', 'Completed', 'Cancelled');

-- Users Table
CREATE TABLE public.users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_id UUID UNIQUE, -- Reference to auth.users if using Supabase Auth
    name VARCHAR(255) NOT NULL,
    role user_role NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20),
    collector_id VARCHAR(50) UNIQUE, -- Only for Collectors
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Safely add columns if users table was created with an older schema
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS truck_id VARCHAR(50);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS password TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'Active';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS collector_id VARCHAR(50);
ALTER TABLE public.users ALTER COLUMN collector_id DROP NOT NULL;

-- Enable RLS and full access for users table
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all access for users" ON public.users;
DROP POLICY IF EXISTS "Users are viewable by everyone" ON public.users;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.users;
DROP POLICY IF EXISTS "Enable insert for all users" ON public.users;
DROP POLICY IF EXISTS "Enable update for users" ON public.users;
DROP POLICY IF EXISTS "Enable delete for users" ON public.users;
CREATE POLICY "Enable all access for users" ON public.users FOR ALL USING (true) WITH CHECK (true);

-- Schedules Table
CREATE TABLE IF NOT EXISTS public.schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    division VARCHAR(100) NOT NULL,
    date TEXT NOT NULL,
    schedule_date DATE,
    time_slot VARCHAR(100) DEFAULT '07:30 AM - 10:30 AM',
    waste_type VARCHAR(100) DEFAULT 'Organic Waste',
    truck VARCHAR(50) DEFAULT 'TRK-001',
    truck_id VARCHAR(50),
    collector VARCHAR(100) DEFAULT 'Kamal Perera',
    collector_id UUID REFERENCES public.users(id),
    status VARCHAR(50) DEFAULT 'Scheduled',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Safely add columns if schedules table was created with an older schema
ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS date TEXT;
ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS schedule_date DATE;
ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS time_slot VARCHAR(100) DEFAULT '07:30 AM - 10:30 AM';
ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS waste_type VARCHAR(100) DEFAULT 'Organic Waste';
ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS truck VARCHAR(50) DEFAULT 'TRK-001';
ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS truck_id VARCHAR(50);
ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS collector VARCHAR(100) DEFAULT 'Kamal Perera';
ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'Scheduled';
ALTER TABLE public.schedules ALTER COLUMN schedule_date DROP NOT NULL;
ALTER TABLE public.schedules ALTER COLUMN truck_id DROP NOT NULL;

-- Enable RLS and public access for schedules
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all access for schedules" ON public.schedules;
CREATE POLICY "Enable all access for schedules" ON public.schedules FOR ALL USING (true) WITH CHECK (true);

-- Tasks Table
CREATE TABLE public.tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    schedule_id UUID REFERENCES public.schedules(id),
    location VARCHAR(255) NOT NULL,
    status status_enum DEFAULT 'Pending',
    collector_id UUID REFERENCES public.users(id),
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Service Requests Table
CREATE TABLE public.service_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    citizen_id UUID REFERENCES public.users(id),
    address TEXT NOT NULL,
    request_type VARCHAR(100) NOT NULL,
    status status_enum DEFAULT 'Pending',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Eco Points Table
CREATE TABLE IF NOT EXISTS public.eco_points (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_email TEXT UNIQUE,
    user_name TEXT,
    points INTEGER DEFAULT 0,
    streak_days INTEGER DEFAULT 0,
    last_activity_date DATE,
    badges JSONB DEFAULT '[]'::jsonb,
    history JSONB DEFAULT '[]'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
-- Ensure columns exist even if eco_points was created prior
ALTER TABLE public.eco_points ADD COLUMN IF NOT EXISTS user_email TEXT;
ALTER TABLE public.eco_points ADD COLUMN IF NOT EXISTS user_name TEXT;
ALTER TABLE public.eco_points ADD COLUMN IF NOT EXISTS streak_days INTEGER DEFAULT 0;
ALTER TABLE public.eco_points ADD COLUMN IF NOT EXISTS last_activity_date DATE;
ALTER TABLE public.eco_points ADD COLUMN IF NOT EXISTS badges JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.eco_points ADD COLUMN IF NOT EXISTS history JSONB DEFAULT '[]'::jsonb;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'eco_points_user_email_key'
    ) THEN
        ALTER TABLE public.eco_points ADD CONSTRAINT eco_points_user_email_key UNIQUE (user_email);
    END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE public.eco_points ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all access for eco_points" ON public.eco_points;
CREATE POLICY "Enable all access for eco_points" ON public.eco_points FOR ALL USING (true) WITH CHECK (true);

-- Citizen Waste Truck Requests Table
CREATE TABLE IF NOT EXISTS public.requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT,
    request_date TEXT NOT NULL,
    address TEXT NOT NULL,
    contact_number TEXT NOT NULL,
    waste_type TEXT DEFAULT 'General / Event Waste',
    citizen_name TEXT DEFAULT 'Citizen',
    citizen_email TEXT,
    status TEXT DEFAULT 'Pending', -- 'Pending', 'Approved', 'Rejected', 'Completed'
    admin_message TEXT,
    admin_action_date TIMESTAMP WITH TIME ZONE,
    points_awarded INTEGER DEFAULT 25,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all access for requests" ON public.requests;
CREATE POLICY "Enable all access for requests" ON public.requests FOR ALL USING (true) WITH CHECK (true);

-- Citizen Waste Problem Reports Table
CREATE TABLE IF NOT EXISTS public.reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    issue_type TEXT NOT NULL, -- 'Overflowing Bin', 'Illegal Dumping', 'Missed Collection', 'Hazardous Waste', 'Blocked Drain', 'Other'
    description TEXT NOT NULL,
    location_address TEXT NOT NULL,
    contact_number TEXT,
    image_url TEXT,
    citizen_name TEXT DEFAULT 'Citizen',
    citizen_email TEXT,
    status TEXT DEFAULT 'Pending', -- 'Pending', 'In Progress', 'Resolved', 'Dismissed'
    admin_message TEXT,
    admin_action_date TIMESTAMP WITH TIME ZONE,
    points_awarded INTEGER DEFAULT 20,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all access for reports" ON public.reports;
CREATE POLICY "Enable all access for reports" ON public.reports FOR ALL USING (true) WITH CHECK (true);

-- News and Announcements Table
CREATE TABLE IF NOT EXISTS public.news (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    tag TEXT DEFAULT 'Notice',
    category TEXT DEFAULT 'Municipal',
    priority TEXT DEFAULT 'normal',
    author TEXT DEFAULT 'Gampaha Municipal Council',
    date TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE public.news ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all access for news" ON public.news;
CREATE POLICY "Enable all access for news" ON public.news FOR ALL USING (true) WITH CHECK (true);

-- Notifications Table
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'info',
    is_read BOOLEAN DEFAULT false,
    user_id UUID REFERENCES public.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all access for notifications" ON public.notifications;
CREATE POLICY "Enable all access for notifications" ON public.notifications FOR ALL USING (true) WITH CHECK (true);

-- Enable Realtime replication for SWMS tables
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.schedules;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.news;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.requests;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.reports;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.eco_points;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.users;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
