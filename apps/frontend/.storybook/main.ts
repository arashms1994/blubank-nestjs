import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { StorybookConfig } from '@storybook/react-vite';
import tailwindcss from '@tailwindcss/postcss';
import react from '@vitejs/plugin-react';
import { mergeConfig } from 'vite';

const storybookDirectory = dirname(fileURLToPath(import.meta.url));
const sourceDirectory = resolve(storybookDirectory, '../src');

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx|mdx)'],
  addons: ['@storybook/addon-docs'],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  staticDirs: ['../public'],
  viteFinal: (config) =>
    mergeConfig(config, {
      plugins: [react()],
      resolve: {
        alias: {
          '@': sourceDirectory,
        },
      },
      css: {
        postcss: {
          plugins: [tailwindcss()],
        },
      },
      build: {
        chunkSizeWarningLimit: 1200,
      },
    }),
};

export default config;
