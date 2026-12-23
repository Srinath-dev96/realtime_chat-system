
import { useEffect, useRef, useState } from "react";

export default function Notification({ accessToken, apiBase }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [popup, setPopup] = useState(null);

  const receivedIdsRef = useRef(new Set());
  const popupTimeoutRef = useRef(null);
  const audioContextRef = useRef(null);

  // Initialize audio after the user interacts with the page.
  function enableNotificationSound() {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContextClass();
    }

    if (audioContextRef.current.state === "suspended") {
      audioContextRef.current.resume();
    }
  }

  // Play a short notification beep.
  function playNotificationSound() {
    const audioContext = audioContextRef.current;

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(
      880,
      audioContext.currentTime
    );

    gain.gain.setValueAtTime(0.2, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + 0.4
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.4);
  }

  useEffect(() => {
    if (!accessToken) return;

    let active = true;

    async function loadInitialData() {
      try {
        const [notificationResponse, countResponse] =
          await Promise.all([
            fetch(`${apiBase}/api/notifications/`, {
              headers: {
                Authorization: `Bearer ${accessToken}`,
              },
            }),
            fetch(`${apiBase}/api/notifications/unread-count/`, {
              headers: {
                Authorization: `Bearer ${accessToken}`,
              },
            }),
          ]);

        if (!notificationResponse.ok || !countResponse.ok) {
          throw new Error("Unable to load notification data.");
        }

        const notificationData = await notificationResponse.json();
        const countData = await countResponse.json();

        if (!active) return;

        const list = Array.isArray(notificationData)
          ? notificationData
          : notificationData.results || [];

        setNotifications((previous) => {
          const combined = [...previous];

          list.forEach((item) => {
            if (!combined.some((existing) => existing.id === item.id)) {
              combined.push(item);
            }
          });

          return combined.sort(
            (a, b) =>
              new Date(b.created_at) - new Date(a.created_at)
          );
        });

        setUnreadCount(countData.unread_count);
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    loadInitialData();

    const socketUrl = `${apiBase.replace(
      /^http/,
      "ws"
    )}/ws/notifications/?token=${encodeURIComponent(accessToken)}`;

    const socket = new WebSocket(socketUrl);

    socket.onmessage = (event) => {
      try {
        const notification = JSON.parse(event.data);

        if (notification.type !== "notification") return;

        const id = notification.notification_id;

        if (receivedIdsRef.current.has(id)) return;

        receivedIdsRef.current.add(id);

        const newNotification = {
          id,
          sender: notification.sender,
          sender_username: notification.sender_username,
          message_content: notification.message,
          conversation_id: notification.conversation_id,
          created_at: notification.created_at,
          is_read: false,
        };

        setNotifications((previous) => [
          newNotification,
          ...previous.filter((item) => item.id !== id),
        ]);

        setUnreadCount((count) => count + 1);

        setPopup(newNotification);
        playNotificationSound();

        if (popupTimeoutRef.current) {
          clearTimeout(popupTimeoutRef.current);
        }

        popupTimeoutRef.current = setTimeout(() => {
          setPopup(null);
        }, 4000);
      } catch {
        setError("Unable to process notification.");
      }
    };

    socket.onerror = () => {
      if (active) {
        setError("Notification WebSocket connection error.");
      }
    };

    return () => {
      active = false;
      socket.close();

      if (popupTimeoutRef.current) {
        clearTimeout(popupTimeoutRef.current);
      }
    };
  }, [accessToken, apiBase]);

  async function fetchNotifications() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${apiBase}/api/notifications/`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to load notifications."
        );
      }

      const list = Array.isArray(data) ? data : data.results || [];

      setNotifications((previous) => {
        const combined = [...previous];

        list.forEach((item) => {
          const index = combined.findIndex(
            (existing) => existing.id === item.id
          );

          if (index === -1) {
            combined.push(item);
          } else {
            combined[index] = item;
          }
        });

        return combined.sort(
          (a, b) =>
            new Date(b.created_at) - new Date(a.created_at)
        );
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function markAsRead(notificationId) {
    try {
      const response = await fetch(
        `${apiBase}/api/notifications/${notificationId}/read/`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to mark notification as read."
        );
      }

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notificationId
            ? { ...item, is_read: true }
            : item
        )
      );

      setUnreadCount((count) => Math.max(0, count - 1));
    } catch (err) {
      setError(err.message);
    }
  }

  async function markAllAsRead() {
    try {
      const response = await fetch(
        `${apiBase}/api/notifications/mark-all-read/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to mark all as read."
        );
      }

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          is_read: true,
        }))
      );

      setUnreadCount(0);
    } catch (err) {
      setError(err.message);
    }
  }

  function formatDate(date) {
    return new Date(date).toLocaleString();
  }

  return (
    <div className="position-relative">
      <button
        className="btn btn-outline-primary position-relative"
        onClick={() => {
          enableNotificationSound();

          const nextOpen = !isOpen;
          setIsOpen(nextOpen);

          if (nextOpen) {
            fetchNotifications();
          }
        }}
      >
        <span role="img" aria-label="Notifications">
          🔔
        </span>{" "}
        Notifications

        {unreadCount > 0 && (
          <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
            {unreadCount}
          </span>
        )}
      </button>

      {popup && (
        <div
          className="alert alert-info shadow position-absolute end-0 mt-2"
          style={{
            width: "320px",
            maxWidth: "85vw",
            zIndex: 1060,
          }}
        >
          <strong>New notification!</strong>
          <div className="mt-1">
            {popup.sender_username}: {popup.message_content}
          </div>
        </div>
      )}

      {isOpen && (
        <div
          className="card shadow position-absolute end-0 mt-2"
          style={{
            width: "350px",
            maxWidth: "90vw",
            zIndex: 1050,
          }}
        >
          <div className="card-header d-flex justify-content-between align-items-center">
            <strong>Notifications</strong>

            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={() => setIsOpen(false)}
            >
              Close
            </button>
          </div>

          <div className="card-body">
            {error && (
              <div className="alert alert-danger">{error}</div>
            )}

            {unreadCount > 0 && (
              <button
                className="btn btn-sm btn-success w-100 mb-3"
                onClick={markAllAsRead}
              >
                Mark All as Read
              </button>
            )}

            {loading ? (
              <p>Loading notifications...</p>
            ) : notifications.length === 0 ? (
              <p className="text-muted">
                No notifications available.
              </p>
            ) : (
              <div style={{ maxHeight: "350px", overflowY: "auto" }}>
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    className={`border rounded p-2 mb-2 ${
                      item.is_read ? "bg-light" : "bg-primary-subtle"
                    }`}
                  >
                    <div className="fw-semibold">
                      {item.sender_username || "User"}
                    </div>

                    <div className="my-2">
                      {item.message_content}
                    </div>

                    <small className="text-muted">
                      {formatDate(item.created_at)}
                    </small>

                    {!item.is_read && (
                      <button
                        className="btn btn-sm btn-outline-primary d-block mt-2"
                        onClick={() => markAsRead(item.id)}
                      >
                        Mark as Read
                      </button>
                    )}

                    {item.is_read && (
                      <small className="text-success d-block mt-2">
                        Read
                      </small>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
