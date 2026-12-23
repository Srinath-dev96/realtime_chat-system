
import os

from django.core.asgi import get_asgi_application

os.environ.setdefault(
    "DJANGO_SETTINGS_MODULE",
    "config.settings"
)

django_asgi_app = get_asgi_application()

from channels.routing import ProtocolTypeRouter, URLRouter

from chat.routing import (
    websocket_urlpatterns as chat_websocket_urlpatterns
)

from notifications.routing import (
    websocket_urlpatterns as notification_websocket_urlpatterns
)

from chat.middleware import JWTAuthMiddlewareStack


websocket_urlpatterns = (
    chat_websocket_urlpatterns
    + notification_websocket_urlpatterns
)


application = ProtocolTypeRouter({
    "http": django_asgi_app,
    "websocket": JWTAuthMiddlewareStack(
        URLRouter(websocket_urlpatterns)
    ),
})
