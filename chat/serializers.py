from rest_framework import serializers
from .models import ChatGroup, Message
from django.contrib.auth.models import User

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username']

class ChatGroupSerializer(serializers.ModelSerializer):
    members = UserSerializer(many=True, read_only=True)
    member_ids = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        many=True,
        write_only=True,
        required=False
    )

    class Meta:
        model = ChatGroup
        fields = ['id', 'name', 'members', 'member_ids', 'created_at']

    def create(self, validated_data):
        member_ids = validated_data.pop('member_ids', [])
        group = ChatGroup.objects.create(**validated_data)
        if member_ids:
            group.members.set(member_ids)
        return group

    def update(self, instance, validated_data):
        member_ids = validated_data.pop('member_ids', None)
        instance.name = validated_data.get('name', instance.name)
        instance.save()
        if member_ids is not None:
            instance.members.set(member_ids)
        return instance

class MessageSerializer(serializers.ModelSerializer):
    sender = UserSerializer(read_only=True)

    class Meta:
        model = Message
        fields = ['id', 'group', 'sender', 'content', 'timestamp']