-- Production only, after deploying the ticket-aware handler. Repeatable.
select cron.schedule('meder-telegram-minute','* * * * *', 'select meder_ops.telegram_tick()');
