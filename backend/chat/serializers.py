
from rest_framework import serializers
from django.contrib.auth import get_user_model

from .models import (
    Conversation,
    Message,
    Attachment,
    MessageReaction
)

User = get_user_model()


class ConversationSerializer(serializers.ModelSerializer):

    participants = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=User.objects.all()
    )

    class Meta:
        model = Conversation
        fields = [
            'id',
            'participants',
            'name',
            'group_image',
            'created_at'
        ]
        read_only_fields = ['id', 'created_at']


class AttachmentSerializer(serializers.ModelSerializer):

    class Meta:
        model = Attachment
        fields = [
            'id',
            'file',
            'original_name',
            'file_type',
            'file_size',
            'uploaded_at'
        ]
        read_only_fields = [
            'id',
            'original_name',
            'file_type',
            'file_size',
            'uploaded_at'
        ]

    def validate_file(self, value):

        allowed_extensions = [
            'jpg', 'jpeg', 'png', 'webp',
            'pdf',
            'mp4', 'webm', 'mov',
            'mp3', 'wav', 'm4a', 'ogg'
        ]

        extension = value.name.rsplit('.', 1)[-1].lower()

        if extension not in allowed_extensions:
            raise serializers.ValidationError(
                "Allowed files: JPG, JPEG, PNG, WebP, PDF, "
                "MP4, WebM, MOV, MP3, WAV, M4A and OGG."
            )

        max_size = 10 * 1024 * 1024

        if value.size > max_size:
            raise serializers.ValidationError(
                "File size must not exceed 10 MB."
            )

        return value

    def create(self, validated_data):

        uploaded_file = validated_data['file']
        extension = uploaded_file.name.rsplit('.', 1)[-1].lower()
        content_type = getattr(uploaded_file, 'content_type', '') or ''

        audio_extensions = ['mp3', 'wav', 'm4a', 'ogg']
        video_extensions = ['mp4', 'mov']

        if extension == 'pdf':
            file_type = Attachment.FileType.PDF
        elif extension in video_extensions:
            file_type = Attachment.FileType.VIDEO
        elif extension == 'webm':
            if content_type.startswith('video/'):
                file_type = Attachment.FileType.VIDEO
            else:
                file_type = Attachment.FileType.AUDIO
        elif extension in audio_extensions:
            file_type = Attachment.FileType.AUDIO
        else:
            file_type = Attachment.FileType.IMAGE

        validated_data['original_name'] = uploaded_file.name
        validated_data['file_type'] = file_type
        validated_data['file_size'] = uploaded_file.size

        return super().create(validated_data)


class ReplyMessageSerializer(serializers.ModelSerializer):

    sender_username = serializers.ReadOnlyField(
        source='sender.username'
    )

    class Meta:
        model = Message
        fields = [
            'id',
            'sender_username',
            'content',
            'created_at',
            'is_deleted'
        ]


class MessageReactionSerializer(serializers.ModelSerializer):

    username = serializers.ReadOnlyField(
        source='user.username'
    )

    class Meta:
        model = MessageReaction
        fields = [
            'id',
            'user',
            'username',
            'emoji',
            'created_at'
        ]
        read_only_fields = [
            'id',
            'user',
            'username',
            'created_at'
        ]


class MessageSerializer(serializers.ModelSerializer):

    sender = serializers.ReadOnlyField(
        source='sender.id'
    )

    attachments = AttachmentSerializer(
        many=True,
        read_only=True
    )

    reactions = MessageReactionSerializer(
        many=True,
        read_only=True
    )

    reply_to = serializers.PrimaryKeyRelatedField(
        queryset=Message.objects.all(),
        required=False,
        allow_null=True
    )

    reply_message = ReplyMessageSerializer(
        source='reply_to',
        read_only=True
    )

    class Meta:
        model = Message

        fields = [
            'id',
            'conversation',
            'sender',
            'content',
            'created_at',
            'is_read',
            'is_edited',
            'edited_at',
            'is_deleted',
            'deleted_at',
            'attachments',
            'reply_to',
            'reply_message',
            'reactions'
        ]

        read_only_fields = [
            'id',
            'sender',
            'created_at',
            'is_read',
            'is_edited',
            'edited_at',
            'is_deleted',
            'deleted_at',
            'attachments',
            'reply_message',
            'reactions'
        ]

    def validate_reply_to(self, value):

        if value is None:
            return value

        request = self.context.get('request')

        if request and value.conversation_id not in request.user.conversations.values_list(
            'id', flat=True
        ):
            raise serializers.ValidationError(
                "You cannot reply to this message."
            )

        return value

    def validate(self, attrs):

        reply_to = attrs.get('reply_to')
        conversation = attrs.get('conversation')

        if reply_to and conversation:
            if reply_to.conversation_id != conversation.id:
                raise serializers.ValidationError(
                    "Reply message must belong to the same conversation."
                )

        return attrs
