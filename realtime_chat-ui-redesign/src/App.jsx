
import { useCallback, useEffect, useRef, useState } from "react";

import Login from "./components/Login";
import Register from "./components/Register";
import AttachmentItem from "./components/AttachmentItem";
import Notification from "./components/Notification";
import Presence from "./components/Presence";
import ChatList from "./components/ChatList";
import {
  API_BASE,
  CONVERSATION_ID,
  EXISTING_ATTACHMENT_ID,
} from "./config/constants";

import {
  handleAudioPlay,
  stopActiveAudio,
} from "./utils/audio";

const REACTION_EMOJIS = ["ðŸ‘", "â¤ï¸", "ðŸ˜‚", "ðŸ˜®", "ðŸ˜¢", "ðŸ”¥"];

export default function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showRegister, setShowRegister] = useState(false);
  const [accessToken, setAccessToken] = useState("");
  const [currentUserId, setCurrentUserId] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [users, setUsers] = useState([]);
  const [showNewChat, setShowNewChat] = useState(false);
  const [selectedChatUser, setSelectedChatUser] = useState(null);
  const [conversationLoading, setConversationLoading] = useState(false);

  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatStatus, setChatStatus] = useState("Connecting...");
  const [chatSending, setChatSending] = useState(false);

  const [replyingTo, setReplyingTo] = useState(null);

  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editInput, setEditInput] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  const [deletingMessageId, setDeletingMessageId] = useState(null);

  const [typingUser, setTypingUser] = useState("");

  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [secureAudioUrl, setSecureAudioUrl] = useState("");

  const [duration, setDuration] = useState(0);
  const [playerDuration, setPlayerDuration] = useState(0);
  const [playerCurrentTime, setPlayerCurrentTime] = useState(0);

  const [loading, setLoading] = useState(false);
  const [voiceUploading, setVoiceUploading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [playerLoading, setPlayerLoading] = useState(false);

  const [fileUploading, setFileUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);

  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [playerError, setPlayerError] = useState("");
  const [message, setMessage] = useState("");

  const [uploadedAttachmentId, setUploadedAttachmentId] = useState(null);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const startTimeRef = useRef(null);
  const audioBlobRef = useRef(null);
  const previewUrlRef = useRef("");
  const secureAudioUrlRef = useRef("");
  const chatSocketRef = useRef(null);
  const fileInputRef = useRef(null);

  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);

  const [conversationId, setConversationId] = useState(null);
  const attachmentId = EXISTING_ATTACHMENT_ID;

  function getUserIdFromToken(token) {
    try {
      const payloadPart = token.split(".")[1];
      if (!payloadPart) return null;

      const normalized = payloadPart
        .replace(/-/g, "+")
        .replace(/_/g, "/");

      const decoded = atob(normalized);
      const payload = JSON.parse(decoded);

      return payload.user_id ?? payload.userId ?? payload.id ?? null;
    } catch {
      return null;
    }
  }

  function getSenderId(chatMessage) {
    const sender = chatMessage?.sender;

    if (sender && typeof sender === "object") {
      return sender.id ?? sender.pk ?? null;
    }

    return sender ?? null;
  }

  function getMessageSenderName(chatMessage) {
    return (
      chatMessage?.sender_username ||
      chatMessage?.sender?.username ||
      (typeof chatMessage?.sender === "object"
        ? "User"
        : `User ${chatMessage?.sender ?? ""}`)
    );
  }

  function getMessagePreview(chatMessage) {
    if (chatMessage?.is_deleted) {
      return "This message was deleted";
    }

    const content = chatMessage?.content || chatMessage?.text;

    if (content?.trim()) {
      return content;
    }

    if (chatMessage?.attachments?.length) {
      return chatMessage.attachments[0].original_name || "Attachment";
    }

    return "Message";
  }

  function isOwnMessage(chatMessage) {
    const senderUsername =
      chatMessage?.sender_username ||
      (typeof chatMessage?.sender === "object"
        ? chatMessage.sender.username
        : null);

    if (senderUsername) {
      return senderUsername === username;
    }

    const senderId = getSenderId(chatMessage);

    if (senderId !== null && currentUserId !== null) {
      return String(senderId) === String(currentUserId);
    }

    return false;
  }

  // Send an emoji reaction through WebSocket
  function handleReaction(chatMessage, emoji) {
    if (chatMessage.is_deleted) return;

    const socket = chatSocketRef.current;

    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setError("Chat is not connected. Please try again.");
      return;
    }

    setError("");

    try {
      socket.send(
        JSON.stringify({
          type: "message_reaction",
          message_id: chatMessage.id,
          emoji,
        })
      );
    } catch {
      setError("Unable to send reaction.");
    }
  }

  // Check whether the current user selected an emoji
  function isMyReaction(reaction) {
    if (currentUserId !== null && reaction.user !== undefined) {
      const reactionUserId =
        typeof reaction.user === "object"
          ? reaction.user.id ?? reaction.user.pk
          : reaction.user;

      return String(reactionUserId) === String(currentUserId);
    }

    return reaction.username === username;
  }

  // Count reactions for each emoji
  function getReactionCount(reactions, emoji) {
    return reactions.filter((reaction) => reaction.emoji === emoji).length;
  }

  function handleReply(chatMessage) {
    setReplyingTo(chatMessage);
    setError("");

    document.getElementById("chat-message-input")?.focus();
  }

  function cancelReply() {
    setReplyingTo(null);
  }

  function scrollToOriginalMessage(id) {
    const element = document.getElementById(`message-${id}`);

    if (element) {
      element.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }

  function handleEdit(chatMessage) {
    if (!isOwnMessage(chatMessage)) return;

    if (chatMessage.is_deleted) {
      setError("Deleted messages cannot be edited.");
      return;
    }

    if (chatMessage.attachments?.length) {
      setError("Messages containing attachments cannot be edited.");
      return;
    }

    setEditingMessageId(chatMessage.id);
    setEditInput(chatMessage.content || chatMessage.text || "");
    setError("");
    setMessage("");
    setReplyingTo(null);
  }

  function cancelEdit() {
    setEditingMessageId(null);
    setEditInput("");
    setEditSaving(false);
  }

  function saveEditedMessage(event) {
    event.preventDefault();

    const newContent = editInput.trim();

    if (!newContent) {
      setError("Message cannot be empty.");
      return;
    }

    const socket = chatSocketRef.current;

    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setError("Chat is not connected. Please try again.");
      return;
    }

    setError("");
    setEditSaving(true);

    try {
      socket.send(
        JSON.stringify({
          type: "edit_message",
          message_id: editingMessageId,
          message: newContent,
        })
      );
    } catch {
      setError("Unable to send edit request.");
      setEditSaving(false);
    }
  }

  function deleteMessage(chatMessage) {
    if (!isOwnMessage(chatMessage)) {
      setError("You can only delete your own messages.");
      return;
    }

    if (chatMessage.is_deleted) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this message?"
    );

    if (!confirmed) return;

    const socket = chatSocketRef.current;

    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setError("Chat is not connected. Please try again.");
      return;
    }

    setError("");
    setMessage("");
    setDeletingMessageId(chatMessage.id);

    if (String(editingMessageId) === String(chatMessage.id)) {
      cancelEdit();
    }

    try {
      socket.send(
        JSON.stringify({
          type: "delete_message",
          message_id: chatMessage.id,
        })
      );
    } catch {
      setError("Unable to send delete request.");
      setDeletingMessageId(null);
    }
  }

  function sendTypingEvent(eventType) {
    const socket = chatSocketRef.current;

    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    socket.send(JSON.stringify({ type: eventType }));
  }

  function stopTyping() {
    clearTimeout(typingTimerRef.current);

    if (isTypingRef.current) {
      sendTypingEvent("typing_stop");
      isTypingRef.current = false;
    }
  }

  function handleChatInputChange(event) {
    const value = event.target.value;

    setChatInput(value);

    if (!value.trim()) {
      stopTyping();
      return;
    }

    if (!isTypingRef.current) {
      sendTypingEvent("typing_start");
      isTypingRef.current = true;
    }

    clearTimeout(typingTimerRef.current);

    typingTimerRef.current = setTimeout(() => {
      stopTyping();
    }, 1500);
  }

