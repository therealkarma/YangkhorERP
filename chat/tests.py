from unittest.mock import AsyncMock

from asgiref.sync import async_to_sync
from django.test import SimpleTestCase

from .consumers import ChatConsumer


class ChatConsumerTests(SimpleTestCase):
    def test_text_message_uses_authenticated_sender_not_client_sender_id(self):
        consumer = ChatConsumer(scope={})
        consumer.save_and_broadcast = AsyncMock()

        async_to_sync(consumer.handle_text_message)({
            'sender_id': 999,
            'message': 'hello',
        })

        consumer.save_and_broadcast.assert_awaited_once_with('hello', 'text')
