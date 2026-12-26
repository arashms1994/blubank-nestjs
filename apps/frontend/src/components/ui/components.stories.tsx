import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { AppHeader } from './app-header';
import { Button, NextButton, PrimaryButton } from './button';
import { DateWheels } from './date-wheels';
import { Field, PasswordField } from './field';
import { Icon } from './icons';
import { OtpInput } from './otp-input';
import { ActionSheet, ConfirmDialog } from './overlays';
import { StepList } from './step-list';
import { SupportSheet } from './support-sheet';
import { Separator, Skeleton } from './surface';
import { Switch } from './switch';

const meta = {
  title: 'Design System/Components',
  tags: ['autodocs'],
  parameters: {
    themeMatrix: true,
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function ButtonSamples() {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="solid">اصلی</Button>
        <Button variant="soft">ملایم</Button>
        <Button variant="outline">خط‌دار</Button>
        <Button variant="quiet">آرام</Button>
        <Button variant="danger">خطر</Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg">بزرگ</Button>
        <Button size="md">متوسط</Button>
        <Button size="sm">کوچک</Button>
        <Button size="fab" aria-label="راهنما">
          <Icon name="help" className="size-5" />
        </Button>
        <Button loading>در حال بارگذاری</Button>
        <Button disabled>غیرفعال</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <PrimaryButton>دکمهٔ اصلی</PrimaryButton>
        <NextButton>ادامه</NextButton>
      </div>
    </div>
  );
}

function FormSamples() {
  const [otp, setOtp] = useState('۱۲۳');
  const [birthDate, setBirthDate] = useState({ year: 1380, month: 1, day: 12 });
  return (
    <div className="grid gap-5">
      <Field label="شمارهٔ همراه" placeholder="۰۹۱۲۳۴۵۶۷۸۹" inputMode="tel" />
      <Field
        label="کد ملی"
        defaultValue="۱۲۳۴۵۶۷۸۹۱"
        error="کد ملی واردشده معتبر نیست."
      />
      <Field label="نام کاربری" defaultValue="zahra_m" className="latin-digits" />
      <PasswordField
        label="رمز عبور"
        defaultValue="Blubank2026"
        className="latin-digits"
        rules={[
          { label: 'حداقل ۸ نویسه', met: true },
          { label: 'شامل یک عدد', met: true },
          { label: 'شامل حروف لاتین', met: true },
        ]}
      />
      <OtpInput label="کد تأیید" value={otp} onChange={setOtp} />
      <DateWheels value={birthDate} currentYear={1405} onChange={setBirthDate} />
      <Switch label="پذیرش قوانین" defaultChecked />
    </div>
  );
}

function OverlaySamples() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  return (
    <div className="grid gap-3">
      <Button variant="outline" onClick={() => setSheetOpen(true)}>
        نمایش برگهٔ پایین
      </Button>
      <Button variant="outline" onClick={() => setDialogOpen(true)}>
        نمایش گفت‌وگو
      </Button>
      <Button variant="outline" onClick={() => setSupportOpen(true)}>
        نمایش پشتیبانی
      </Button>
      <ActionSheet
        description="یک گزینه را برای ادامه انتخاب کنید."
        open={sheetOpen}
        title="گزینه‌های بیشتر"
        onOpenChange={setSheetOpen}
      >
        <div className="grid gap-2">
          <Button variant="soft">مشاهدهٔ راهنما</Button>
          <Button variant="quiet" onClick={() => setSheetOpen(false)}>
            بستن
          </Button>
        </div>
      </ActionSheet>
      <ConfirmDialog
        cancelLabel="بازگشت"
        confirmLabel="تأیید و ادامه"
        description="این نمونه برای نمایش حالت تأیید و لغو در Storybook است."
        open={dialogOpen}
        title="تأیید اطلاعات"
        onOpenChange={setDialogOpen}
      />
      <SupportSheet
        open={supportOpen}
        supportLineName="پشتیبانی مشتریان"
        tagline="همیشه به وقت همه جا"
        onOpenChange={setSupportOpen}
      />
    </div>
  );
}

function NavigationSamples() {
  return (
    <div className="grid gap-4">
      <AppHeader title="اطلاعات هویتی" onBack={() => undefined} onSupport={() => undefined} />
      <StepList
        items={[
          { label: 'شمارهٔ همراه', description: 'تأیید شده', status: 'complete' },
          { label: 'اطلاعات هویتی', description: 'مرحلهٔ جاری', status: 'current' },
          { label: 'ساخت حساب', status: 'upcoming' },
        ]}
      />
      <Separator />
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <div className="grid flex-1 gap-2">
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
    </div>
  );
}

function ThemePanel({ theme }: { theme: 'light' | 'dark' }) {
  return (
    <section
      className={`${theme === 'dark' ? 'dark ' : ''}grid content-start gap-5 rounded-sheet border border-border bg-background p-5 text-foreground`}
      data-theme={theme}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">حالت رنگ</p>
          <h2 className="text-xl font-semibold">{theme === 'dark' ? 'تیره' : 'روشن'}</h2>
        </div>
        <span className="size-8 rounded-full bg-brand-fill" />
      </div>
      <div className="grid gap-2">
        <h3 className="text-sm font-semibold">دکمه‌ها</h3>
        <ButtonSamples />
      </div>
      <Separator />
      <div className="grid gap-2">
        <h3 className="text-sm font-semibold">ورودی‌ها</h3>
        <FormSamples />
      </div>
      <Separator />
      <div className="grid gap-2">
        <h3 className="text-sm font-semibold">ناوبری و بارگذاری</h3>
        <NavigationSamples />
      </div>
      <Separator />
      <div className="grid gap-2">
        <h3 className="text-sm font-semibold">برگه و گفت‌وگو</h3>
        <OverlaySamples />
      </div>
    </section>
  );
}

export const Gallery: Story = {
  render: () => (
    <div className="mx-auto grid max-w-7xl gap-6 p-6 xl:grid-cols-2">
      <ThemePanel theme="light" />
      <ThemePanel theme="dark" />
    </div>
  ),
};

