
from django.urls import path

from .consumers import NotificationConsumer
from .presence_consumer import PresenceConsumer


websocket_urlpatterns = [
    path(
        "ws/notifications/",
        NotificationConsumer.as_asgi(),
        name="notification-websocket"
    ),
    path(
        "ws/presence/",
        PresenceConsumer.as_asgi(),
        name="presence-websocket"
    ),
]
