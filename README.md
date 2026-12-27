
# Connectly – Real-Time Chat & Notification System

A full-stack real-time messaging application that enables users to communicate through private one-to-one conversations with instant message delivery and notifications.

## 🚀 Project Overview

Connectly is designed to provide a smooth and responsive messaging experience using WebSockets and modern web technologies.

## ✨ Features

- User registration and login
- JWT authentication
- Private one-to-one conversations
- Real-time messaging using WebSockets
- Typing indicators
- Online and offline user presence
- Message delivered and read receipts
- Edit and delete messages
- Reply to messages
- Emoji reactions
- Image, video, PDF and audio attachments
- Voice recording
- Real-time notifications
- Message search

## 🛠️ Technology Stack

### Frontend
- React.js
- Vite
- JavaScript
- Bootstrap
- HTML and CSS

### Backend
- Python
- Django
- Django REST Framework
- Django Channels
- Daphne
- Celery
- JWT Authentication

### Database and Real-Time Communication
- PostgreSQL
- Redis
- WebSockets

### Deployment and Infrastructure
- AWS EC2
- Nginx
- Linux
- HTTPS
- DuckDNS

## 🏗️ System Architecture

```text
             User / Browser
                   |
                   v
          React.js Frontend
                   |
          -------------------
          |                 |
          v                 v
       REST API          WebSocket
          |                 |
          v                 v
       Django          Django Channels
          |                 |
          v                 v
      PostgreSQL          Redis
          |
          v
       Celery
    Background Tasks

       AWS EC2
          |
         Nginx
          |
       HTTPS
```

## 💬 Real-Time Messaging Flow

1. User logs into the application.
2. Backend validates JWT authentication.
3. User opens a private conversation.
4. WebSocket connection is established.
5. Messages are transmitted in real time.
6. Backend processes and stores messages.
7. Redis supports real-time communication.
8. Notifications and message status are updated.

## 📂 Project Structure

```text
realtime_chat-system/
│
├── backend/
│   ├── accounts/
│   ├── chat/
│   ├── notifications/
│   └── manage.py
│
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── postman/
├── .postman/
└── .gitignore
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/Srinath-dev96/realtime_chat-system.git
cd realtime_chat-system
```

### 2. Backend setup

```bash
cd backend
python -m venv venv
```

Activate the virtual environment.

Windows:

```powershell
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure your environment variables and database settings before running migrations.

```bash
python manage.py migrate
python manage.py runserver
```

### 3. Frontend setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Configure the frontend API URL and WebSocket URL according to your local backend environment.

## ☁️ Deployment

The application is deployed using AWS EC2 with Nginx and HTTPS.

Live Demo: https://srinath-chat.duckdns.org

## 👨‍💻 Developer

**Srinath**

- GitHub: https://github.com/Srinath-dev96
- Project: https://github.com/Srinath-dev96/realtime_chat-system

---

⭐ If you find this project useful, consider giving it a star!
