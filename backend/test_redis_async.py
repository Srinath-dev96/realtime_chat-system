
import asyncio
import redis.asyncio as redis


async def main():
    client = redis.Redis(
        host="127.0.0.1",
        port=6379,
        socket_connect_timeout=5,
        socket_timeout=5
    )

    try:
        result = await client.ping()
        print("ASYNC REDIS PING:", result)
    finally:
        await client.aclose()


asyncio.run(main())
