"""Optional shared forecast cache. Expiry is checked even before DynamoDB TTL cleanup."""

import asyncio
from functools import lru_cache
from hashlib import sha256
import json
import logging
from time import time


@lru_cache(maxsize=1)
def client():
    import boto3
    from botocore.config import Config

    return boto3.client(
        "dynamodb",
        config=Config(connect_timeout=1, read_timeout=1, retries={"max_attempts": 0}),
    )


class SharedCache:
    def __init__(self, name):
        self.name = name

    @staticmethod
    def key(key):
        return {"cache_key": {"S": sha256(json.dumps(key).encode()).hexdigest()}}

    async def read(self, key):
        try:
            async with asyncio.timeout(1):
                response = await asyncio.to_thread(
                    lambda: client().get_item(TableName=self.name, Key=self.key(key))
                )
            item = response.get("Item")
            if item and int(item["expires_at"]["N"]) > time():
                return json.loads(item["payload"]["B"])
        except Exception:
            logging.warning('{"event":"cache_read_failed"}')
        return None

    async def write(self, key, data, ttl):
        if len(data) > 380000:
            return
        try:
            item = self.key(key) | {
                "expires_at": {"N": str(int(time()) + ttl)},
                "payload": {"B": data},
            }
            async with asyncio.timeout(1):
                await asyncio.to_thread(
                    lambda: client().put_item(TableName=self.name, Item=item)
                )
        except Exception:
            logging.warning('{"event":"cache_write_failed"}')
