BEGIN;

ALTER TABLE public.events
    ADD COLUMN IF NOT EXISTS is_outdoor BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.locations
    ADD COLUMN IF NOT EXISTS latitude NUMERIC(8, 5)
        CHECK (latitude BETWEEN -90 AND 90),
    ADD COLUMN IF NOT EXISTS longitude NUMERIC(8, 5)
        CHECK (longitude BETWEEN -180 AND 180);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.locations'::regclass
          AND conname = 'locations_coordinates_pair'
    ) THEN
        ALTER TABLE public.locations
            ADD CONSTRAINT locations_coordinates_pair
            CHECK ((latitude IS NULL) = (longitude IS NULL));
    END IF;
END;
$$;

COMMIT;