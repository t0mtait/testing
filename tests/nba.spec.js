// @ts-check
const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://nba.tomjt.com';

test.describe('nba.tomjt.com - NBA Win Predictor Functionality & Accessibility', () => {
  test('page load, header brand row, model pill, and dataset link', async ({ page }) => {
    const response = await page.goto(BASE_URL);
    expect(response?.status()).toBe(200);

    await expect(page).toHaveURL(/https:\/\/nba\.tomjt\.com\/?/);
    await expect(page).toHaveTitle(/NBA Win Predictor/);

    // Header elements & badges
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toBeVisible();
    await expect(heading).toContainText('NBA');
    await expect(heading).toContainText('Win Predictor');

    // Live model pill & brand tags
    await expect(page.locator('.live-pill').first()).toBeVisible();
    await expect(page.locator('.model-pill')).toBeVisible();
    await expect(page.locator('.model-pill')).toContainText('Logistic Regression');

    await expect(page.locator('.tagline')).toContainText('Logistic Regression on Team Statistics');
    await expect(page.locator('.trained-tag')).toBeVisible();
    await expect(page.locator('.trained-tag')).toContainText('Trained');

    // Dataset link
    const datasetBtn = page.locator('a.dataset-btn');
    await expect(datasetBtn).toBeVisible();
    await expect(datasetBtn).toContainText('View Dataset');
    await expect(datasetBtn).toHaveAttribute(
      'href',
      /kaggle\.com\/datasets\/eoinamoore\/historical-nba-data-and-player-box-scores/
    );
    await expect(datasetBtn).toHaveAttribute('target', '_blank');
  });

  test('interactive What-If Game Win Simulator controls and inference gauge', async ({ page }) => {
    await page.goto(BASE_URL);

    // Simulator toggle button
    const toggleSimBtn = page.locator('#toggleSimBtn');
    await expect(toggleSimBtn).toBeVisible();

    // Toggle simulator open
    await toggleSimBtn.click();

    // Verify simulator card is visible
    const simCard = page.locator('#simulatorCard');
    await expect(simCard).toBeVisible();
    await expect(simCard.locator('.section-title')).toContainText('What-If Game Win Simulator');

    // Verify sliders exist and have initial values
    const assistsSlider = page.locator('#sim_assists');
    await expect(assistsSlider).toBeVisible();
    const valAssists = page.locator('#val_assists');
    await expect(valAssists).toHaveText(/\d+/);

    // Gauge and verdict elements
    const probText = page.locator('#simProbText');
    const verdict = page.locator('#simVerdict');
    await expect(probText).toHaveText(/\d+%/);
    await expect(verdict).toHaveText(/PREDICTED (WIN|LOSS)/);

    // Interact with slider: increase Assists to max and verify real-time update
    await assistsSlider.fill('40');
    await assistsSlider.dispatchEvent('input');
    await expect(valAssists).toHaveText('40');

    // Lower turnovers and adjust points
    const toSlider = page.locator('#sim_turnovers');
    await toSlider.fill('5');
    await toSlider.dispatchEvent('input');
    await expect(page.locator('#val_turnovers')).toHaveText('5');

    // Ensure probability and verdict reflect calculation
    await expect(probText).toHaveText(/\d+%/);
    await expect(verdict).toBeVisible();
  });

  test('model performance metrics and stats grid data integrity', async ({ page }) => {
    await page.goto(BASE_URL);

    // Model Performance section
    await expect(page.locator('.section-title', { hasText: 'Model Performance' })).toBeVisible();
    const statCards = page.locator('.stats-grid .stat-card');
    await expect(statCards).toHaveCount(4);

    const expectedLabels = ['Test Accuracy', 'Training Games', 'Testing Games', 'Total Games'];
    const statValues = {};

    for (let i = 0; i < expectedLabels.length; i++) {
      const card = statCards.nth(i);
      const label = (await card.locator('.stat-label').textContent())?.trim();
      const value = (await card.locator('.stat-value').textContent())?.trim() || '';
      expect(label).toBe(expectedLabels[i]);
      expect(value.length).toBeGreaterThan(0);
      statValues[expectedLabels[i]] = value;
    }

    // Accuracy is a valid percentage and game counts are positive numbers that add up
    expect(statValues['Test Accuracy']).toMatch(/^\d+(\.\d+)?%$/);
    const parseNum = (str) => Number(str.replace(/,/g, ''));
    const trainGames = parseNum(statValues['Training Games']);
    const testGames = parseNum(statValues['Testing Games']);
    const totalGames = parseNum(statValues['Total Games']);
    expect(trainGames).toBeGreaterThan(0);
    expect(testGames).toBeGreaterThan(0);
    expect(trainGames + testGames).toBe(totalGames);
  });

  test('feature columns and interactive Feature Inspector', async ({ page }) => {
    await page.goto(BASE_URL);

    // Feature Columns section
    await expect(page.locator('.section-title', { hasText: 'Feature Columns' })).toBeVisible();
    const expectedFeatures = [
      'home',
      'assists',
      'reboundsTotal',
      'blocks',
      'steals',
      'turnovers',
      'foulsPersonal',
      'q1Points',
      'q2Points',
      'fieldGoalsAttempted',
      'threePointersAttempted',
      'freeThrowsAttempted',
    ];

    const featureTags = page.locator('.features .feature-tag');
    const featureCount = await featureTags.count();
    expect(featureCount).toBeGreaterThanOrEqual(expectedFeatures.length);

    // Click on a feature tag to inspect description and open inspector
    const assistsTag = featureTags.filter({ hasText: 'assists' }).first();
    await assistsTag.click();
    await expect(page.locator('#featureInspector')).toHaveClass(/visible/);
    await expect(page.locator('#featInspectorTitle')).toContainText('assists');
    await expect(page.locator('#featInspectorDesc')).not.toBeEmpty();
  });

  test('predictions table headers, search filtering, and row data integrity', async ({ page }) => {
    await page.goto(BASE_URL);

    await expect(page.locator('.section-title', { hasText: 'Predictions' })).toBeVisible();

    // Legend items
    const legend = page.locator('.legend');
    await expect(legend).toBeVisible();
    await expect(legend).toContainText('Predicted Result');
    await expect(legend).toContainText('Actual Result');

    // Table search filter exists
    const searchInput = page.locator('#tableSearch');
    await expect(searchInput).toBeVisible();

    // Table rows
    const rows = page.locator('table#predictionsTable tbody tr.game-row');
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    // Validate first row
    const firstRow = rows.first();
    await expect(firstRow).toHaveClass(/(correct-row|incorrect-row)/);

    const dateCell = firstRow.locator('.date-cell');
    const teamCell = firstRow.locator('.team-cell');
    const oppCell = firstRow.locator('.opp-cell');

    await expect(dateCell).toHaveText(/^\d{4}-\d{2}-\d{2}$/);
    expect((await teamCell.textContent())?.trim().length).toBeGreaterThan(0);
    expect((await oppCell.textContent())?.trim().length).toBeGreaterThan(0);

    // Test live search filter
    const firstTeamName = (await teamCell.textContent())?.trim() || 'Lakers';
    await searchInput.fill(firstTeamName);
    await searchInput.dispatchEvent('input');

    // Visible rows should match the filtered team
    const visibleRows = page.locator('table#predictionsTable tbody tr.game-row:not([style*="display: none"])');
    const visibleCount = await visibleRows.count();
    expect(visibleCount).toBeGreaterThan(0);

    // Clear search
    await searchInput.fill('');
    await searchInput.dispatchEvent('input');
    expect(await page.locator('table#predictionsTable tbody tr.game-row:not([style*="display: none"])').count()).toBe(rowCount);
  });

  test('interactive row detail toggle', async ({ page }) => {
    await page.goto(BASE_URL);

    const firstRow = page.locator('table#predictionsTable tbody tr.game-row').first();
    await firstRow.click();

    // Check that detail row or active styling toggles
    const rowDetail = page.locator('tr.detail-row');
    if (await rowDetail.count() > 0) {
      await expect(rowDetail.first()).toBeVisible();
    }
  });

  test('pagination controls navigation and query parameter routing', async ({ page }) => {
    await page.goto(BASE_URL);

    const pagination = page.locator('.pagination');
    await expect(pagination).toBeVisible();

    // Page indicator
    await expect(pagination.locator('.page-info')).toHaveText(/^1 \/ \d+$/);

    const nextLink = pagination.locator('a#nextPageLink, a:has-text("Next")').first();
    await expect(nextLink).toBeVisible();

    // Direct navigation via query parameter
    await page.goto(`${BASE_URL}/?page=2`);
    await expect(page.locator('.pagination .page-info')).toHaveText(/^2 \/ \d+$/);
    await expect(page.locator('table#predictionsTable tbody tr.game-row')).toHaveCount(20);

    // Prev link should be visible on page 2
    const prevLink = page.locator('.pagination a:has-text("Prev"), .pagination a:has-text("«")').first();
    await expect(prevLink).toBeVisible();
  });

  test('semantic structure, keyboard focus, and mobile viewport accessibility', async ({ page }) => {
    await page.goto(BASE_URL);

    // Landmarks
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('table#predictionsTable')).toBeVisible();

    // Focusable interactive controls
    const datasetBtn = page.locator('a.dataset-btn');
    await datasetBtn.focus();
    await expect(datasetBtn).toBeFocused();

    // Mobile viewport test
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.stats-grid')).toBeVisible();
    await expect(page.locator('#toggleSimBtn')).toBeVisible();

    // Table container is scrollable
    const tableWrapper = page.locator('.table-wrapper');
    if (await tableWrapper.count() > 0) {
      const overflowX = await tableWrapper.first().evaluate((el) => window.getComputedStyle(el).overflowX);
      expect(['auto', 'scroll']).toContain(overflowX);
    }
  });
});
