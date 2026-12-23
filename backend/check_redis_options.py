import os
import asyncio
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from channels.layers import get_channel_layer


async def main():
    layer = get_channel_layer()

    client = layer.connection(0)

    print("REDIS_CONNECTION_OPTIONS:")
    print(client.connection_pool.connection_kwargs)

    await layer.close_pools()


asyncio.run(main())