const markMessageAsRead = useCallback(async (id) => {
    if (!accessToken || !id) return;

    try {
      const response = await fetch(
        `${API_BASE}/api/chat/conversations/${conversationId}/messages/${id}/read/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (response.ok) {
        setMessages((previous) =>
          previous.map((item) =>
            String(item.id) === String(id)
              ? { ...item, is_read: true }
              : item
          )
        );
      }
    } catch (err) {
      console.error("Unable to mark message as read:", err);
    }
  }, [accessToken, conversationId]);

    useEffect(() => {
    if (accessToken) {
      fetchConversations();
      fetchUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, conversationId]); 

  useEffect(() => {
    if (!accessToken || !conversationId) {
      return undefined;
    }
    const websocketBase = API_BASE.replace(/^http/, "ws");

    const socket = new WebSocket(
      `${websocketBase}/ws/chat/${conversationId}/?token=${encodeURIComponent(
        accessToken
      )}`
    );

    chatSocketRef.current = socket;
    socket.onopen = () => setChatStatus("Connected");

    socket.onmessage = async (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.error || data.type === "error") {
          setError(data.error || "An unexpected chat error occurred.");
          setChatSending(false);
          setEditSaving(false);
          setDeletingMessageId(null);
          return;
        }

        if (data.type === "typing_status") {
          setTypingUser(data.is_typing ? data.username : "");
          return;
        }

        // Receive real-time reaction updates
        if (data.type === "message_reaction_updated") {
          setMessages((previous) =>
            previous.map((item) =>
              String(item.id) === String(data.message_id)
                ? {
                    ...item,
                    reactions: Array.isArray(data.reactions)
                      ? data.reactions
                      : [],
                  }
                : item
            )
          );

          return;
        }

        if (data.type === "message_edited") {
          setMessages((previous) =>
            previous.map((item) =>
              String(item.id) === String(data.message_id)
                ? {
                    ...item,
                    content: data.message,
                    is_edited: data.is_edited,
                    edited_at: data.edited_at,
                  }
                : item
            )
          );

          setEditingMessageId(null);
          setEditInput("");
          setEditSaving(false);
          setError("");

          return;
        }

        if (data.type === "message_deleted") {
          setMessages((previous) =>
            previous.map((item) => {
              if (String(item.id) === String(data.message_id)) {
                return {
                  ...item,
                  content: "",
                  text: "",
                  is_deleted: true,
                  deleted_at: data.deleted_at,
                  attachments: [],
                  reactions: [],
                };
              }

              if (
                String(item.reply_to) === String(data.message_id) &&
                item.reply_message
              ) {
                return {
                  ...item,
                  reply_message: {
                    ...item.reply_message,
                    content: "",
                    is_deleted: true,
                  },
                };
              }

              return item;
            })
          );

          setReplyingTo((previous) => {
            if (
              previous &&
              String(previous.id) === String(data.message_id)
            ) {
              return {
                ...previous,
                content: "",
                is_deleted: true,
                attachments: [],
              };
            }

            return previous;
          });

          setDeletingMessageId(null);
          setEditingMessageId((previous) =>
            String(previous) === String(data.message_id) ? null : previous
          );
          setEditInput("");
          setEditSaving(false);
          setError("");

          return;
        }

        if (data.type === "read_receipt") {
          setMessages((previous) =>
            previous.map((item) =>
              String(item.id) === String(data.message_id)
                ? { ...item, is_read: true }
                : item
            )
          );
          return;
        }

        if (data.type === "delivered_receipt") {
          setMessages((previous) =>
            previous.map((item) =>
              String(item.id) === String(data.message_id)
                ? { ...item, is_delivered: true }
                : item
            )
          );
          return;
        }

        if (data.type === "chat_message" || data.message_id) {
          const newMessage = {
            id: data.message_id,
            sender: data.sender,
            sender_username: data.sender_username,
            content: data.message,
            created_at: data.created_at,
            is_read: Boolean(data.is_read),
            is_edited: Boolean(data.is_edited),
            edited_at: data.edited_at ?? null,
            is_deleted: Boolean(data.is_deleted),
            deleted_at: data.deleted_at ?? null,
            attachments: Array.isArray(data.attachments)
              ? data.attachments
              : [],
            reply_to: data.reply_to ?? null,
            reply_message: data.reply_message ?? null,
            reactions: Array.isArray(data.reactions)
              ? data.reactions
              : [],
          };

          setMessages((previousMessages) => {
            const existingIndex = previousMessages.findIndex(
              (item) => String(item.id) === String(newMessage.id)
            );

            let updatedMessages;

            if (existingIndex !== -1) {
              updatedMessages = [...previousMessages];

              updatedMessages[existingIndex] = {
                ...updatedMessages[existingIndex],
                ...newMessage,
                attachments:
                  newMessage.attachments.length > 0
                    ? newMessage.attachments
                    : updatedMessages[existingIndex].attachments || [],
                reactions:
                  newMessage.reactions.length > 0
                    ? newMessage.reactions
                    : updatedMessages[existingIndex].reactions || [],
              };
            } else {
              updatedMessages = [...previousMessages, newMessage];
            }

            return updatedMessages.sort(
              (a, b) =>
                new Date(a.created_at) - new Date(b.created_at)
            );
          });

          setChatSending(false);

          const incomingSenderId = newMessage.sender;

          const isIncoming =
            currentUserId !== null &&
            incomingSenderId !== null &&
            String(incomingSenderId) !== String(currentUserId);

          if (isIncoming && newMessage.id) {
            markMessageAsRead(newMessage.id);
          }
        }
      } catch {
        setError("Unable to process the incoming chat message.");
      }
    };

    socket.onerror = () => setChatStatus("Connection error");

    socket.onclose = () => {
      setChatStatus("Disconnected");
      setChatSending(false);
      setEditSaving(false);
      setDeletingMessageId(null);
      setTypingUser("");
      isTypingRef.current = false;
      clearTimeout(typingTimerRef.current);
    };

    return () => {
      clearTimeout(typingTimerRef.current);
      isTypingRef.current = false;
      socket.close();

      if (chatSocketRef.current === socket) {
        chatSocketRef.current = null;
      }
    };
  }, [accessToken, conversationId, currentUserId, markMessageAsRead]);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      clearTimeout(typingTimerRef.current);

      streamRef.current?.getTracks().forEach((track) => track.stop());

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }

      if (secureAudioUrlRef.current) {
        URL.revokeObjectURL(secureAudioUrlRef.current);
      }

      stopActiveAudio();
    };
  }, []);

   async function fetchConversations() {
    if (!accessToken) return;

    setConversationLoading(true);

    try {
      const response = await fetch(
        `${API_BASE}/api/chat/conversations/`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to load conversations.");
      }

      setConversations(
        Array.isArray(data) ? data : data.results || []
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setConversationLoading(false);
    }
  }

  async function fetchUsers() {
    if (!accessToken) return;

    try {
      const response = await fetch(
        `${API_BASE}/api/accounts/users/`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to load users.");
      }

      setUsers(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      setError(err.message);
    }
  }
    function openConversation(conversation) {
    const participantIds = (conversation.participants || []).map(
      (participant) =>
        typeof participant === "object"
          ? participant.id
          : participant
    );

    const otherUserId = participantIds.find(
      (id) => String(id) !== String(currentUserId)
    );

    const otherUser = users.find(
      (user) => String(user.id) === String(otherUserId)
    );

    setSelectedChatUser(otherUser || null);
    setConversationId(conversation.id);
    setMessages([]);
    setShowNewChat(false);
    setError("");
    setHistoryError("");
  }

    async function startPrivateChat(user) {
    if (!accessToken || !user?.id) return;

    setError("");
    setConversationLoading(true);

    try {
      const existingConversation = conversations.find((conversation) => {
        const participantIds = (conversation.participants || []).map(
          (participant) =>
            typeof participant === "object"
              ? participant.id
              : participant
        );

        return (
          participantIds.length === 2 &&
          participantIds.some(
            (id) => String(id) === String(currentUserId)
          ) &&
          participantIds.some(
            (id) => String(id) === String(user.id)
          )
        );
      });

      if (existingConversation) {
        openConversation(existingConversation);
        return;
      }

      const response = await fetch(
        `${API_BASE}/api/chat/conversations/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            participants: [user.id],
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to create private conversation."
        );
      }

      setConversations((previous) => [...previous, data]);
      setSelectedChatUser(user);
      setConversationId(data.id);
      setMessages([]);
      setShowNewChat(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setConversationLoading(false);
    }
  }
  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);

    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatDate(date) {
    return new Date(date).toLocaleString();
  }

  function formatFileSize(bytes) {
    if (!bytes) return "0 KB";

    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  function updatePreviewUrl(blob) {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }

    const url = URL.createObjectURL(blob);

    previewUrlRef.current = url;
    setAudioUrl(url);
  }

  function updateSecureAudioUrl(blob) {
    if (secureAudioUrlRef.current) {
      URL.revokeObjectURL(secureAudioUrlRef.current);
    }

    const url = URL.createObjectURL(blob);

    secureAudioUrlRef.current = url;
    setSecureAudioUrl(url);
  }

  async function login(event) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_BASE}/api/accounts/login/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Login failed. Check your credentials."
        );
      }

      if (!data.access) {
        throw new Error("Login response did not contain an access token.");
      }

      setCurrentUserId(
        data.user?.id ??
        data.user_id ??
        data.id ??
        getUserIdFromToken(data.access)
      );

      setAccessToken(data.access);
      setPassword("");
      setMessage("Login successful!");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function register(userData) {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_BASE}/api/accounts/register/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(userData),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const firstError = Object.values(data).flat().find(
          (value) => typeof value === "string"
        );
        throw new Error(firstError || "Registration failed. Please check your details.");
      }

      setUsername(userData.username);
      setPassword("");
      setShowRegister(false);
      setMessage("Registration successful! Please log in.");
    } catch (err) {
      setError(err.message || "Unable to register.");
       throw err;
    } finally {
      setLoading(false);
    }
  }

