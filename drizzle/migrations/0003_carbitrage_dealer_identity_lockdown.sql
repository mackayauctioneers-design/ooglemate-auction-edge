-- Carbitrage lock-down (Macka OK 14 Dec 2026 7:04am Sydney).
-- 1) user_roles and dealer_profile_user_links: only admins (via RLS) and the service role can write.
-- 2) dealer_profiles: a user can only create a row for themselves with no yard, and cannot move account_id / user_id.
-- 3) Self-service linking goes through link_own_dealer_profile(), which only links a profile created by the caller.
-- 4) finder_catches: a linked dealer login may read live catches tagged to its own yard. Admin policy unchanged.

-- ---- user_roles -------------------------------------------------------------
DROP POLICY IF EXISTS "Service can manage roles" ON public.user_roles;
CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---- dealer_profile_user_links ---------------------------------------------
DROP POLICY IF EXISTS "Service can manage links" ON public.dealer_profile_user_links;
CREATE POLICY "Admins manage dealer links" ON public.dealer_profile_user_links
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ---- dealer_profiles --------------------------------------------------------
DROP POLICY IF EXISTS dp_insert_own ON public.dealer_profiles;
CREATE POLICY dp_insert_own ON public.dealer_profiles
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND account_id IS NULL);

CREATE OR REPLACE FUNCTION public.guard_dealer_profile_identity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF (NEW.account_id IS DISTINCT FROM OLD.account_id OR NEW.user_id IS DISTINCT FROM OLD.user_id)
     AND auth.uid() IS NOT NULL
     AND NOT (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'internal'::public.app_role)) THEN
    RAISE EXCEPTION 'account_id and user_id on a dealer profile can only be changed by staff' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS trg_guard_dealer_profile_identity ON public.dealer_profiles;
CREATE TRIGGER trg_guard_dealer_profile_identity
  BEFORE UPDATE ON public.dealer_profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_dealer_profile_identity();

-- ---- self-service link (replaces direct inserts into dealer_profile_user_links) ----
CREATE OR REPLACE FUNCTION public.link_own_dealer_profile(_dealer_profile_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.dealer_profiles dp WHERE dp.id = _dealer_profile_id AND dp.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'that dealer profile is not yours to link - ask an admin' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.dealer_profile_user_links (user_id, dealer_profile_id, linked_by)
  VALUES (auth.uid(), _dealer_profile_id, 'self-service');
END
$$;
REVOKE ALL ON FUNCTION public.link_own_dealer_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.link_own_dealer_profile(uuid) TO authenticated, service_role;

-- ---- grants: nothing for anon; drop the RLS-bypassing privileges for signed-in users ----
REVOKE ALL ON public.user_roles, public.dealer_profile_user_links, public.dealer_profiles FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.user_roles, public.dealer_profile_user_links, public.dealer_profiles FROM authenticated;

-- ---- finder_catches: dealer read of own yard's catches ----
CREATE OR REPLACE FUNCTION public.finder_catch_yard(_alerted_to text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN nullif(btrim(coalesce(_alerted_to, '')), '') IS NULL THEN NULL
    ELSE coalesce(
      CASE WHEN lower(_alerted_to) LIKE '%macka%' OR lower(_alerted_to) LIKE '%vassy%'
        THEN (SELECT a.id FROM public.accounts a WHERE lower(btrim(a.display_name)) = 'mackay traders' ORDER BY a.id LIMIT 1) END,
      (SELECT a.id FROM public.accounts a
        WHERE length(btrim(coalesce(a.display_name, ''))) > 0
          AND position(lower(btrim(a.display_name)) IN lower(btrim(_alerted_to))) > 0
        ORDER BY a.id LIMIT 1)
    )
  END
$$;

CREATE OR REPLACE FUNCTION public.can_read_finder_catch(_alerted_to text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.dealer_profile_user_links l
    JOIN public.dealer_profiles dp ON dp.id = l.dealer_profile_id
    WHERE l.user_id = auth.uid()
      AND dp.account_id IS NOT NULL
      AND dp.account_id = public.finder_catch_yard(_alerted_to)
  )
$$;
REVOKE ALL ON FUNCTION public.finder_catch_yard(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finder_catch_yard(text) TO service_role;
REVOKE ALL ON FUNCTION public.can_read_finder_catch(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_finder_catch(text) TO authenticated, service_role;

CREATE POLICY "Dealers read own yard finder catches" ON public.finder_catches
  FOR SELECT TO authenticated
  USING (public.can_read_finder_catch(alerted_to));

