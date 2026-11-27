-- Pass + Chef: Einstellungen je Betrieb
--   * venues.pass_settings.autoReady = true: vom Service abgerufene Gänge gelten sofort als „fertig“,
--     die Küche muss nicht bestätigen (sieht sie aber weiter unter „Fertig – wartet auf Service“).
-- Bestehende Rechte auf venues (select/update für authenticated, Update nur Admin per RLS) gelten weiter.
alter table public.venues add column if not exists pass_settings jsonb not null default '{}';
