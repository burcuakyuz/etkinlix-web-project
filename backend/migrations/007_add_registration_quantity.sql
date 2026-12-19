BEGIN;

ALTER TABLE public.registrations
    ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.registrations'::regclass
          AND conname = 'registrations_quantity_positive'
    ) THEN
        ALTER TABLE public.registrations
            ADD CONSTRAINT registrations_quantity_positive
            CHECK (quantity >= 1);
    END IF;
END;
$$;

COMMIT;