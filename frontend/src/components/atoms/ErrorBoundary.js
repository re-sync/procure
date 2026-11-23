import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Uncaught UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return React.createElement(
        'div',
        {
          className:
            'min-h-screen flex items-center justify-center bg-stone-50 px-4 text-center',
          role: 'alert',
        },
        React.createElement(
          'div',
          {
            className:
              'max-w-md w-full bg-white border border-stone-200 rounded-lg p-6 shadow-sm space-y-3',
          },
          React.createElement(
            'h1',
            { className: 'text-lg font-bold text-stone-900' },
            'Terjadi Kesalahan Tampilan'
          ),
          React.createElement(
            'p',
            { className: 'text-sm text-stone-600' },
            'Maaf, halaman mengalami gangguan tak terduga. Silakan muat ulang halaman.'
          ),
          React.createElement(
            'button',
            {
              type: 'button',
              onClick: () => window.location.reload(),
              className:
                'inline-flex items-center justify-center px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded transition cursor-pointer',
            },
            'Muat Ulang Halaman'
          )
        )
      );
    }

    return this.props.children;
  }
}
