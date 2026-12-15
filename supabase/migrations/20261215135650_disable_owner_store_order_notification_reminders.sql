-- Retire the one-minute Owner store-order notification/reminder scheduler.
-- Existing notifications and order history are retained.
-- Rollback: select cron.schedule('owner-store-order-notification-reminders','* * * * *','select private.process_owner_store_order_notifications();');
select cron.unschedule('owner-store-order-notification-reminders');
