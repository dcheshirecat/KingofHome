import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useUI } from '../store/ui';

/** Instead of a frozen white screen, show what broke and a way back. Your data is not touched. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('King of Home crashed', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div style={{ padding: 'calc(env(safe-area-inset-top) + 28px) 22px 28px', textAlign: 'center', fontFamily: 'var(--font)', color: 'var(--tx)', background: 'var(--bg)', minHeight: '100%' }}>
        <div style={{ fontSize: 48 }}>🙈</div>
        <div style={{ fontWeight: 900, fontSize: 18, margin: '8px 0' }}>Something went wrong on this screen</div>
        <div style={{ fontSize: 13, opacity: 0.75, marginBottom: 16 }}>Your data is safe. Please send this message to get it fixed:</div>
        <pre style={{ textAlign: 'left', whiteSpace: 'pre-wrap', fontSize: 11, background: 'var(--card)', border: '2px solid var(--bdr)', borderRadius: 12, padding: 12, marginBottom: 16, userSelect: 'text' }}>
          {String(error.message || error)}
          {'\n'}
          {(error.stack ?? '').split('\n').slice(0, 4).join('\n')}
        </pre>
        <button
          className="btn block"
          onClick={() => {
            useUI.getState().setTab('today');
            this.setState({ error: null });
          }}
        >
          Back to Today
        </button>
        <button className="btn ghost block" style={{ marginTop: 8 }} onClick={() => location.reload()}>
          Restart app
        </button>
      </div>
    );
  }
}
