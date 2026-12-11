# chat/consumers.py

import json
from channels.generic.websocket import AsyncWebsocketConsumer
from asgiref.sync import sync_to_async
from .models import ChatGroup, Message
from django.contrib.auth.models import User
from rest_framework_simplejwt.tokens import AccessToken
from urllib.parse import parse_qs

class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        # 1. Get Group ID from URL route
        self.group_name = self.scope['url_route']['kwargs'].get('group_id')
        # 2. Extract Token from Query String (e.g., ws://...?token=eyJ...)
        query_string = self.scope.get('query_string', b'').decode()
        query_params = parse_qs(query_string)
        token_key = query_params.get('token', [None])[0]

        self.user = None
        print(f"DEBUG: Connecting to group {self.group_name}")
        print(f"DEBUG: Token found: {bool(token_key)}")

        if token_key:
            try:
                # Validate the JWT token
                access_token = AccessToken(token_key)
                user_id = access_token['user_id']
                # Fetch user from DB
                self.user = await sync_to_async(User.objects.get)(id=user_id)
                print(f"DEBUG: Authenticated as {self.user.username}")
            except Exception as e:
                print(f"DEBUG: JWT Validation Error: {str(e)}")
                await self.close(code=401)
                return
        else:
            print("DEBUG: No token provided in WebSocket URL")
            await self.close(code=401)
            return

        # 3. Accept Connection if User is Valid
        if self.user and self.user.is_authenticated:
            is_member = await sync_to_async(
                ChatGroup.objects.filter(
                    pk=self.group_name,
                    members=self.user,
                ).exists
            )()
            if not is_member:
                await self.close(code=4403)
                return
            await self.channel_layer.group_add(
                self.group_name,
                self.channel_name
            )
            await self.accept()
            print(f"SUCCESS: WebSocket Connected for {self.user.username}")
        else:
            print("FAILURE: User not authenticated")
            await self.close(code=401)

    async def disconnect(self, close_code):
        if self.user and self.user.is_authenticated:
            await self.channel_layer.group_discard(
                self.group_name,
                self.channel_name
            )
            print(f"DISCONNECTED: {self.user.username}")

    async def receive(self, text_data):
        data = json.loads(text_data)
        message_type = data.get('type', 'text')
        if message_type == 'text':
            await self.handle_text_message(data)
        elif message_type == 'typing':
            await self.handle_typing_status(data)

    async def handle_text_message(self, data):
        message_content = data.get('message')
        if not message_content:
            return
        await self.save_and_broadcast(message_content, 'text')

    async def handle_typing_status(self, data):
        pass

    async def save_and_broadcast(self, message_content, msg_type):
        @sync_to_async
        def save_message():
            group = ChatGroup.objects.filter(
                pk=self.group_name,
                members=self.user,
            ).first()
            if group is None:
                return None
            return Message.objects.create(
                group=group,
                sender=self.user,
                content=message_content,
                message_type=msg_type
            )

        new_message = await save_message()
        if new_message is None:
            await self.close(code=4403)
            return

        await self.channel_layer.group_send(
            self.group_name,
            {
                'type': 'chat_message',
                'message': {
                    'id': new_message.id,
                    'sender_id': new_message.sender.id,
                    'sender_name': new_message.sender.username,
                    'content': new_message.content,
                    'timestamp': new_message.timestamp.strftime('%Y-%m-%d %H:%M:%S'),
                    'type': msg_type
                }
            }
        )

    async def chat_message(self, event):
        message = event['message']
        await self.send(text_data=json.dumps({
            'type': 'chat_message',
            'message': message
        }))