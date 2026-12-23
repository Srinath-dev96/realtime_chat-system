
import os
import asyncio

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django
django.setup()

from channels.layers import get_channel_layer


async def main():
    layer = get_channel_layer()
    channel = await layer.new_channel()

    try:
        print("Waiting for 15 seconds...")

        async def send_later():
            await asyncio.sleep(15)
            await layer.send(
                channel,
                {
                    "type": "test.message",
                    "text": "15-second delayed message"
                }
            )

        sender = asyncio.create_task(send_later())

        message = await asyncio.wait_for(
            layer.receive(channel),
            timeout=20
        )

        print("SUCCESS:", message)
        await sender

    finally:
        await layer.close_pools()

asyncio.run(main())
