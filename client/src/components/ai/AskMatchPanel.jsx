import { useState } from 'react';
import { Sparkles, Send } from 'lucide-react';
import { askMatch } from '../../api/ai.api';
import ErrorMessage from '../common/ErrorMessage';
import Loader from '../common/Loader';
import './AskMatchPanel.css';

const SUGGESTED_QUESTIONS = [
  'What is the current score?',
  'Who is the top scorer?',
  'Who is the top bowler?',
  'What is the run rate?',
  'Who is batting right now?',
  'How was the last over?',
];

export default function AskMatchPanel({ matchId }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [entries, setEntries] = useState([]);

  const submitQuestion = async (rawText) => {
    const q = rawText.trim();
    if (q.length < 3) {
      setError('Please enter at least 3 characters.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const result = await askMatch(matchId, q);
      setEntries((prev) => [
        { id: Date.now(), question: q, answer: result.answer },
        ...prev,
      ]);
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Unable to get an answer right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitQuestion(question);
  };

  return (
    <section className="ai-panel">
      <div className="ai-header">
        <Sparkles size={17} color="var(--accent-purple)" />
        <h3 className="ai-title">Ask the Match</h3>
        <span className="ai-tag">AI Stats</span>
      </div>

      <div className="ai-suggestions">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            className="ai-chip"
            disabled={loading}
            onClick={() => submitQuestion(q)}
          >
            {q}
          </button>
        ))}
      </div>

      <form className="ai-form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="ai-input"
          placeholder="Ask about score, run rate, top scorer, last over..."
          maxLength={300}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={loading}
        />
        <button
          type="submit"
          className="ai-send-btn"
          disabled={loading || question.trim().length < 3}
          aria-label="Ask question"
        >
          <Send size={15} />
          Ask
        </button>
      </form>

      {error && <ErrorMessage compact message={error} />}
      {loading && <Loader size="sm" label="Checking match data..." />}

      {entries.length > 0 && (
        <div className="ai-history">
          {entries.map((entry) => (
            <div key={entry.id} className="ai-qa">
              <p className="ai-q">Q: {entry.question}</p>
              <p className="ai-a">{entry.answer}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
