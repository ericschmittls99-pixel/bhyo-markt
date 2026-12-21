ALTER TYPE "public"."ereignis_art" ADD VALUE 'region_archiviert';--> statement-breakpoint
ALTER TYPE "public"."ereignis_art" ADD VALUE 'region_wiederhergestellt';--> statement-breakpoint
ALTER TABLE "region" ADD COLUMN "archiviert_am" timestamp with time zone;--> statement-breakpoint
-- E78 (handgeschrieben ab hier, Snapshot unangetastet): Zaehlbeweis — beide
-- Ereignisarten stehen im Enum (in derselben Transaktion sichtbar, erst danach
-- verwendbar, E53), die Spalte steht, keine Bestandsregion ist archiviert
-- (additiv, NULL = aktiv). Regionen, Laeufe und Interessen werden nur gezaehlt.
DO $$
DECLARE n_art integer; n_sp integer; n_region integer; n_arch integer; n_lauf integer; n_int integer;
BEGIN
  SELECT count(*) INTO n_art FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'ereignis_art' AND e.enumlabel IN ('region_archiviert', 'region_wiederhergestellt');
  SELECT count(*) INTO n_sp FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'region' AND column_name = 'archiviert_am';
  SELECT count(*), count(*) FILTER (WHERE archiviert_am IS NOT NULL) INTO n_region, n_arch FROM region;
  SELECT count(*) INTO n_lauf FROM analyse_lauf;
  SELECT count(*) INTO n_int FROM akteur_interesse;
  IF n_art <> 2 OR n_sp <> 1 THEN RAISE EXCEPTION 'E78: Modell unvollstaendig (arten=%, spalten=%)', n_art, n_sp; END IF;
  IF n_arch <> 0 THEN RAISE EXCEPTION 'E78: archivierte Bestandsregion vor der Einfuehrung (archiviert=%)', n_arch; END IF;
  RAISE NOTICE 'E78 region_archiv: arten=% spalten=% regionen=% archiviert=% laeufe=% interessen=%', n_art, n_sp, n_region, n_arch, n_lauf, n_int;
END $$;
