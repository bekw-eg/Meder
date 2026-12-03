-- Meder: NFC-метки.
--
-- На NFC-метку записывается та же ссылка на карточку с пометкой ?src=nfc.
-- scan_log.via — чем открыли карточку: 'qr' или 'nfc'; null — открытия до
-- этой миграции. Пишет только сервер, владелец видит в журнале.

alter table public.scan_log
  add column via text check (via is null or via in ('qr', 'nfc'));

comment on column public.scan_log.via is 'Чем открыли карточку: qr или nfc (по пометке ?src=nfc в ссылке метки).';
