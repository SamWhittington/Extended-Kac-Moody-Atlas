import { Component, type ReactNode } from 'react';
import { Notice } from './Chrome';

/** Keeps a failing view from taking the application down; resets when `resetKey` changes. */
export class ErrorBoundary extends Component<
  { resetKey: string; children: ReactNode },
  { error: Error | null }
> {
  override state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <Notice tone="error">
        This view could not be drawn: {this.state.error.message}
        <br />
        Load the page again, or try another algebra or view.
      </Notice>
    );
  }
}
