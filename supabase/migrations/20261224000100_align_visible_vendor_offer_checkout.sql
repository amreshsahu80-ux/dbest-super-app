do $migration$
declare definition text;
begin
 select pg_get_functiondef('dbest_checkout_private.reserve_offer(text,uuid,text,text,integer)'::regprocedure) into definition;
 if position('and m.customer_publish=true and m.public_catalogue_visible=true' in definition)=0 then
   if position('and m.public_catalogue_visible=true' in definition)>0 then return; end if;
   raise exception 'Expected reservation eligibility condition not found';
 end if;
 definition:=replace(definition,'and m.customer_publish=true and m.public_catalogue_visible=true','and m.public_catalogue_visible=true');
 execute definition;
end
$migration$;