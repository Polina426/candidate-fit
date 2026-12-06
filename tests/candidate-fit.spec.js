const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

async function signIn(page) {
  await page.getByLabel('Логин').fill('demo');
  await page.getByLabel('Пароль').fill('demo123');
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.locator('#application')).toBeVisible();
}

async function calculateEvaluation(page, name = 'Алексей Тестов') {
  await page.locator('#candidateName').fill(name);

  for (const [criterion, score] of Object.entries({
    motivation: 5,
    experience: 4,
    communication: 4
  })) {
    await page.locator(`#${criterion}`).evaluate((input, value) => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, String(score));
  }

  await page.getByRole('button', { name: 'Получить рекомендацию' }).click();
}

test('показывает экран входа при открытии приложения', async ({ page }) => {
  await expect(page.locator('#loginScreen')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Вход в приложение' })).toBeVisible();
  await expect(page.locator('#application')).toBeHidden();
});

test('выполняет успешную mock-авторизацию', async ({ page }) => {
  await signIn(page);

  await expect(page.getByRole('heading', { name: 'Оценка кандидата' })).toBeVisible();
  await expect(page.locator('#loginScreen')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'История оценок' })).toBeVisible();
  await expect.poll(() =>
    page.evaluate(() => localStorage.getItem('candidateFitDemoAuthenticated'))
  ).toBe('true');
});

test('показывает ошибку при неправильном пароле', async ({ page }) => {
  await page.getByLabel('Логин').fill('demo');
  await page.getByLabel('Пароль').fill('wrong-password');
  await page.getByRole('button', { name: 'Войти' }).click();

  await expect(page.getByRole('alert')).toHaveText(
    'Неверный логин или пароль. Проверьте данные и попробуйте ещё раз.'
  );
  await expect(page.locator('#password')).toHaveValue('');
  await expect(page.locator('#application')).toBeHidden();
});

test('рассчитывает средний балл 4.3 и правильную рекомендацию', async ({ page }) => {
  await signIn(page);
  await calculateEvaluation(page);

  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('.result-name')).toHaveText('Алексей Тестов');
  await expect(page.locator('.result-value')).toContainText('4.3');
  await expect(page.locator('.result-badge')).toHaveText('Рекомендуем дальше');
  await expect(page.locator('#motivationValue')).toHaveText('5');
  await expect(page.locator('#experienceValue')).toHaveText('4');
  await expect(page.locator('#communicationValue')).toHaveText('4');
});

test('сохраняет оценку в localStorage и восстанавливает историю после перезагрузки', async ({ page }) => {
  await signIn(page);
  await calculateEvaluation(page, 'Мария Примерова');
  await page.getByRole('button', { name: 'Сохранить оценку' }).click();

  await expect(page.getByRole('button', { name: 'Мария Примерова' })).toBeVisible();
  await expect.poll(async () => page.evaluate(() => {
    const records = JSON.parse(localStorage.getItem('candidateFitEvaluations'));
    return records?.length === 1
      && records[0].name === 'Мария Примерова'
      && records[0].motivation === 5
      && records[0].experience === 4
      && records[0].communication === 4
      && records[0].average === 13 / 3
      && records[0].recommendation === 'Рекомендуем дальше'
      && typeof records[0].savedAt === 'string';
  })).toBe(true);

  await page.reload();
  await expect(page.locator('#application')).toBeVisible();
  await expect(page.getByRole('button', { name: /Мария Примерова/ })).toBeVisible();

  await page.getByRole('button', { name: /Мария Примерова/ }).click();
  await expect(page.locator('.result-name')).toHaveText('Мария Примерова');
  await expect(page.locator('.result-value')).toContainText('4.3');
  await expect(page.locator('.result-badge')).toHaveText('Рекомендуем дальше');
});

test('показывает учебное предупреждение и запрещает реальные данные кандидатов', async ({ page }) => {
  await expect(page.locator('#loginScreen').getByText(/Учебная демонстрация без настоящей защиты аккаунтов/)).toBeVisible();
  await signIn(page);
  await expect(page.locator('#application').getByText(/Не вводите реальные персональные данные кандидатов/)).toBeVisible();
  await expect(page.locator('#candidateName')).toHaveAttribute('maxlength', '100');
  await expect(page.locator('#comment')).toHaveAttribute('maxlength', '1000');
});

test('не принимает имя или комментарий сверх установленных лимитов при обработке', async ({ page }) => {
  await signIn(page);
  await page.locator('#candidateName').evaluate(input => {
    input.value = 'A'.repeat(101);
  });
  await page.locator('#comment').evaluate(input => {
    input.value = 'B'.repeat(1001);
  });
  await page.getByRole('button', { name: 'Получить рекомендацию' }).click();
  await expect(page.locator('#candidateName')).toBeFocused();
});

test('не принимает NaN и недопустимые оценки', async ({ page }) => {
  await signIn(page);
  await page.locator('#candidateName').fill('Вымышленный Кандидат');
  await page.locator('#motivation').evaluate(input => {
    input.type = 'text';
    input.value = 'NaN';
  });
  await page.getByRole('button', { name: 'Получить рекомендацию' }).click();
  await expect(page.locator('#evaluationMessage')).toContainText('Допустимы только целые числа');
});

test('безопасно показывает поврежденный JSON истории', async ({ page }) => {
  await signIn(page);
  await page.evaluate(() => localStorage.setItem('candidateFitEvaluations', '{bad json'));
  await page.reload();
  await expect(page.locator('#application')).toBeVisible();
  await expect(page.locator('#historyMessage')).toContainText(/поврежден|некорректный/i);
});

test('экранирует HTML в имени и комментарии сохраненной записи', async ({ page }) => {
  await signIn(page);
  await calculateEvaluation(page, '<img src=x onerror=alert(1)>');
  await page.locator('#comment').fill('<script>window.__xss=1</script>');
  await page.getByRole('button', { name: 'Получить рекомендацию' }).click();
  await page.getByRole('button', { name: 'Сохранить оценку' }).click();
  await expect(page.locator('.result-name')).toHaveText('<img src=x onerror=alert(1)>');
  await expect(page.locator('.result-comment')).toContainText('<script>window.__xss=1</script>');
  await expect.poll(() => page.evaluate(() => window.__xss)).toBeUndefined();
});
