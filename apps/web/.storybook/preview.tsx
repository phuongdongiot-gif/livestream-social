import type { Preview } from '@storybook/react';
import '../src/app/globals.css';

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: {
      default: 'Mist Telemetry',
      values: [
        { name: 'Mist Telemetry', value: '#DCE2DD' },
        { name: 'Pure White', value: '#FFFFFF' },
        { name: 'Dark Sage', value: '#6F7A67' },
      ],
    },
    nextjs: {
      appDirectory: true,
    },
  },
};

export default preview;
