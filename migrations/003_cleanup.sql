CREATE OR REPLACE FUNCTION forge.cleanup() RETURNS void LANGUAGE plpgsql
SET search_path=forge,pg_catalog AS $$
BEGIN
 IF NOT pg_try_advisory_xact_lock(185692) THEN RETURN; END IF;
 DELETE FROM orgs o WHERE EXISTS (
 SELECT 1 FROM members m JOIN users u ON m.user_id=u.id
 WHERE m.org_id=o.id AND u.expires_at<now()
 ) AND NOT EXISTS (
 SELECT 1 FROM members m JOIN users u ON m.user_id=u.id
 WHERE m.org_id=o.id AND (u.expires_at IS NULL OR u.expires_at>=now())
 );
 DELETE FROM users WHERE expires_at<now();
 DELETE FROM limits WHERE expires_at<now();
 DELETE FROM handoffs WHERE expires_at<now();
 DELETE FROM sessions WHERE expires_at<now();
 DELETE FROM metrics WHERE hour<now()-interval '30 days';
END $$;
REVOKE ALL ON FUNCTION forge.cleanup() FROM PUBLIC;
