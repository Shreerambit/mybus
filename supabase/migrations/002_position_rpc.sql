-- GPS RPC checks the current active duty on the server and is idempotent.
-- The complete account provisioning and duty lifecycle are intentionally absent.
create or replace function public.record_position(p_ping_id uuid,p_bus_id uuid,p_duty_id uuid,p_lat double precision,p_long double precision,p_speed_kmh double precision,p_heading double precision,p_accuracy_m double precision,p_recorded_at timestamptz)
returns void language plpgsql security definer set search_path=public as $$
declare inserted_id uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.duties d join public.drivers dr on dr.id=d.driver_id join public.buses b on b.id=d.bus_id join public.routes r on r.id=d.route_id where d.id=p_duty_id and d.bus_id=p_bus_id and dr.auth_user_id=auth.uid() and dr.approval_status='approved' and dr.is_active and b.is_active and d.started_at is not null and d.ended_at is null and d.status not in ('cancelled','completed') and b.service_type=r.service_type) then raise exception 'Not authorised for an active duty'; end if;
 if p_ping_id is null or p_recorded_at is null or p_lat is null or p_long is null or p_speed_kmh is null or p_accuracy_m is null or p_lat not between -90 and 90 or p_long not between -180 and 180 or p_speed_kmh < 0 or p_accuracy_m not between 0 and 50 or (p_heading is not null and p_heading not between 0 and 360) or p_recorded_at>now()+interval '30 seconds' or p_recorded_at<now()-interval '7 days' then raise exception 'Invalid ping'; end if;
 insert into public.position_history(id,bus_id,duty_id,lat,long,speed_kmh,heading,accuracy_m,recorded_at) values(p_ping_id,p_bus_id,p_duty_id,p_lat,p_long,p_speed_kmh,p_heading,p_accuracy_m,p_recorded_at) on conflict(id) do nothing returning id into inserted_id;
 if inserted_id is null then return; end if;
 insert into public.live_positions(bus_id,duty_id,lat,long,speed_kmh,heading,accuracy_m,recorded_at) values(p_bus_id,p_duty_id,p_lat,p_long,p_speed_kmh,p_heading,p_accuracy_m,p_recorded_at) on conflict(bus_id) do update set duty_id=excluded.duty_id,lat=excluded.lat,long=excluded.long,speed_kmh=excluded.speed_kmh,heading=excluded.heading,accuracy_m=excluded.accuracy_m,recorded_at=excluded.recorded_at,received_at=now() where excluded.recorded_at>live_positions.recorded_at;
end $$;
revoke all on function public.record_position(uuid,uuid,uuid,double precision,double precision,double precision,double precision,double precision,timestamptz) from public,anon;
grant execute on function public.record_position(uuid,uuid,uuid,double precision,double precision,double precision,double precision,double precision,timestamptz) to authenticated;
-- Enable pg_cron for your Supabase project, then run the following once:
-- select cron.schedule('mybus-purge-positions','30 21 * * *',$job$delete from public.position_history where recorded_at < now() - interval '7 days'$job$);
-- Photo deletion must use an authorised Storage cleanup job; deleting database
-- references alone does not delete storage objects. Not implemented here.
