from rest_framework import generics, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response
from django.shortcuts import get_object_or_404

from .models import Notification
from .serializers import NotificationSerializer


class NotificationListView(generics.ListAPIView):

    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(
            recipient=self.request.user
        ).select_related(
            'message',
            'message__sender',
            'message__conversation'
        ).order_by('-created_at')


class UnreadNotificationCountView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):

        unread_count = Notification.objects.filter(
            recipient=request.user,
            is_read=False
        ).count()

        return Response({
            'unread_count': unread_count
        })


class MarkNotificationReadView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):

        notification = get_object_or_404(
            Notification,
            pk=pk,
            recipient=request.user
        )

        notification.is_read = True

        notification.save(
            update_fields=['is_read']
        )

        return Response({
            'message': 'Notification marked as read.',
            'is_read': notification.is_read
        }, status=status.HTTP_200_OK)


class MarkAllNotificationsReadView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):

        updated_count = Notification.objects.filter(
            recipient=request.user,
            is_read=False
        ).update(is_read=True)

        return Response({
            'message': 'All notifications marked as read.',
            'updated_count': updated_count
        }, status=status.HTTP_200_OK)