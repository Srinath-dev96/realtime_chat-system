from channels.generic.websocket import AsyncJsonWebsocketConsumer


class NotificationConsumer(AsyncJsonWebsocketConsumer):

    async def connect(self):

        self.user = self.scope['user']

        if not self.user.is_authenticated:
            await self.close()
            return

        self.notification_group_name = (
            f'notifications_{self.user.id}'
        )

        await self.channel_layer.group_add(
            self.notification_group_name,
            self.channel_name
        )

        await self.accept()

    async def disconnect(self, close_code):

        if hasattr(self, 'notification_group_name'):
            await self.channel_layer.group_discard(
                self.notification_group_name,
                self.channel_name
            )

    async def send_notification(self, event):

        await self.send_json({
            'type': 'notification',
            'notification_id': event['notification_id'],
            'sender': event['sender'],
            'sender_username': event['sender_username'],
            'message': event['message'],
            'conversation_id': event['conversation_id'],
            'created_at': event['created_at'],
        })