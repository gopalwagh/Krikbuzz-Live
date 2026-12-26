import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { MessageCircle, Send } from 'lucide-react';
import {
  fetchChatHistory,
  postChatMessage,
  clearChatSendError,
} from '../../features/chat/chatSlice';
import Loader from '../common/Loader';
import ErrorMessage from '../common/ErrorMessage';
import EmptyState from '../common/EmptyState';
import { formatTime } from '../../utils/cricket.utils';
import './FanChat.css';

export default function FanChat({ match, isVisible = true }) {
  const [text, setText] = useState('');
  const bottomRef = useRef(null);
  const dispatch = useDispatch();

  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const {
    loadedMatchId,
    messages,
    loading,
    sending,
    loadError,
    sendError,
    sendErrorStatus,
  } = useSelector((state) => state.chat);

  useEffect(() => {
    if (isVisible && match.id && loadedMatchId !== match.id) {
      dispatch(fetchChatHistory({ matchId: match.id }));
    }
  }, [dispatch, match.id, isVisible, loadedMatchId]);

  useEffect(() => {
    if (isVisible) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isVisible]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const res = await dispatch(postChatMessage({ matchId: match.id, text: trimmed }));
    if (postChatMessage.fulfilled.match(res)) {
      setText('');
    }
  };

  const getFriendlyError = () => {
    if (sendErrorStatus === 429) {
      return 'Slow down! You can send up to 5 messages every 10 seconds.';
    }
    if (sendErrorStatus === 422) {
      return 'Message blocked by moderation. Please keep chat respectful.';
    }
    return sendError;
  };

  const isLive = match.status === 'LIVE';

  return (
    <section className="chat-panel">
      <div className="chat-header">
        <h3 className="chat-title">
          <MessageCircle size={16} color="var(--accent-live)" />
          Fan Chat
        </h3>
        <span className="chat-count mono">{messages.length} msgs</span>
      </div>

      <div className="chat-messages">
        {loading ? (
          <Loader size="sm" label="Loading chat..." />
        ) : loadError ? (
          <ErrorMessage
            message={loadError}
            onRetry={() =>
              dispatch(fetchChatHistory({ matchId: match.id, force: true }))
            }
          />
        ) : messages.length === 0 ? (
          <EmptyState
            icon={MessageCircle}
            title="No messages yet"
            description={
              isLive
                ? 'Start the conversation with fellow fans.'
                : 'Chat is active during live matches.'
            }
          />
        ) : (
          messages.map((msg) => {
            const isMine = user?.id && msg.userId === user.id;
            return (
              <div
                key={msg.id}
                className={`chat-bubble ${isMine ? 'mine' : ''}`}
              >
                <div className="chat-bubble-meta">
                  <span className="chat-author">
                    {isMine ? 'You' : msg.user?.name || 'Fan'}
                  </span>
                  <span className="chat-time mono">
                    {formatTime(msg.createdAt)}
                  </span>
                </div>
                <p className="chat-text">{msg.text}</p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {sendError && (
        <div className="chat-error-wrap">
          <ErrorMessage compact message={getFriendlyError()} />
        </div>
      )}

      {!isAuthenticated ? (
        <div className="chat-footer-note">
          <Link to="/login">Sign in</Link> to join the live fan chat.
        </div>
      ) : !isLive ? (
        <div className="chat-footer-note">
          Chat is available only while the match is live.
        </div>
      ) : (
        <form className="chat-form" onSubmit={handleSubmit}>
          <input
            type="text"
            className="chat-input"
            placeholder="Say something (max 300 chars)..."
            maxLength={300}
            value={text}
            onChange={(e) => {
              if (sendError) dispatch(clearChatSendError());
              setText(e.target.value);
            }}
            disabled={sending}
          />
          <button
            type="submit"
            className="chat-send-btn"
            aria-label="Send message"
            disabled={sending || !text.trim()}
          >
            <Send size={16} />
          </button>
        </form>
      )}
    </section>
  );
}
