from rest_framework import serializers

from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):

    sender = serializers.ReadOnlyField(
        source='message.sender.id'
    )

    sender_username = serializers.ReadOnlyField(
        source='message.sender.username'
    )

    message_content = serializers.ReadOnlyField(
        source='message.content'
    )

    conversation_id = serializers.ReadOnlyField(
        source='message.conversation.id'
    )

    class Meta:
        model = Notification

        fields = [
            'id',
            'recipient',
            'message',
            'sender',
            'sender_username',
            'message_content',
            'conversation_id',
            'is_read',
            'created_at',
        ]

        read_only_fields = fields