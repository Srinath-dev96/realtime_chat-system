from django.urls import path

from .views import (
    NotificationListView,
    UnreadNotificationCountView,
    MarkNotificationReadView,
    MarkAllNotificationsReadView,
)

urlpatterns = [

    path(
        '',
        NotificationListView.as_view(),
        name='notification-list'
    ),

    path(
        'unread-count/',
        UnreadNotificationCountView.as_view(),
        name='unread-notification-count'
    ),

    path(
        '<int:pk>/read/',
        MarkNotificationReadView.as_view(),
        name='notification-mark-read'
    ),

    path(
        'mark-all-read/',
        MarkAllNotificationsReadView.as_view(),
        name='notification-mark-all-read'
    ),

]