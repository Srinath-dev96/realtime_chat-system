
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from channels.db import database_sync_to_async

from django.db import transaction
from django.utils import timezone

from .models import Conversation, Message, MessageReaction
from notifications.models import Notification


class ChatConsumer(AsyncJsonWebsocketConsumer):

    async def connect(self):
        self.conversation_id = self.scope['url_route']['kwargs']['conversation_id']
        self.user = self.scope['user']

        if not self.user.is_authenticated:
            await self.close()
            return

        if not await self.check_participant():
            await self.close()
            return

        self.room_group_name = f'chat_{self.conversation_id}'
        self.user_group_name = f'user_{self.user.id}'

        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )

        await self.channel_layer.group_add(
            self.user_group_name,
            self.channel_name
        )

        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, 'room_group_name'):
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'typing_status',
                    'user_id': self.user.id,
                    'username': self.user.username,
                    'is_typing': False
                }
            )

            await self.channel_layer.group_discard(
                self.room_group_name,
                self.channel_name
            )

        if hasattr(self, 'user_group_name'):
            await self.channel_layer.group_discard(
                self.user_group_name,
                self.channel_name
            )

    async def receive_json(self, content, **kwargs):
        event_type = content.get('type')

        # Typing indicators
        if event_type in ['typing_start', 'typing_stop']:
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'typing_status',
                    'user_id': self.user.id,
                    'username': self.user.username,
                    'is_typing': event_type == 'typing_start'
                }
            )
            return

        # Add or remove message reaction
        if event_type == 'message_reaction':
            message_id = content.get('message_id')
            emoji = content.get('emoji')

            try:
                result = await self.toggle_reaction(
                    message_id,
                    emoji
                )
            except ValueError as error:
                await self.send_json({
                    'type': 'error',
                    'error': str(error)
                })
                return

            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'message_reaction_updated',
                    'message_id': result['message_id'],
                    'reactions': result['reactions']
                }
            )
            return

        # Delete an existing message
        if event_type == 'delete_message':
            message_id = content.get('message_id')

            try:
                result = await self.delete_message(message_id)

            except ValueError as error:
                await self.send_json({
                    'type': 'error',
                    'error': str(error)
                })
                return

            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'message_deleted',
                    'message_id': result['id'],
                    'sender': result['sender'],
                    'is_deleted': True,
                    'deleted_at': result['deleted_at']
                }
            )
            return

        # Edit an existing message
        if event_type == 'edit_message':
            message_id = content.get('message_id')
            new_content = content.get('message', '').strip()

            if not new_content:
                await self.send_json({
                    'type': 'error',
                    'error': 'Message cannot be empty.'
                })
                return

            try:
                result = await self.update_message(
                    message_id,
                    new_content
                )
            except ValueError as error:
                await self.send_json({
                    'type': 'error',
                    'error': str(error)
                })
                return

            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'message_edited',
                    'message_id': result['id'],
                    'message': result['content'],
                    'sender': result['sender'],
                    'is_edited': result['is_edited'],
                    'edited_at': result['edited_at']
                }
            )
            return

        # Create a new message
        message_content = content.get('message', '').strip()
        reply_to_id = content.get('reply_to')

        if not message_content:
            await self.send_json({
                'error': 'Message cannot be empty.'
            })
            return

        try:
            result = await self.save_message(
                message_content,
                reply_to_id
            )
        except ValueError as error:
            await self.send_json({
                'error': str(error)
            })
            return

        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'chat_message',
                'message': result['content'],
                'sender': result['sender'],
                'message_id': result['id'],
                'created_at': result['created_at'],
                'reply_to': result['reply_to'],
                'reply_message': result['reply_message'],
                'attachments': []
            }
        )

        for notification in result['notifications']:
            await self.channel_layer.group_send(
                f"notifications_{notification['recipient_id']}",
                {
                    'type': 'send_notification',
                    'notification_id': notification['notification_id'],
                    'sender': result['sender'],
                    'sender_username': result['sender_username'],
                    'message': result['content'],
                    'conversation_id': self.conversation_id,
                    'created_at': result['created_at']
                }
            )

    async def typing_status(self, event):
        if int(event['user_id']) == int(self.user.id):
            return

        await self.send_json({
            'type': 'typing_status',
            'user_id': event['user_id'],
            'username': event['username'],
            'is_typing': event['is_typing']
        })

    async def chat_message(self, event):
        await self.send_json({
            'type': 'chat_message',
            'message_id': event['message_id'],
            'sender': event['sender'],
            'message': event['message'],
            'created_at': event['created_at'],
            'reply_to': event.get('reply_to'),
            'reply_message': event.get('reply_message'),
            'attachments': event.get('attachments', [])
        })

        if int(event['sender']) != int(self.user.id):
            await self.channel_layer.group_send(
                f"user_{event['sender']}",
                {
                    'type': 'delivered_receipt',
                    'message_id': event['message_id'],
                    'recipient_id': self.user.id
                }
            )

    async def message_reaction_updated(self, event):
        await self.send_json({
            'type': 'message_reaction_updated',
            'message_id': event['message_id'],
            'reactions': event['reactions']
        })

    async def message_edited(self, event):
        await self.send_json({
            'type': 'message_edited',
            'message_id': event['message_id'],
            'message': event['message'],
            'sender': event['sender'],
            'is_edited': event['is_edited'],
            'edited_at': event['edited_at']
        })

    async def message_deleted(self, event):
        await self.send_json({
            'type': 'message_deleted',
            'message_id': event['message_id'],
            'sender': event['sender'],
            'is_deleted': event['is_deleted'],
            'deleted_at': event['deleted_at']
        })

    async def delivered_receipt(self, event):
        await self.send_json({
            'type': 'delivered_receipt',
            'message_id': event['message_id'],
            'recipient_id': event['recipient_id']
        })

    async def read_receipt(self, event):
        await self.send_json({
            'type': 'read_receipt',
            'message_id': event['message_id'],
            'reader_id': event['reader_id'],
            'reader_username': event['reader_username']
        })

    @database_sync_to_async
    def check_participant(self):
        return Conversation.objects.filter(
            id=self.conversation_id,
            participants=self.user
        ).exists()

    @database_sync_to_async
    def toggle_reaction(self, message_id, emoji):

        valid_emojis = [
            choice[0] for choice in MessageReaction.Emoji.choices
        ]

        if emoji not in valid_emojis:
            raise ValueError("Invalid emoji reaction.")

        with transaction.atomic():
            try:
                message = Message.objects.select_for_update().get(
                    id=message_id,
                    conversation_id=self.conversation_id
                )
            except (Message.DoesNotExist, ValueError, TypeError):
                raise ValueError("Message not found.")

            if message.is_deleted:
                raise ValueError(
                    "Cannot react to a deleted message."
                )

            reaction = MessageReaction.objects.filter(
                message=message,
                user=self.user
            ).first()

            if reaction and reaction.emoji == emoji:
                reaction.delete()

            elif reaction:
                reaction.emoji = emoji
                reaction.save(update_fields=['emoji'])

            else:
                MessageReaction.objects.create(
                    message=message,
                    user=self.user,
                    emoji=emoji
                )

            reactions = list(
                MessageReaction.objects.filter(
                    message=message
                ).values(
                    'id',
                    'user_id',
                    'user__username',
                    'emoji'
                )
            )

        return {
            'message_id': message.id,
            'reactions': [
                {
                    'id': item['id'],
                    'user': item['user_id'],
                    'username': item['user__username'],
                    'emoji': item['emoji']
                }
                for item in reactions
            ]
        }

    @database_sync_to_async
    def update_message(self, message_id, new_content):
        with transaction.atomic():
            try:
                message = Message.objects.select_for_update().get(
                    id=message_id,
                    conversation_id=self.conversation_id
                )
            except (Message.DoesNotExist, ValueError, TypeError):
                raise ValueError("Message not found.")

            if message.sender_id != self.user.id:
                raise ValueError("You can only edit your own messages.")

            if message.is_deleted:
                raise ValueError("This message has already been deleted.")

            if message.attachments.exists():
                raise ValueError(
                    "Messages containing attachments cannot be edited."
                )

            message.content = new_content
            message.is_edited = True
            message.edited_at = timezone.now()

            message.save(
                update_fields=[
                    'content',
                    'is_edited',
                    'edited_at'
                ]
            )

        return {
            'id': message.id,
            'content': message.content,
            'sender': self.user.id,
            'is_edited': message.is_edited,
            'edited_at': message.edited_at.isoformat()
        }

    @database_sync_to_async
    def delete_message(self, message_id):
        with transaction.atomic():
            try:
                message = Message.objects.select_for_update().get(
                    id=message_id,
                    conversation_id=self.conversation_id
                )
            except (Message.DoesNotExist, ValueError, TypeError):
                raise ValueError("Message not found.")

            if message.sender_id != self.user.id:
                raise ValueError("You can only delete your own messages.")

            if message.is_deleted:
                raise ValueError("This message has already been deleted.")

            message.content = ''
            message.is_deleted = True
            message.deleted_at = timezone.now()

            message.save(
                update_fields=[
                    'content',
                    'is_deleted',
                    'deleted_at'
                ]
            )

        return {
            'id': message.id,
            'sender': self.user.id,
            'deleted_at': message.deleted_at.isoformat()
        }

    @database_sync_to_async
    def save_message(self, content, reply_to_id=None):
        with transaction.atomic():

            reply_message = None

            if reply_to_id is not None:
                try:
                    reply_message = Message.objects.get(
                        id=reply_to_id,
                        conversation_id=self.conversation_id
                    )
                except (Message.DoesNotExist, ValueError, TypeError):
                    raise ValueError(
                        "The message you are replying to was not found."
                    )

            message = Message.objects.create(
                conversation_id=self.conversation_id,
                sender=self.user,
                content=content,
                reply_to=reply_message
            )

            recipients = Conversation.objects.get(
                id=self.conversation_id
            ).participants.exclude(
                id=self.user.id
            )

            notifications = []

            for recipient in recipients:
                notification = Notification.objects.create(
                    recipient=recipient,
                    message=message
                )

                notifications.append({
                    'recipient_id': recipient.id,
                    'notification_id': notification.id
                })

        reply_data = None

        if reply_message:
            reply_data = {
                'id': reply_message.id,
                'sender_username': reply_message.sender.username,
                'content': reply_message.content,
                'is_deleted': reply_message.is_deleted
            }

        return {
            'id': message.id,
            'content': message.content,
            'sender': self.user.id,
            'sender_username': self.user.username,
            'created_at': message.created_at.isoformat(),
            'reply_to': reply_message.id if reply_message else None,
            'reply_message': reply_data,
            'notifications': notifications
        }
