import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#141414] text-white flex items-center justify-center p-6">
          <div className="max-w-lg rounded-2xl bg-[#1F1F24] border border-white/15 p-6">
            <h2 className="text-lg font-bold text-[#E5A035] mb-2">gamereco encountered an error</h2>
            <pre className="text-xs text-white/80 whitespace-pre-wrap break-words">
              {String(this.state.error?.stack || this.state.error)}
            </pre>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
