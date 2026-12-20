-- 0008: private realtime broadcasts for room members

-- The room subscription topic is "room:<room_id>". Only active members may subscribe.
create policy "room_members_can_read_room_broadcasts"
on realtime.messages
for select
to authenticated
using (
  realtime.messages.extension = 'broadcast'
  and split_part(realtime.topic(), ':', 1) = 'room'
  and split_part(realtime.topic(), ':', 2) ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  and public.is_room_member(split_part(realtime.topic(), ':', 2)::uuid)
);
