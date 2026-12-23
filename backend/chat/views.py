
from django.shortcuts import get_object_or_404
from django.http import FileResponse

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import (
    MultiPartParser,
    FormParser,
    JSONParser
)

import mimetypes

from .models import Conversation, Message, Attachment

from .serializers import (
    ConversationSerializer,
    MessageSerializer,
    AttachmentSerializer
)

from notifications.models import Notification


class ConversationListCreateView(generics.ListCreateAPIView):

    serializer_class = ConversationSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return Conversation.objects.filter(
            participants=self.request.user
        ).distinct()

    def perform_create(self, serializer):
        conversation = serializer.save()
        conversation.participants.add(self.request.user)


class ConversationDetailView(generics.RetrieveAPIView):

    serializer_class = ConversationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Conversation.objects.filter(
            participants=self.request.user
        )


class AddParticipantsView(generics.UpdateAPIView):

    serializer_class = ConversationSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return Conversation.objects.filter(
            participants=self.request.user
        )

    def perform_update(self, serializer):

        conversation = serializer.instance

        new_participants = serializer.validated_data.pop(
            'participants', []
        )

        # Save group name and profile picture.
        serializer.save()

        # Add new participants without removing existing members.
        if new_participants:
            conversation.participants.add(*new_participants)


class MessageListCreateView(generics.ListCreateAPIView):

    serializer_class = MessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_conversation(self):
        return get_object_or_404(
            Conversation.objects.filter(
                participants=self.request.user
            ),
            pk=self.kwargs['conversation_id']
        )

    def get_queryset(self):
        conversation = self.get_conversation()
        return Message.objects.filter(
            conversation=conversation
        ).order_by('created_at')

    def perform_create(self, serializer):
        conversation = self.get_conversation()
        serializer.save(
            sender=self.request.user,
            conversation=conversation
        )


class MessageSearchView(generics.ListAPIView):

    serializer_class = MessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):

        search_query = self.request.query_params.get(
            'q', ''
        ).strip()

        if not search_query:
            return Message.objects.none()

        return Message.objects.filter(
            conversation__participants=self.request.user,
            content__icontains=search_query
        ).select_related(
            'sender',
            'conversation'
        ).distinct().order_by('-created_at')


class MessageDetailView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = MessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Message.objects.filter(
            conversation__participants=self.request.user,
            conversation_id=self.kwargs['conversation_id']
        ).distinct()

    def perform_update(self, serializer):
        if self.get_object().sender != self.request.user:
            raise PermissionDenied(
                "You can only edit your own messages."
            )
        serializer.save()

    def perform_destroy(self, instance):
        if instance.sender != self.request.user:
            raise PermissionDenied(
                "You can only delete your own messages."
            )
        instance.delete()


class MarkMessageReadView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, conversation_id, pk):

        message = get_object_or_404(
            Message.objects.filter(
                conversation__participants=request.user,
                conversation_id=conversation_id
            ).exclude(
                sender=request.user
            ).distinct(),
            pk=pk
        )

        if not message.is_read:

            message.is_read = True
            message.save(update_fields=['is_read'])

            channel_layer = get_channel_layer()

            if channel_layer is not None:
                async_to_sync(channel_layer.group_send)(
                    f'chat_{conversation_id}',
                    {
                        'type': 'read_receipt',
                        'message_id': message.id,
                        'reader_id': request.user.id,
                        'reader_username': request.user.username,
                    }
                )

        return Response(
            {
                "message": "Message marked as read.",
                "message_id": message.id,
                "is_read": message.is_read
            },
            status=status.HTTP_200_OK
        )


class AttachmentUploadView(APIView):

    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, conversation_id, message_id):

        message = get_object_or_404(
            Message.objects.filter(
                conversation__participants=request.user,
                conversation_id=conversation_id,
                sender=request.user
            ).distinct(),
            pk=message_id
        )

        serializer = AttachmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        attachment = serializer.save(message=message)

        attachment_data = AttachmentSerializer(
            message.attachments.all(),
            many=True
        ).data

        channel_layer = get_channel_layer()

        async_to_sync(channel_layer.group_send)(
            f'chat_{conversation_id}',
            {
                'type': 'chat_message',
                'message': message.content,
                'sender': message.sender_id,
                'message_id': message.id,
                'created_at': message.created_at.isoformat(),
                'attachments': attachment_data
            }
        )

        recipients = Conversation.objects.get(
            id=conversation_id
        ).participants.exclude(id=request.user.id)

        for recipient in recipients:

            notification = Notification.objects.create(
                recipient=recipient,
                message=message
            )

            async_to_sync(channel_layer.group_send)(
                f'notifications_{recipient.id}',
                {
                    'type': 'send_notification',
                    'notification_id': notification.id,
                    'sender': request.user.id,
                    'sender_username': request.user.username,
                    'message': message.content or (
                        f"Sent an attachment: {attachment.original_name}"
                    ),
                    'conversation_id': conversation_id,
                    'created_at': message.created_at.isoformat()
                }
            )

        return Response(
            AttachmentSerializer(attachment).data,
            status=status.HTTP_201_CREATED
        )


class AttachmentDownloadView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, attachment_id):

        attachment = get_object_or_404(
            Attachment.objects.filter(
                message__conversation__participants=request.user
            ).distinct(),
            pk=attachment_id
        )

        content_type, _ = mimetypes.guess_type(
            attachment.original_name
        )

        return FileResponse(
            attachment.file.open('rb'),
            as_attachment=True,
            filename=attachment.original_name,
            content_type=content_type or 'application/octet-stream'
        )
