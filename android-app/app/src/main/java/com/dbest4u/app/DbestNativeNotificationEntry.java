package com.dbest4u.app;

import android.webkit.WebView;

/** Adds Android notification settings to the existing Home inbox. */
final class DbestNativeNotificationEntry {
    private DbestNativeNotificationEntry() {}
    private static final String SCRIPT =
        "(function(){function install(){var d=document.querySelector('.dbn-dialog');"
      + "if(!d||d.querySelector('[data-dbest-android-push]'))return;"
      + "var b=document.createElement('button');b.type='button';b.className='dbn-all';"
      + "b.setAttribute('data-dbest-android-push','1');b.textContent='Android push settings';"
      + "b.onclick=function(){location.href='dbest-native-notifications://settings'};"
      + "var h=d.querySelector('.dbn-head');if(h)h.insertAdjacentElement('afterend',b);}"
      + "install();if(!window.__dbestAndroidPushObserver&&document.body){"
      + "window.__dbestAndroidPushObserver=true;"
      + "new MutationObserver(install).observe(document.body,{childList:true,subtree:true});}})()";
    static void install(WebView view) {
        if (view == null) return;
        try {
            android.net.Uri u=android.net.Uri.parse(String.valueOf(view.getUrl()));
            if (!"https".equalsIgnoreCase(u.getScheme()) ||
                !("dbest4u.com".equalsIgnoreCase(u.getHost()) || "www.dbest4u.com".equalsIgnoreCase(u.getHost()))) return;
            view.evaluateJavascript(SCRIPT,null);
        } catch (Exception ignored) {}
    }
}
