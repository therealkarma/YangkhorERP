# chat/urls.py
from django.urls import path
from . import views

urlpatterns = [
    path('groups/', views.ChatGroupListCreateView.as_view(), name='chat-groups'),
    path('groups/<int:pk>/', views.ChatGroupDetailView.as_view(), name='chat-group-detail'),
    path('groups/<int:group_id>/messages/', views.MessageListView.as_view(), name='chat-messages'),
    path('messages/<int:message_id>/delete/', views.DeleteMessageView.as_view(), name='delete-message'),
]