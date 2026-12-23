import { useEffect, useState } from "react";
import { CONVERSATION_ID } from "../config/constants";

export default function Presence({ accessToken, apiBase }) {
  const [users, setUsers] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("Connecting");

  useEffect(() => {
    if (!accessToken) {
      return undefined;
    }

    let socket;
    let heartbeat;
    let reconnectTimer;
    let active = true;

    function connect() {
      if (!active) return;

      const socketUrl =
        `${apiBase.replace(/^http/, "ws")}/ws/presence/` +
        `?conversation_id=${CONVERSATION_ID}` +
        `&token=${encodeURIComponent(accessToken)}`;

      socket = new WebSocket(socketUrl);

      socket.onopen = () => {
        if (!active) return;

        setUsers([]);
        setConnectionStatus("Connected");

        heartbeat = setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({
              type: "heartbeat",
            }));
          }
        }, 20000);
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === "presence_init") {
            setUsers(data.users || []);
          }

          if (data.type === "presence_update") {
            setUsers((previous) => {
              const existing = previous.some(
                (user) => user.id === data.user_id
              );

              if (existing) {
                return previous.map((user) =>
                  user.id === data.user_id
                    ? {
                        ...user,
                        username: data.username,
                        is_online: data.is_online,
                        last_seen: data.last_seen,
                      }
                    : user
                );
              }

              return [
                ...previous,
                {
                  id: data.user_id,
                  username: data.username,
                  is_online: data.is_online,
                  last_seen: data.last_seen,
                },
              ];
            });
          }
        } catch (error) {
          console.error("Unable to process presence update:", error);
        }
      };

      socket.onerror = () => {
        if (active) {
          setConnectionStatus("Connection error");
        }
      };

      socket.onclose = () => {
        if (!active) return;

        clearInterval(heartbeat);
        setConnectionStatus("Disconnected");

        reconnectTimer = setTimeout(connect, 3000);
      };
    }

    connect();

    return () => {
      active = false;

      clearInterval(heartbeat);
      clearTimeout(reconnectTimer);

      if (socket) {
        socket.close();
      }
    };
  }, [accessToken, apiBase]);

  function formatLastSeen(value) {
    if (!value) return "Last seen unavailable";

    return `Last seen ${new Date(value).toLocaleString()}`;
  }

  if (!accessToken) return null;

  return (
    <div className="card p-3 mb-3">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <strong>User Presence</strong>

        <small
          className={
            connectionStatus === "Connected"
              ? "text-success"
              : "text-danger"
          }
        >
          {connectionStatus}
        </small>
      </div>

      {users.length === 0 ? (
        <p className="text-muted mb-0">
          Waiting for user status...
        </p>
      ) : (
        users.map((user) => (
          <div
            key={user.id}
            className="d-flex align-items-center gap-2 py-2"
          >
            <span
              className={`rounded-circle ${
                user.is_online ? "bg-success" : "bg-secondary"
              }`}
              style={{
                width: "10px",
                height: "10px",
                display: "inline-block",
              }}
            />

            <div>
              <div className="fw-semibold">
                {user.username}

                {user.is_online && (
                  <small className="text-success ms-2">
                    Online
                  </small>
                )}
              </div>

              {!user.is_online && (
                <small className="text-muted">
                  {formatLastSeen(user.last_seen)}
                </small>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
