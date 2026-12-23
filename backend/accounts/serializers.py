
from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


class UserRegistrationSerializer(serializers.ModelSerializer):

    password2 = serializers.CharField(
        write_only=True
    )

    class Meta:
        model = User

        fields = [
            'id',
            'username',
            'email',
            'password',
            'password2'
        ]

        extra_kwargs = {
            'password': {
                'write_only': True
            }
        }

    def validate(self, data):

        if data['password'] != data['password2']:
            raise serializers.ValidationError(
                "Passwords do not match."
            )

        return data

    def create(self, validated_data):

        validated_data.pop('password2')

        user = User.objects.create_user(
            **validated_data
        )

        return user
class UserProfileSerializer(serializers.ModelSerializer):

    class Meta:
        model = User

        fields = [
            'id',
            'username',
            'email',
            'profile_picture',
            'is_online',
            'last_seen'
        ]

        read_only_fields = [
            'id',
            'is_online',
            'last_seen'
        ]