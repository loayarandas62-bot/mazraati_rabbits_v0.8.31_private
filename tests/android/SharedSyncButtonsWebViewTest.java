package com.mazraati.rabbits.loay;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.rule.ActivityTestRule;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;
import static androidx.test.espresso.web.sugar.Web.onWebView;
import static androidx.test.espresso.web.webdriver.DriverAtoms.findElement;
import static androidx.test.espresso.web.webdriver.DriverAtoms.getText;
import static androidx.test.espresso.web.webdriver.DriverAtoms.webClick;
import static androidx.test.espresso.web.assertion.WebViewAssertions.webMatches;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;

@RunWith(AndroidJUnit4.class)
public class SharedSyncButtonsWebViewTest {
  @Rule public ActivityTestRule<MainActivity> rule = new ActivityTestRule<>(MainActivity.class);

  @Test public void allFourSharedSyncButtonsRespondWithoutCloudWrites() {
    // Fresh emulator state has no saved Supabase credentials/session; sync-now must stop locally.
    onWebView().withElement(findElement(androidx.test.espresso.web.webdriver.Locator.ID,
      "settingsQuickBtn")).perform(webClick());

    clickAndCheck("sharedSyncConnectBtn", "تعذر الاتصال:");
    clickAndCheck("sharedSyncTestBtn", "فشل اختبار الاتصال:");
    clickAndCheck("sharedSyncPreviewBtn", "تعذرت المعاينة:");
    clickAndCheck("sharedSyncNowBtn", "أدخل إعدادات المزرعة المشتركة وسجّل الدخول أولاً.");
  }

  private void clickAndCheck(String buttonId, String expectedStatus) {
    onWebView().withElement(findElement(androidx.test.espresso.web.webdriver.Locator.ID, buttonId))
      .perform(webClick());
    android.os.SystemClock.sleep(700);
    onWebView().check(webMatches(getText(androidx.test.espresso.web.webdriver.Locator.ID, "sharedSyncStatus"),
        containsString(expectedStatus)));
    onWebView().check(webMatches(getText(androidx.test.espresso.web.webdriver.Locator.ID, buttonId),
        not(containsString("جارٍ"))));
  }
}
