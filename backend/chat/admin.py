from django.contrib import admin

# Register your models here.
from .models import Conversation, Message


@admin.register(Conversation)
class ConversationAdmin(admin.ModelAdmin):
    list_display = ('id', 'created_at')
    filter_horizontal = ('participants',)


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'conversation',
        'sender',
        'created_at',
        'is_read',
    )

    list_filter = ('is_read', 'created_at')
    search_fields = ('content', 'sender__username')
