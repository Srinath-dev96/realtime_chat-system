
import uuid

from urllib.parse import parse_qs

from channels.generic.websocket import AsyncJsonWebsocketConsumer
from channels.db import database_sync_to_async
from django.conf import settings
from django.contrib.auth import get_user_model
from django.utils import timezone
from redis.asyncio import Redis

from chat.models import Conversation


User = get_user_model()


class PresenceConsumer(AsyncJsonWebsocketConsumer):

    async def connect(self):
        self.user = self.scope["user"]

        if not self.user.is_authenticated:
            await self.close()
            return

        query_string = self.scope["query_string"].decode()
        params = parse_qs(query_string)

        conversation_id = params.get("conversation_id", [None])[0]

        if not conversation_id:
            await self.close()
            return

        self.conversation_id = conversation_id

        if not await self.is_conversation_member():
            await self.close()
            return

        self.redis = Redis.from_url(
            settings.REDIS_URL,
            decode_responses=True
        )

        self.connection_id = uuid.uuid4().hex
        self.connections_key = f"presence:user:{self.user.id}:connections"
        self.connection_key = f"presence:connection:{self.connection_id}"

        self.presence_group = f"presence_conversation_{self.conversation_id}"

        await self.channel_layer.group_add(
            self.presence_group,
            self.channel_name
        )

        await self.redis.sadd(
            self.connections_key,
            self.connection_id
        )

        await self.redis.set(
            self.connection_key,
            "1",
            ex=60
        )

        await self.redis.expire(self.connections_key, 90)

        await self.update_online_status(True)

        await self.accept()

        users = await self.get_conversation_users()

        await self.send_json({
            "type": "presence_init",
            "users": users
        })

        await self.channel_layer.group_send(
            self.presence_group,
            {
                "type": "presence_update",
                "user_id": self.user.id,
                "username": self.user.username,
                "is_online": True,
                "last_seen": None
            }
        )

    async def disconnect(self, close_code):
        if not hasattr(self, "redis"):
            return

        await self.channel_layer.group_discard(
            self.presence_group,
            self.channel_name
        )

        await self.redis.srem(
            self.connections_key,
            self.connection_id
        )

        await self.redis.delete(self.connection_key)

        connection_ids = await self.redis.smembers(
            self.connections_key
        )

        active_connections = []

        for connection_id in connection_ids:
            key = f"presence:connection:{connection_id}"

            if await self.redis.exists(key):
                active_connections.append(connection_id)
            else:
                await self.redis.srem(
                    self.connections_key,
                    connection_id
                )

        if not active_connections:
            last_seen = await self.update_online_status(False)

            await self.channel_layer.group_send(
                self.presence_group,
                {
                    "type": "presence_update",
                    "user_id": self.user.id,
                    "username": self.user.username,
                    "is_online": False,
                    "last_seen": last_seen
                }
            )

        await self.redis.aclose()

    async def receive_json(self, content, **kwargs):
        if content.get("type") == "heartbeat":
            await self.redis.expire(
                self.connection_key,
                60
            )

            await self.redis.expire(
                self.connections_key,
                90
            )

    async def presence_update(self, event):
        await self.send_json({
            "type": "presence_update",
            "user_id": event["user_id"],
            "username": event["username"],
            "is_online": event["is_online"],
            "last_seen": event["last_seen"]
        })

    @database_sync_to_async
    def is_conversation_member(self):
        return Conversation.objects.filter(
            id=self.conversation_id,
            participants=self.user
        ).exists()

    @database_sync_to_async
    def update_online_status(self, is_online):
        user = User.objects.get(id=self.user.id)

        user.is_online = is_online

        if not is_online:
            user.last_seen = timezone.now()

        user.save(update_fields=["is_online", "last_seen"])

        return (
            user.last_seen.isoformat()
            if user.last_seen
            else None
        )

    @database_sync_to_async
    def get_conversation_users(self):
        users = User.objects.filter(
            conversations__id=self.conversation_id
        ).values(
            "id",
            "username",
            "is_online",
            "last_seen"
        ).distinct()

        return [
            {
                "id": user["id"],
                "username": user["username"],
                "is_online": user["is_online"],
                "last_seen": (
                    user["last_seen"].isoformat()
                    if user["last_seen"]
                    else None
                )
            }
            for user in users
        ]
