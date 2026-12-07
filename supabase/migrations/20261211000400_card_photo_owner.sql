-- Старые записи могут ссылаться на папку другого владельца. Приложение
-- игнорирует такие пути. Сохранение остальных полей старой карточки доступно.
create function public.check_card_photo_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.photo_path is null or split_part(new.photo_path, '/', 1) = new.owner_id::text then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.photo_path is not distinct from old.photo_path and new.owner_id = old.owner_id then
      return new;
    end if;
  end if;

  raise check_violation using message = 'card photo path must belong to the card owner';
end;
$$;

revoke execute on function public.check_card_photo_owner() from public, anon, authenticated;

create trigger check_card_photo_owner
before insert or update of photo_path, owner_id on public.cards
for each row execute function public.check_card_photo_owner();
