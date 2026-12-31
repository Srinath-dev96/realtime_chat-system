import { useMemo, useState } from "react";

const styles = `
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap');
.cl { width: 100%; max-width: 480px; height: 100dvh; min-height: 500px; margin: 0 auto; display: flex; flex-direction: column; position: relative; overflow: hidden; background: #fff; color: #17233f; font-family: 'Poppins', 'Segoe UI', sans-serif; text-align: left; }
.cl * { box-sizing: border-box; }
.cl button, .cl input { font-family: inherit; }
.cl button { border: 0; cursor: pointer; }
.cl-header { padding: 22px 18px 14px; }
.cl-brand { font-size: 32px; font-weight: 700; color: #0878f9; margin-bottom: 18px; }
.cl-search { width: 100%; padding: 14px 18px; border: 0; outline: none; border-radius: 25px; background: #f0f3f9; font-size: 17px; }
.cl-heading { padding: 14px 18px 8px; font-size: 21px; font-weight: 600; }
.cl-list { flex: 1; overflow-y: auto; padding-bottom: 85px; }
.cl .cl-chat { display: flex; align-items: center; gap: 14px; width: 100%; padding: 14px 18px; text-align: left; background: white; }
.cl .cl-chat:hover { background: #f7f9fd; }
.cl-avatar { width: 56px; height: 56px; flex-shrink: 0; display: grid; place-items: center; border-radius: 50%; background: #dceaff; color: #0869df; font-size: 23px; font-weight: 700; }
.cl-details { flex: 1; min-width: 0; }
.cl-details strong { display: block; font-size: 19px; font-weight: 600; }
.cl-details p { margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: #69748c; font-size: 15px; }
.cl-meta { flex-shrink: 0; color: #69748c; font-size: 13px; }
.cl-status { display: inline-block; width: 8px; height: 8px; margin-right: 5px; border-radius: 50%; background: #22b573; }
.cl-empty { padding: 35px 15px; color: #69748c; font-size: 16px; text-align: center; }
.cl .cl-fab { position: absolute; right: 22px; bottom: 100px; width: 58px; height: 58px; border-radius: 50%; background: #0878f9; color: white; font-size: 32px; box-shadow: 0 5px 18px #0878f955; }
.cl .cl-logout { display: grid; place-items: center; margin: 12px 18px 18px; padding: 16px 24px; border-radius: 14px; background: #d93030; color: white; font-size: 18px; font-weight: 600; }
.cl .cl-logout:hover { background: #b82424; }
#root:has(.cl) { width: 100%; max-width: none; border: 0; }
.wa-app:has(.cl), .wa-app:has(.cl) > .card { background: #0d1736 !important; max-width: none !important; }
.cl { max-width: none; height: 100dvh; min-height: 600px; align-items: center; padding: 24px 16px; background: #0d1736; }
.cl-header { padding: 0 0 20px; text-align: center; flex-shrink: 0; }
.cl-logo { width: 80px; height: 80px; margin: 0 auto 10px; border-radius: 22px; background: #0b66ff; display: grid; place-items: center; font-size: 40px; }
.cl-brand { color: white; font-size: 42px; margin: 0; }
.cl-tag { color: #c9d6ff; font-size: 18px; margin: 0; }
.cl-card { position: relative; width: 100%; max-width: 460px; flex: 1; min-height: 0; display: flex; flex-direction: column; background: white; border-radius: 18px; padding: 16px; }
.cl-search { border: 1.5px solid #d5ddef; border-radius: 12px; background: white; }
.cl-heading { padding: 14px 4px 6px; }
.cl .cl-chat { padding: 12px 4px; }
.cl .cl-fab { right: 16px; bottom: 90px; }
.cl .cl-logout { margin: 10px 0 0; background: #0b66ff; border-radius: 12px; flex-shrink: 0; }
.cl .cl-logout:hover { background: #0952cc; }
`;

export default function ChatList({
  conversations = [],
  users = [],
  currentUserId,
  loading = false,
  onOpenChat,
  onNewChat,
  onLogout,
}) {
  const [query, setQuery] = useState("");

  const shownChats = useMemo(() => {
    return conversations
      .map((conversation) => {
        const participantIds = Array.isArray(conversation.participants)
          ? conversation.participants.map((participant) =>
              typeof participant === "object"
                ? participant.id ?? participant.pk
                : participant
            )
          : [];

        const otherUserId = participantIds.find(
          (id) => String(id) !== String(currentUserId)
        );

        const otherUser = users.find(
          (user) => String(user.id) === String(otherUserId)
        );

        const name =
          otherUser?.username || conversation.name || "Private conversation";

        const lastMessage =
          conversation.latest_message || conversation.last_message || null;

        const preview = lastMessage
          ? lastMessage.is_deleted
            ? "This message was deleted"
            : lastMessage.content || lastMessage.message || "Attachment"
          : "Start a conversation";

        return {
          ...conversation,
          otherUserId,
          name,
          preview,
          isOnline: Boolean(otherUser?.is_online),
        };
      })
      .filter((conversation) =>
        conversation.name.toLowerCase().includes(query.toLowerCase())
      );
  }, [conversations, users, currentUserId, query]);

  return (
    <div className="cl">
      <style>{styles}</style>

      <header className="cl-header">
        <div className="cl-logo">💬</div>
        <div className="cl-brand">Connectly</div>
        <p className="cl-tag">Stay connected. Chat in real time.</p>
      </header>

      <section className="cl-card">
        <input
          className="cl-search"
          type="text"
          placeholder="🔍 Search conversations"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />

      <div className="cl-heading">Messages</div>

      <main className="cl-list">
        {loading ? (
          <div className="cl-empty">Loading conversations...</div>
        ) : shownChats.length > 0 ? (
          shownChats.map((chat) => (
            <button
              key={chat.id}
              type="button"
              className="cl-chat"
              onClick={() => onOpenChat?.(chat)}
            >
              <span className="cl-avatar">
                {chat.name.charAt(0).toUpperCase()}
              </span>

              <div className="cl-details">
                <strong>{chat.name}</strong>
                <p>{chat.preview}</p>
              </div>

              {chat.isOnline && (
                <div className="cl-meta">
                  <span className="cl-status" />
                  Online
                </div>
              )}
            </button>
          ))
        ) : (
          <div className="cl-empty">
            {query
              ? "No conversations found"
              : "No conversations yet. Tap + to start a chat."}
          </div>
        )}
      </main>

      <button
        className="cl-fab"
        type="button"
        title="New Chat"
        aria-label="New Chat"
        onClick={onNewChat}
      >
        +
      </button>

      <button className="cl-logout" type="button" onClick={onLogout}>
        Logout
      </button>
      </section>
    </div>
  );
}