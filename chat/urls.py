# chat/urls.py
from django.urls import path
from . import views
# WhatsApp-style direct messages, unread counts and seen ticks
from . import direct_views

urlpatterns = [
    path('groups/', views.ChatGroupListCreateView.as_view(), name='chat-groups'),
    path('groups/<int:pk>/', views.ChatGroupDetailView.as_view(), name='chat-group-detail'),
    path('groups/<int:group_id>/messages/', views.MessageListView.as_view(), name='chat-messages'),
    path('messages/<int:message_id>/delete/', views.DeleteMessageView.as_view(), name='delete-message'),
    # --- Team Chat (direct messages) ---
    path('users/', direct_views.ChatUserSearchView.as_view(), name='chat-users'),
    path('conversations/', direct_views.ConversationListView.as_view(), name='chat-conversations'),
    path('direct/', direct_views.DirectChatView.as_view(), name='chat-direct'),
    path('conversations/<int:pk>/messages/', direct_views.ConversationMessagesView.as_view(), name='chat-conv-messages'),
    path('conversations/<int:pk>/read/', direct_views.ConversationReadView.as_view(), name='chat-conv-read'),
    path('messages/<int:message_id>/unsend/', direct_views.UnsendMessageView.as_view(), name='chat-unsend'),
    path('unread/', direct_views.ChatUnreadCountView.as_view(), name='chat-unread'),
]