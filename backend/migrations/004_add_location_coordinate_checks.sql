DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint
        WHERE conrelid = 'public.locations'::regclass
          AND conname = 'locations_latitude_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE public.locations
            ADD CONSTRAINT locations_latitude_check
            CHECK (latitude BETWEEN -90 AND 90);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint
        WHERE conrelid = 'public.locations'::regclass
          AND conname = 'locations_longitude_check'
          AND contype = 'c'
    ) THEN
        ALTER TABLE public.locations
            ADD CONSTRAINT locations_longitude_check
            CHECK (longitude BETWEEN -180 AND 180);
    END IF;
END;
$$;
