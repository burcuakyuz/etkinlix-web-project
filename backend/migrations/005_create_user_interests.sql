CREATE TABLE IF NOT EXISTS public.user_interests (
    user_id INTEGER NOT NULL REFERENCES public.users (user_id) ON DELETE CASCADE,
    category_id INTEGER NOT NULL REFERENCES public.categories (category_id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, category_id)
);