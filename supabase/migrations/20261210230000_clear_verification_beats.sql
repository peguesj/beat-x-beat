-- Remove the isolated synthetic claims created by the admission proof.
-- No event participant had access to the app when these rows were created.
delete from public.beat_steps where display_name in ('First beat', 'Realtime proof', 'Isolation proof');
