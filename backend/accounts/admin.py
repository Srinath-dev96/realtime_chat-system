from django.contrib import admin

# Register your models here.
from django.contrib.auth.admin import UserAdmin
from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = (
        'username',
        'email',
        'is_online',
        'is_staff',
        'is_active',
    )

    list_filter = ('is_online', 'is_staff', 'is_active')

    search_fields = ('username', 'email')