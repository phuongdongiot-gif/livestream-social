import type { StorybookConfig } from '@storybook/react-vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  addons: [
    '@storybook/addon-essentials',
    '@storybook/addon-interactions',
    '@storybook/addon-a11y',
  ],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  staticDirs: ['../public'],
  viteFinal: async (viteConfig) => {
    viteConfig.plugins = viteConfig.plugins || [];
    viteConfig.plugins.push(react());
    viteConfig.resolve = viteConfig.resolve || {};
    viteConfig.resolve.alias = {
      ...(viteConfig.resolve.alias || {}),
      '@': path.resolve(__dirname, '../src'),
      shared: path.resolve(__dirname, '../../../packages/shared/src/index.ts'),
      'next/link': path.resolve(__dirname, './next-link-mock.tsx'),
    };
    return viteConfig;
  },
};

export default config;
