import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';

import designTokens from '../../../../../design/tokens/tokens.computed.json';

const meta = {
  title: 'Design System/Tokens',
  tags: ['autodocs'],
  parameters: {
    themeMatrix: true,
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;
type TokenValue = { value: string; hex?: string };
const lightTokens = designTokens.light as Record<string, TokenValue>;
const darkTokens = designTokens.dark as Record<string, TokenValue>;
const colorTokens = Object.keys(lightTokens).filter((name) => lightTokens[name]?.hex);

function TokenPanel({
  theme,
  tokens,
}: {
  theme: 'light' | 'dark';
  tokens: Record<string, TokenValue>;
}) {
  return (
    <section
      className={`${theme === 'dark' ? 'dark ' : ''}grid content-start gap-4 rounded-sheet border border-border bg-background p-5 text-foreground`}
      data-theme={theme}
    >
      <div>
        <p className="text-xs text-muted-foreground">Computed design values</p>
        <h2 className="text-xl font-semibold">توکن‌های {theme === 'dark' ? 'تیره' : 'روشن'}</h2>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {colorTokens.map((name) => {
          const token = tokens[name];
          if (!token) {
            return null;
          }
          const style: CSSProperties = { backgroundColor: token.hex ?? token.value };
          return (
            <div key={name} className="flex min-w-0 items-center gap-3 rounded-control border border-border p-2">
              <span className="size-9 shrink-0 rounded-control border border-border" style={style} />
              <span className="grid min-w-0 gap-0.5">
                <span className="truncate text-xs font-medium">{name}</span>
                <span className="truncate text-xs text-muted-foreground">{token.value}</span>
              </span>
            </div>
          );
        })}
      </div>
      <div className="grid gap-2 rounded-control bg-muted p-3 text-sm">
        <p className="font-semibold">تایپوگرافی فارسی</p>
        <p className="text-3xl font-bold">بانکداری ساده‌تر</p>
        <p className="text-xl font-semibold">اطلاعات شما محفوظ می‌ماند</p>
        <p className="text-base">فرایند ثبت‌نام را در چند مرحله کامل کنید.</p>
        <p className="text-sm text-muted-foreground">راهنمایی و وضعیت هر مرحله اینجا نمایش داده می‌شود.</p>
        <p className="text-xs text-muted-foreground">متن توضیحی و برچسب فیلد</p>
        <p className="latin-digits text-sm">username_1405 · 09123456789</p>
      </div>
    </section>
  );
}

export const Gallery: Story = {
  render: () => (
    <div className="mx-auto grid max-w-7xl gap-6 p-6 xl:grid-cols-2">
      <TokenPanel theme="light" tokens={lightTokens} />
      <TokenPanel theme="dark" tokens={darkTokens} />
    </div>
  ),
};
