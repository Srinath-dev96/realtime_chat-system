
from django.urls import path

from .views import (
    ConversationListCreateView,
    ConversationDetailView,
    AddParticipantsView,
    MessageListCreateView,
    MessageSearchView,
    MessageDetailView,
    MarkMessageReadView,
    AttachmentUploadView,
    AttachmentDownloadView,
)

urlpatterns = [
    # Conversation APIs
    path(
        'conversations/',
        ConversationListCreateView.as_view(),
        name='conversation-list-create'
    ),

    path(
        'conversations/<int:pk>/',
        ConversationDetailView.as_view(),
        name='conversation-detail'
    ),

    path(
        'conversations/<int:pk>/participants/',
        AddParticipantsView.as_view(),
        name='add-participants'
    ),

    # Message Search API
    path(
        'messages/search/',
        MessageSearchView.as_view(),
        name='message-search'
    ),

    # Message APIs
    path(
        'conversations/<int:conversation_id>/messages/',
        MessageListCreateView.as_view(),
        name='message-list-create'
    ),

    path(
        'conversations/<int:conversation_id>/messages/<int:pk>/',
        MessageDetailView.as_view(),
        name='message-detail'
    ),

    path(
        'conversations/<int:conversation_id>/messages/<int:pk>/read/',
        MarkMessageReadView.as_view(),
        name='message-mark-read'
    ),

    # Attachment APIs
    path(
        'conversations/<int:conversation_id>/messages/<int:message_id>/attachments/',
        AttachmentUploadView.as_view(),
        name='attachment-upload'
    ),

    path(
        'attachments/<int:attachment_id>/download/',
        AttachmentDownloadView.as_view(),
        name='attachment-download'
    ),
]
