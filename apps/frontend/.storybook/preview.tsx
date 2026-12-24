import '../src/app/globals.css';

import type { Preview } from '@storybook/react-vite';

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Design system color theme',
      toolbar: {
        icon: 'circlehollow',
        items: ['light', 'dark'],
      },
    },
  },
  initialGlobals: {
    theme: 'light',
  },
  decorators: [
    (Story, context) => (
      <div
        className={`${context.parameters.themeMatrix !== true && context.globals.theme === 'dark' ? 'dark ' : ''}min-h-screen bg-background font-sans text-foreground`}
        dir="rtl"
        lang="fa"
      >
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: 'fullscreen',
    controls: {
      expanded: true,
    },
  },
};

export default preview;
