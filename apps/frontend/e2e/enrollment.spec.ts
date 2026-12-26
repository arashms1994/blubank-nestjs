import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/welcome/');
  await page.evaluate(() => window.sessionStorage.clear());
});

test('completes the enrollment flow with the mock service', async ({ page }) => {
  await page.getByRole('button', { name: 'باز کردن حساب' }).click();
  await page.getByRole('switch', { name: 'قوانین و شرایط را خوانده و قبول می‌کنم' }).click();
  await page.getByRole('button', { name: 'شروع می‌کنم' }).click();

  const phone = page.getByLabel('شماره تلفن همراه خود را وارد کنید');
  await phone.fill('09123456789');
  await page.getByRole('button', { name: 'ادامه' }).click();
  await page.waitForURL(/\/otp\/?$/);
  await page.getByLabel('کد تایید').fill('123456');
  await page.getByRole('button', { name: 'تایید کد' }).click();
  await page.waitForURL(/\/national-id\/?$/);

  await page.getByLabel('کد ملی خود را وارد کنید').fill('1234567891');
  await page.getByRole('button', { name: 'ادامه' }).click();
  await page.waitForURL(/\/full-name\/?$/);
  await page.getByLabel('نام و نام خانوادگی').fill('زهرا محمدی');
  await page.getByRole('button', { name: 'ادامه' }).click();
  await page.waitForURL(/\/birth-date\/?$/);
  await page.getByRole('button', { name: 'ادامه' }).click();
  await page.waitForURL(/\/referral\/?$/);
  await page.getByRole('button', { name: 'ادامه' }).click();

  await page.waitForURL(/\/username\/?$/);
  await page.getByLabel('نام کاربری').fill('zahra_m');
  await page.getByRole('button', { name: 'ادامه' }).click();
  await page.waitForURL(/\/password\/?$/);
  await page.getByRole('textbox', { name: 'رمز عبور' }).fill('Blubank2026');
  await page.getByRole('button', { name: 'ادامه' }).click();
  await page.waitForURL(/\/job\/?$/);
  await page.getByRole('option', { name: 'مهندس' }).click();
  await page.getByRole('button', { name: 'تایید و ادامه' }).click();
  await page.waitForURL(/\/video\/?$/);

  await page.getByRole('button', { name: 'شروع ضبط ویدئو' }).click();
  await expect(page.locator('video[data-camera-preview]')).toBeVisible();
  await page.getByRole('button', { name: 'شروع ضبط ویدئو' }).click();
  await page.getByRole('button', { name: 'پایان ضبط' }).click();
  await page.getByRole('button', { name: 'تایید و ادامه' }).click();
  await page.getByRole('button', { name: 'تایید و ارسال' }).click();
  await page.waitForURL(/\/status\/?$/);
  await expect(page.getByText('در حال بررسی اطلاعات شما')).toBeVisible();
});

test('closes the overview without starting enrollment', async ({ page }) => {
  await page.goto('/onboarding/?fixture=default');
  await page.getByRole('button', { name: 'بستن' }).click();
  await page.waitForURL(/\/welcome\/?$/);
  await expect(page.getByRole('button', { name: 'باز کردن حساب' })).toBeVisible();
});

test('shows phone validation after blur and keeps the draft when going back', async ({ page }) => {
  await page.getByRole('button', { name: 'باز کردن حساب' }).click();
  await page.getByRole('switch', { name: 'قوانین و شرایط را خوانده و قبول می‌کنم' }).click();
  await page.getByRole('button', { name: 'شروع می‌کنم' }).click();
  const phone = page.getByLabel('شماره تلفن همراه خود را وارد کنید');
  await phone.fill('123');
  await phone.blur();
  await expect(page.getByText('شماره تلفن همراه معتبر نیست.')).toBeVisible();
  await phone.fill('09123456789');
  await page.getByRole('button', { name: 'ادامه' }).click();
  await page.waitForURL(/\/otp\/?$/);
  await page.getByRole('button', { name: 'بازگشت' }).click();
  await expect(page.getByLabel('شماره تلفن همراه خود را وارد کنید')).toHaveValue('09123456789');
});

test('blocks invalid national ID, username, and password values', async ({ page }) => {
  await page.goto('/national-id/?fixture=default');
  await page.getByLabel('کد ملی خود را وارد کنید').fill('123');
  await page.getByLabel('کد ملی خود را وارد کنید').blur();
  await expect(page.getByRole('button', { name: 'ادامه' })).toBeDisabled();

  await page.goto('/username/?fixture=default');
  await page.getByLabel('نام کاربری').fill('zahra m');
  await page.getByLabel('نام کاربری').blur();
  await expect(page.getByRole('button', { name: 'ادامه' })).toBeDisabled();

  await page.goto('/password/?fixture=default');
  await page.getByRole('textbox', { name: 'رمز عبور' }).fill('short');
  await page.getByRole('textbox', { name: 'رمز عبور' }).blur();
  await expect(page.getByRole('button', { name: 'ادامه' })).toBeDisabled();
});

test('shows Persian server errors from the mock service', async ({ page }) => {
  await page.goto('/onboarding/phone/?fixture=default&scenario=RateLimited');
  await page.getByLabel('شماره تلفن همراه خود را وارد کنید').fill('09123456789');
  await page.getByRole('button', { name: 'ادامه' }).click();
  await expect(page.getByText('درخواست‌های شما بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.')).toBeVisible();

  await page.goto('/otp/?fixture=partial');
  await page.getByLabel('کد تایید').fill('000000');
  await page.getByRole('button', { name: 'تایید کد' }).click();
  await expect(page.getByText('کد تایید واردشده معتبر نیست.')).toBeVisible();
});
