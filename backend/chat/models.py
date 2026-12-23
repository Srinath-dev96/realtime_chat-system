
from django.db import models
from django.conf import settings


class Conversation(models.Model):

    participants = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name="conversations"
    )

    # Group chat details
    name = models.CharField(
        max_length=100,
        blank=True,
        null=True
    )

    group_image = models.ImageField(
        upload_to="chat/group_images/",
        blank=True,
        null=True
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name or f"Conversation {self.id}"


class Message(models.Model):

    conversation = models.ForeignKey(
        Conversation,
        on_delete=models.CASCADE,
        related_name="messages"
    )

    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sent_messages"
    )

    content = models.TextField(blank=True)

    reply_to = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="replies"
    )

    is_edited = models.BooleanField(default=False)
    edited_at = models.DateTimeField(null=True, blank=True)

    is_deleted = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    is_read = models.BooleanField(default=False)

    def __str__(self):
        return f"Message from {self.sender.username}"


class Attachment(models.Model):

    class FileType(models.TextChoices):
        IMAGE = "image", "Image"
        VIDEO = "video", "Video"
        PDF = "pdf", "PDF"
        AUDIO = "audio", "Audio"

    message = models.ForeignKey(
        Message,
        on_delete=models.CASCADE,
        related_name="attachments"
    )

    file = models.FileField(
        upload_to="chat/attachments/%Y/%m/"
    )

    original_name = models.CharField(max_length=255)

    file_type = models.CharField(
        max_length=10,
        choices=FileType.choices
    )

    file_size = models.PositiveBigIntegerField()

    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.original_name


class MessageReaction(models.Model):

    class Emoji(models.TextChoices):
        LIKE = "👍", "Like"
        LOVE = "❤️", "Love"
        LAUGH = "😂", "Laugh"
        WOW = "😮", "Wow"
        SAD = "😢", "Sad"
        FIRE = "🔥", "Fire"

    message = models.ForeignKey(
        Message,
        on_delete=models.CASCADE,
        related_name="reactions"
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="message_reactions"
    )

    emoji = models.CharField(
        max_length=10,
        choices=Emoji.choices
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["message", "user"],
                name="unique_user_reaction_per_message"
            )
        ]

    def __str__(self):
        return f"{self.user.username} - {self.emoji}"
