from urllib.parse import parse_qs

from channels.middleware import BaseMiddleware
from channels.db import database_sync_to_async

from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser

from rest_framework_simplejwt.tokens import AccessToken
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.settings import api_settings


User = get_user_model()


@database_sync_to_async
def get_user_from_token(token_key):

    try:
        token = AccessToken(token_key)

        user_id = token[api_settings.USER_ID_CLAIM]

        return User.objects.get(
            **{api_settings.USER_ID_FIELD: user_id}
        )

    except (
        InvalidToken,
        TokenError,
        User.DoesNotExist,
        KeyError,
        TypeError,
        ValueError
    ):
        return AnonymousUser()


class JWTAuthMiddleware(BaseMiddleware):

    async def __call__(self, scope, receive, send):

        query_string = scope.get('query_string', b'').decode()

        query_params = parse_qs(query_string)

        token = query_params.get('token', [None])[0]

        scope['user'] = (
            await get_user_from_token(token)
            if token
            else AnonymousUser()
        )

        return await super().__call__(scope, receive, send)


def JWTAuthMiddlewareStack(inner):

    return JWTAuthMiddleware(inner)