async function markIncomingMessagesAsRead(messageList) {
    if (!Array.isArray(messageList) || currentUserId === null) return;

    const unreadIncoming = messageList.filter((item) => {
      const senderId = getSenderId(item);

      return (
        !item.is_read &&
        !item.is_deleted &&
        senderId !== null &&
        String(senderId) !== String(currentUserId)
      );
    });

    for (const item of unreadIncoming) {
      await markMessageAsRead(item.id);
    }
  }

  async function fetchMessages() {
    if (!accessToken || !conversationId) return;

    setHistoryLoading(true);
    setHistoryError("");

    try {
      const response = await fetch(
        `${API_BASE}/api/chat/conversations/${conversationId}/messages/`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to load chat history.");
      }

      const messageList = Array.isArray(data)
        ? data
        : data.results || [];

      messageList.sort(
        (a, b) => new Date(a.created_at) - new Date(b.created_at)
      );

      setMessages((previousMessages) => {
        const combined = [...messageList];

        previousMessages.forEach((item) => {
          const exists = combined.some(
            (existing) => String(existing.id) === String(item.id)
          );

          if (!exists) combined.push(item);
        });

        return combined.sort(
          (a, b) => new Date(a.created_at) - new Date(b.created_at)
        );
      });

      await markIncomingMessagesAsRead(messageList);
    } catch (err) {
      setHistoryError(err.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  function sendChatMessage(event) {
    event.preventDefault();

    const text = chatInput.trim();

    if (!text) return;

    const socket = chatSocketRef.current;

    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setError("Chat is not connected. Please wait and try again.");
      return;
    }

    setError("");
    setChatSending(true);

    try {
      stopTyping();

      socket.send(
        JSON.stringify({
          message: text,
          reply_to: replyingTo ? replyingTo.id : null,
        })
      );

      setChatInput("");
      setReplyingTo(null);
    } catch {
      setError("Unable to send the message.");
      setChatSending(false);
    }
  }

  function handleFileSelection(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedExtensions = [
      "jpg", "jpeg", "png", "webp",
      "pdf", "mp4", "webm", "mov",
    ];

    const extension = file.name.split(".").pop().toLowerCase();

    if (!allowedExtensions.includes(extension)) {
      setError("Please select an image, video or PDF file.");
      event.target.value = "";
      return;
    }

    const maxSize = 10 * 1024 * 1024;

    if (file.size > maxSize) {
      setError("File size must not exceed 10 MB.");
      event.target.value = "";
      return;
    }

    setError("");
    setMessage("");
    setSelectedFile(file);
  }

  async function uploadChatFile() {
    if (!selectedFile) {
      setError("Please select a file first.");
      return;
    }

    setFileUploading(true);
    setError("");
    setMessage("");

    try {
      const messageResponse = await fetch(
        `${API_BASE}/api/chat/conversations/${conversationId}/messages/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            conversation: conversationId,
            content: "",
          }),
        }
      );

      const newMessage = await messageResponse.json();

      if (!messageResponse.ok) {
        throw new Error(
          newMessage.detail || "Unable to create chat message."
        );
      }

      const formData = new FormData();
      formData.append("file", selectedFile);

      const uploadResponse = await fetch(
        `${API_BASE}/api/chat/conversations/${conversationId}/messages/${newMessage.id}/attachments/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          body: formData,
        }
      );

      const attachmentData = await uploadResponse.json();

      if (!uploadResponse.ok) {
        throw new Error(
          attachmentData.detail || "File upload failed."
        );
      }

      setMessage(`${selectedFile.name} uploaded successfully!`);
      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await fetchMessages();
    } catch (err) {
      setError(err.message || "Unable to upload file.");
    } finally {
      setFileUploading(false);
    }
  }

  async function startRecording() {
    setError("");
    setMessage("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/ogg";

      const recorder = new MediaRecorder(stream, { mimeType });

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType,
        });

        audioBlobRef.current = blob;
        updatePreviewUrl(blob);

        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };

      recorder.start();

      setRecording(true);
      setDuration(0);
      startTimeRef.current = Date.now();

      timerRef.current = setInterval(() => {
        setDuration(
          Math.floor((Date.now() - startTimeRef.current) / 1000)
        );
      }, 1000);
    } catch (err) {
      setError(err.message || "Microphone access failed.");
    }
  }

  function stopRecording() {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }

    clearInterval(timerRef.current);
    setRecording(false);
  }

  function cancelRecording() {
    clearInterval(timerRef.current);

    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.ondataavailable = null;
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    audioBlobRef.current = null;

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = "";
    }

    setAudioUrl("");
    setRecording(false);
    setDuration(0);
  }

  async function fetchSecureAudio(id) {
    setPlayerLoading(true);
    setPlayerError("");

    try {
      const response = await fetch(
        `${API_BASE}/api/chat/attachments/${id}/download/`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        throw new Error(
          data.detail || `Download failed: HTTP ${response.status}`
        );
      }

      const blob = await response.blob();

      if (!blob.size) {
        throw new Error("Downloaded audio is empty.");
      }

      updateSecureAudioUrl(blob);
    } catch (err) {
      setPlayerError(err.message);
    } finally {
      setPlayerLoading(false);
    }
  }

  async function uploadVoiceMessage() {
    const audioBlob = audioBlobRef.current;

    if (!audioBlob || audioBlob.size === 0) {
      setError("Please record your voice again. The recording is empty.");
      return;
    }

    if (!accessToken) {
      setError("Please login first.");
      return;
    }

    if (voiceUploading) return;

    setVoiceUploading(true);
    setError("");
    setMessage("");

    try {
      const messageResponse = await fetch(
        `${API_BASE}/api/chat/conversations/${conversationId}/messages/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            conversation: conversationId,
            content: "ðŸŽ¤ Voice message",
          }),
        }
      );

      const newMessage = await messageResponse.json().catch(() => ({}));

      if (!messageResponse.ok) {
        throw new Error(
          newMessage.detail ||
          newMessage.message ||
          `Could not create voice message (HTTP ${messageResponse.status}).`
        );
      }

      if (!newMessage.id) {
        throw new Error("The server did not return a message ID.");
      }

      const formData = new FormData();

      const audioExtension = audioBlob.type.includes("ogg")
        ? "ogg"
        : "webm";

      formData.append(
        "file",
        audioBlob,
        `voice-message.${audioExtension}`
      );

      const uploadResponse = await fetch(
        `${API_BASE}/api/chat/conversations/${conversationId}/messages/${newMessage.id}/attachments/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          body: formData,
        }
      );

      const attachmentData = await uploadResponse.json().catch(() => ({}));

      if (!uploadResponse.ok) {
        throw new Error(
          attachmentData.detail ||
          attachmentData.message ||
          `Voice upload failed (HTTP ${uploadResponse.status}).`
        );
      }

      const newAttachmentId =
        attachmentData.id ||
        attachmentData.attachment?.id ||
        attachmentData.attachment_id ||
        null;

      setUploadedAttachmentId(newAttachmentId);
      setMessage("Voice message uploaded successfully.");

      audioBlobRef.current = null;

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = "";
      }

      setAudioUrl("");
      await fetchMessages();
    } catch (err) {
      setError(err.message || "Unable to send voice message.");
    } finally {
      setVoiceUploading(false);
    }
  }

  async function loadSecureAudio() {
    await fetchSecureAudio(attachmentId);
  }

  function logout() {
    stopTyping();
    stopActiveAudio();
    clearInterval(timerRef.current);
    clearTimeout(typingTimerRef.current);

    if (chatSocketRef.current) {
      chatSocketRef.current.close();
      chatSocketRef.current = null;
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = "";
    }

    if (secureAudioUrlRef.current) {
      URL.revokeObjectURL(secureAudioUrlRef.current);
      secureAudioUrlRef.current = "";
    }

    isTypingRef.current = false;

    setTypingUser("");
    setAccessToken("");
    setCurrentUserId(null);
    setConversations([]);
    setUsers([]);
    setConversationId(null);
    setSelectedChatUser(null);
    setShowNewChat(false);
    setUsername("");
    setPassword("");
    setAudioUrl("");
    setSecureAudioUrl("");
    setMessages([]);
    setChatInput("");
    setReplyingTo(null);
    cancelEdit();
    setDeletingMessageId(null);
    setChatStatus("Disconnected");
    setError("");
    setHistoryError("");
    setPlayerError("");
    setMessage("");
    setUploadedAttachmentId(null);
    setRecording(false);
    setSelectedFile(null);
    setFileUploading(false);
    audioBlobRef.current = null;
  }

  function renderMessageTicks(chatMessage) {
    if (!isOwnMessage(chatMessage)) return null;

    if (chatMessage.is_read) {
      return (
        <span
          className="ms-2 fw-bold"
          style={{ color: "#0d6efd" }}
          title="Read"
          aria-label="Read"
        >
          âœ“âœ“
        </span>
      );
    }

    if (chatMessage.is_delivered) {
      return (
        <span
          className="ms-2 fw-bold text-muted"
          title="Delivered"
          aria-label="Delivered"
        >
          âœ“âœ“
        </span>
      );
    }

    return (
      <span
        className="ms-2 text-muted"
        title="Sent"
        aria-label="Sent"
      >
        âœ“
      </span>
    );
  }
  
  return (
    <div className={accessToken ? "wa-app" : "container py-4"}>
      <div className="card shadow-sm mx-auto" style={{ maxWidth: "850px" }}>
        <div className="card-body p-4">
          <h3 className="mb-4 text-center">Real-Time Chat System</h3>

          {!accessToken ? (
            showRegister ? (
              <Register
                onRegister={register}
                loading={loading}
                onShowLogin={() => {
                  setShowRegister(false);
                  setError("");
                  setMessage("");
                }}
              />
            ) : (
              <Login
                username={username}
                setUsername={setUsername}
                password={password}
                setPassword={setPassword}
                onLogin={login}
                loading={loading}
                onShowRegister={() => {
                  setShowRegister(true);
                  setError("");
                  setMessage("");
                }}
              />
            )
          ) : (
            <>
                          {showNewChat ? (
                <div className="p-3">
                  <button
                    className="btn btn-outline-secondary mb-3"
                    onClick={() => setShowNewChat(false)}
                  >
                    ← Back
                  </button>

                  <h4>New Chat</h4>

                  {users.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      className="list-group-item list-group-item-action d-flex justify-content-between align-items-center w-100"
                      onClick={() => startPrivateChat(user)}
                      disabled={conversationLoading}
                    >
                      <span>{user.username}</span>
                      <span className="text-success">
                        {user.is_online ? "Online" : "Offline"}
                      </span>
                    </button>
                  ))}
                </div>
              ) : !conversationId ? (
                <ChatList
                  conversations={conversations}
                  users={users}
                  currentUserId={currentUserId}
                  loading={conversationLoading}
                  onOpenChat={openConversation}
                  onNewChat={() => setShowNewChat(true)}
                  onLogout={logout}
                />
              ) : (
              <div className="ref-dashboard">
                <aside className="ref-left-sidebar">
                  <div className="ref-brand">Connectly</div>
              <div className="alert alert-success d-flex justify-content-between align-items-center flex-wrap gap-3">
                <span>
                  Logged in as <strong>{username}</strong>
                </span>

                <div className="d-flex align-items-center gap-3">
                  <Notification
                    accessToken={accessToken}
                    apiBase={API_BASE}
                  />

                  <button
                    className="btn btn-sm btn-outline-danger"
                    onClick={logout}
                  >
                    Logout
                  </button>
                </div>
              </div>

                </aside>

                <section className="ref-presence-panel">
                  <div className="ref-panel-heading">Online People</div>
              <Presence
                accessToken={accessToken}
                apiBase={API_BASE}
              />

                </section>

                <main className="ref-chat-panel">

              <div className="mb-3">
                <small>
                  WebSocket status:{" "}
                  <strong
                    className={
                      chatStatus === "Connected"
                        ? "text-success"
                        : "text-danger"
                    }
                  >
                    {chatStatus}
                  </strong>
                </small>
              </div>

                <div className="card mb-4">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <strong>
                    <button type="button" className="border-0 bg-transparent me-2" onClick={() => setConversationId(null)}>←</button>
                    {selectedChatUser?.username || "Chat"}
                  </strong>

                  <button
                    className="btn btn-sm btn-primary"
                    onClick={fetchMessages}
                    disabled={historyLoading}
                  >
                    {historyLoading ? "Loading..." : "Refresh"}
                  </button>
                </div>
                <div className="card-body">
                  {historyError && (
                    <div className="alert alert-danger">
                      {historyError}
                    </div>
                  )}

                  {historyLoading && <p>Loading messages...</p>}

                  {!historyLoading && messages.length === 0 && (
                    <p className="text-muted">No messages found.</p>
                  )}

                  {messages.map((chatMessage) => {
                    const reactions = Array.isArray(chatMessage.reactions)
                      ? chatMessage.reactions
                      : [];

                    return (
                      <div
                        key={chatMessage.id}
                        id={`message-${chatMessage.id}`}
                        className={`border rounded p-3 mb-3 ${isOwnMessage(chatMessage) ? "me" : ""}`}
                      >
                        <div className="fw-semibold">
                          {getMessageSenderName(chatMessage)}
                        </div>

                        {chatMessage.reply_message && (
                          <div
                            className="border-start border-3 border-primary bg-light rounded p-2 my-2"
                            role="button"
                            onClick={() =>
                              scrollToOriginalMessage(
                                chatMessage.reply_message.id
                              )
                            }
                            title="Click to find original message"
                          >
                            <small className="fw-semibold text-primary d-block">
                              Replying to{" "}
                              {chatMessage.reply_message.sender_username ||
                                "User"}
                            </small>

                            <small
                              className={
                                chatMessage.reply_message.is_deleted
                                  ? "text-muted fst-italic"
                                  : "text-muted"
                              }
                            >
                              {chatMessage.reply_message.is_deleted
                                ? "This message was deleted"
                                : chatMessage.reply_message.content ||
                                  "Original message"}
                            </small>
                          </div>
                        )}

                        {chatMessage.is_deleted ? (
                          <div className="my-3 text-muted fst-italic">
                            <span className="me-2">ðŸš«</span>
                            This message was deleted
                          </div>
                        ) : editingMessageId === chatMessage.id ? (
                          <form
                            onSubmit={saveEditedMessage}
                            className="my-3"
                          >
                            <textarea
                              className="form-control mb-2"
                              rows="3"
                              value={editInput}
                              onChange={(event) =>
                                setEditInput(event.target.value)
                              }
                              autoFocus
                              disabled={editSaving}
                            />

                            <div className="d-flex gap-2">
                              <button
                                type="submit"
                                className="btn btn-sm btn-primary"
                                disabled={
                                  !editInput.trim() || editSaving
                                }
                              >
                                {editSaving ? "Saving..." : "Save"}
                              </button>

                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={cancelEdit}
                                disabled={editSaving}
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="my-2 text-break">
                            {chatMessage.content || chatMessage.text}

                            {chatMessage.is_edited && (
                              <small className="text-muted ms-2">
                                (Edited)
                              </small>
                            )}
                          </div>
                        )}

                        {!chatMessage.is_deleted &&
                          chatMessage.attachments?.map((attachment) => (
                            <AttachmentItem
                              key={attachment.id}
                              attachment={attachment}
                              accessToken={accessToken}
                              onAudioPlay={handleAudioPlay}
                            />
                          ))}

                        {/* Emoji reaction buttons */}
                        {!chatMessage.is_deleted && (
                          <div className="mt-3">
                            <div className="d-flex flex-wrap gap-2 align-items-center">
                              {REACTION_EMOJIS.map((emoji) => {
                                const count = getReactionCount(
                                  reactions,
                                  emoji
                                );

                                const selected = reactions.some(
                                  (reaction) =>
                                    reaction.emoji === emoji &&
                                    isMyReaction(reaction)
                                );

                                return (
                                  <button
                                    key={emoji}
                                    type="button"
                                    className={`btn btn-sm ${
                                      selected
                                        ? "btn-primary"
                                        : "btn-outline-secondary"
                                    }`}
                                    onClick={() =>
                                      handleReaction(chatMessage, emoji)
                                    }
                                    disabled={chatStatus !== "Connected"}
                                    title={`React with ${emoji}`}
                                  >
                                    <span>{emoji}</span>
                                    {count > 0 && (
                                      <span className="ms-1">
                                        {count}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="d-flex justify-content-between align-items-center mt-3 flex-wrap gap-2">
                          <div className="d-flex gap-2 flex-wrap">
                            {!chatMessage.is_deleted && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => handleReply(chatMessage)}
                              >
                                <span className="me-1">â†©</span>
                                Reply
                              </button>
                            )}

                            {isOwnMessage(chatMessage) &&
                              !chatMessage.is_deleted &&
                              !chatMessage.attachments?.length &&
                              chatMessage.content?.trim() &&
                              editingMessageId !== chatMessage.id && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => handleEdit(chatMessage)}
                                >
                                  Edit
                                </button>
                              )}

                            {isOwnMessage(chatMessage) &&
                              !chatMessage.is_deleted && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => deleteMessage(chatMessage)}
                                  disabled={
                                    deletingMessageId === chatMessage.id
                                  }
                                >
                                  {deletingMessageId === chatMessage.id
                                    ? "Deleting..."
                                    : "Delete"}
                                </button>
                              )}
                          </div>

                          <div className="d-flex align-items-center">
                            <small className="text-muted">
                              {formatDate(chatMessage.created_at)}
                            </small>

                            {!chatMessage.is_deleted &&
                              renderMessageTicks(chatMessage)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="card-footer">
                  {replyingTo && (
                    <div className="border-start border-4 border-primary bg-light rounded p-2 mb-3">
                      <div className="d-flex justify-content-between align-items-start">
                        <div className="overflow-hidden">
                          <small className="fw-semibold text-primary d-block">
                            Replying to {getMessageSenderName(replyingTo)}
                          </small>

                          <small className="text-muted text-break">
                            {getMessagePreview(replyingTo)}
                          </small>
                        </div>

                        <button
                          type="button"
                          className="btn-close ms-2"
                          aria-label="Cancel reply"
                          onClick={cancelReply}
                        />
                      </div>
                    </div>
                  )}

                  <form
                    onSubmit={sendChatMessage}
                    className="d-flex gap-2"
                  >
                    <input
                      id="chat-message-input"
                      type="text"
                      className="form-control"
                      placeholder={
                        replyingTo
                          ? "Type your reply..."
                          : "Type your message..."
                      }
                      value={chatInput}
                      onChange={handleChatInputChange}
                      onBlur={stopTyping}
                      disabled={chatStatus !== "Connected"}
                    />

                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={
                        !chatInput.trim() ||
                        chatStatus !== "Connected" ||
                        chatSending
                      }
                    >
                      {chatSending ? "Sending..." : "Send"}
                    </button>
                  </form>

                  {typingUser && (
                    <div
                      className="text-primary small mt-2"
                      aria-live="polite"
                    >
                      <span className="spinner-grow spinner-grow-sm me-2" />
                      {typingUser} is typing...
                    </div>
                  )}

                  <div className="border rounded p-3 mt-3">
                    <h6 className="mb-3">
                      Share Image, Video or PDF
                    </h6>

                    <input
                      ref={fileInputRef}
                      type="file"
                      className="form-control mb-2"
                      accept="image/jpeg,image/png,image/webp,application/pdf,video/mp4,video/webm,video/quicktime,.jpg,.jpeg,.png,.webp,.pdf,.mp4,.webm,.mov"
                      onChange={handleFileSelection}
                      disabled={fileUploading}
                    />

                    {selectedFile && (
                      <div className="alert alert-info py-2 mt-2">
                        <div className="fw-semibold">
                          Selected: {selectedFile.name}
                        </div>

                        <small>
                          {formatFileSize(selectedFile.size)}
                        </small>
                      </div>
                    )}

                    <button
                      type="button"
                      className="btn btn-success w-100 mt-2"
                      onClick={uploadChatFile}
                      disabled={!selectedFile || fileUploading}
                    >
                      {fileUploading
                        ? "Uploading file..."
                        : "Send File"}
                    </button>

                    <small className="text-muted d-block mt-2">
                      Supported: JPG, PNG, WebP, PDF, MP4, WebM and MOV.
                      Maximum size: 10 MB.
                    </small>
                  </div>

                  {chatStatus !== "Connected" && (
                    <small className="text-danger d-block mt-2">
                      Waiting for chat connection...
                    </small>
                  )}
                </div>
              </div>

                </main>

                <aside className="ref-tools-panel">
                  <div className="ref-panel-heading">Audio Tools</div>

              <div className="card mb-4">
                <div className="card-header">
                  <strong>Voice Recorder</strong>
                </div>

                <div className="card-body">
                  <h4 className="text-center mb-3">
                    {formatTime(duration)}
                  </h4>

                  {!recording ? (
                    <button
                      className="btn btn-primary w-100"
                      onClick={startRecording}
                    >
                      Start Recording
                    </button>
                  ) : (
                    <div className="d-flex gap-2">
                      <button
                        className="btn btn-danger flex-fill"
                        onClick={stopRecording}
                      >
                        Stop Recording
                      </button>

                      <button
                        className="btn btn-outline-secondary flex-fill"
                        onClick={cancelRecording}
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  {audioUrl && (
                    <div className="mt-3">
                      <h6>Recorded Audio Preview</h6>

                      <audio
                        controls
                        src={audioUrl}
                        className="w-100"
                        onPlay={handleAudioPlay}
                      />

                      <button
                        type="button"
                        className="btn btn-success w-100 mt-3"
                        onClick={uploadVoiceMessage}
                        disabled={voiceUploading}
                      >
                        {voiceUploading
                          ? "Uploading voice..."
                          : "Send Voice Message"}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <strong>Secure Audio Player</strong>
                </div>

                <div className="card-body">
                  <button
                    className="btn btn-outline-primary w-100 mb-3"
                    onClick={loadSecureAudio}
                    disabled={playerLoading}
                  >
                    {playerLoading
                      ? "Loading..."
                      : "Load Secure Audio (Attachment 6)"}
                  </button>

                  {playerError && (
                    <div className="alert alert-danger">
                      {playerError}
                    </div>
                  )}

                  {secureAudioUrl && (
                    <>
                      <audio
                        controls
                        src={secureAudioUrl}
                        className="w-100"
                        onPlay={handleAudioPlay}
                        onTimeUpdate={(event) =>
                          setPlayerCurrentTime(
                            event.currentTarget.currentTime
                          )
                        }
                        onLoadedMetadata={(event) =>
                          setPlayerDuration(
                            event.currentTarget.duration
                          )
                        }
                      />

                      <small className="text-muted">
                        {formatTime(playerCurrentTime)} /{" "}
                        {formatTime(playerDuration)}
                      </small>
                    </>
                  )}

                  {uploadedAttachmentId && (
                    <p className="small text-success mt-2">
                      Uploaded attachment ID: {uploadedAttachmentId}
                    </p>
                  )}
                </div>
              </div>
                </aside>
              </div>
              )}
            </>
          )}

          {error && (
            <div className="alert alert-danger mt-3">
              {error}
            </div>
          )}

          {message && (
            <div className="alert alert-success mt-3">
              {message}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


