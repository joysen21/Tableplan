-- Massage: Telefonnummer je Masseurin (für den WhatsApp-Versand des Tages-/Wochenplans).
-- Bestehende Rechte und RLS auf hotel_resources gelten weiter.
alter table public.hotel_resources add column if not exists phone text not null default '';
