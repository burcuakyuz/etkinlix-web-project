BEGIN;

ALTER TABLE public.events
    ADD COLUMN IF NOT EXISTS is_outdoor BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.locations
    ADD COLUMN IF NOT EXISTS latitude NUMERIC(8, 5)
        CHECK (latitude BETWEEN -90 AND 90),
    ADD COLUMN IF NOT EXISTS longitude NUMERIC(8, 5)
        CHECK (longitude BETWEEN -180 AND 180),
    ADD CONSTRAINT locations_coordinates_pair
        CHECK ((latitude IS NULL) = (longitude IS NULL));

COMMIT;