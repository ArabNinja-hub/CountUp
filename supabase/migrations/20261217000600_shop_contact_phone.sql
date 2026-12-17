-- Contact phone is supplied by the shop owner; it is not a verified login identity
-- and must not be used for PIN recovery or trial-abuse identity checks.
ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS contact_phone text;
ALTER TABLE public.shops ADD CONSTRAINT shops_contact_phone_format
  CHECK (contact_phone IS NULL OR contact_phone ~ '^\+260[0-9]{9}$');
