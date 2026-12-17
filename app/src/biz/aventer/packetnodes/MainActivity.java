package biz.aventer.packetnodes;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.widget.Toast;
import android.content.res.Configuration;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * WebView-Shell fuer die Packet-Radio-Nodes-UI.
 * Reine Framework-APIs, keine AndroidX-Abhaengigkeit.
 */
public class MainActivity extends Activity {

    private static final String PKG = "biz.aventer.packetnodes";
    private WebView webView;
    private LocationManager locationManager;
    private ExecutorService httpExecutor;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        locationManager = (LocationManager) getSystemService(LOCATION_SERVICE);
        httpExecutor = Executors.newFixedThreadPool(
                Math.max(4, Runtime.getRuntime().availableProcessors()));

        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));
        setUpWebView(webView);
        setContentView(webView);

        ensureLocationPermissionThen(new UiAction() {
            @Override public void run() {
                webView.loadUrl("file:///android_asset/index.html");
            }
        });
        applyThemeToStatusBar();
    }

    /** Statusbar-Farbe an das System-Theme anpassen (kein globaler SystemUI-Eingriff). */
    private void applyThemeToStatusBar() {
        if (Build.VERSION.SDK_INT < 21) return;
        boolean dark = (getResources().getConfiguration().uiMode
                & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        getWindow().setStatusBarColor(dark ? 0xFF0A0F14 : 0xFFF5F7FA);
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyThemeToStatusBar();
    }

    private interface UiAction { void run(); }

    private void setUpWebView(WebView wv) {
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        wv.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");
        wv.setWebViewClient(new WebViewClient());
        wv.setWebChromeClient(new WebChromeClient());
    }

    private void ensureLocationPermissionThen(final UiAction then) {
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED) {
            then.run();
        } else {
            requestPermissions(
                    new String[]{Manifest.permission.ACCESS_FINE_LOCATION,
                                 Manifest.permission.ACCESS_COARSE_LOCATION}, 1001);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions,
                                           int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        // Auch bei Verweigerung UI laden; refreshLocation meldet den Fehler.
        webView.post(new Runnable() {
            @Override public void run() {
                webView.loadUrl("file:///android_asset/index.html");
            }
        });
    }

    @Override
    protected void onDestroy() {
        if (httpExecutor != null) httpExecutor.shutdownNow();
        if (webView != null) webView.destroy();
        super.onDestroy();
    }

    /** Synchroner + asynchroner Location-Zugriff + HTTP-Bruecke. */
    private class AndroidBridge {

        @JavascriptInterface
        public String getLastLocation() {
            try {
                if (!hasLocationPermission()) {
                    return errorJson("Keine Location-Berechtigung");
                }
                Location gps = locationManager.getLastKnownLocation(
                        LocationManager.GPS_PROVIDER);
                Location net = locationManager.getLastKnownLocation(
                        LocationManager.NETWORK_PROVIDER);
                Location best = pickBest(gps, net);
                if (best == null) {
                    return "{\"lat\":null,\"lon\":null,\"accuracy\":null,"
                            + "\"source\":\"none\"}";
                }
                JSONObject o = new JSONObject();
                o.put("lat", best.getLatitude());
                o.put("lon", best.getLongitude());
                o.put("accuracy", best.hasAccuracy() ? best.getAccuracy() : JSONObject.NULL);
                String src = (gps != null && (net == null || best == gps))
                        ? "gps" : "network";
                o.put("source", src);
                return o.toString();
            } catch (Exception e) {
                return errorJson(String.valueOf(e.getMessage()));
            }
        }

        @JavascriptInterface
        @SuppressLint("MissingPermission")
        public void refreshLocation() {
            ensureLocationPermissionThen(() -> {
                if (!hasLocationPermission()) {
                    postLocation(errorJson("Location-Berechtigung verweigert"));
                    return;
                }
                try {
                    requestUpdates();
                } catch (SecurityException e) {
                    postLocation(errorJson(String.valueOf(e.getMessage())));
                }
            });
        }

        @SuppressLint("MissingPermission")
        private void requestUpdates() {
            try {
                final LocationListener[] listener = new LocationListener[1];
                listener[0] = new LocationListener() {
                    @Override
                    public void onLocationChanged(Location loc) {
                        try {
                            locationManager.removeUpdates(listener[0]);
                        } catch (SecurityException ignored) { }
                        postLocation(locationJson(loc,
                                "gps".equals(loc.getProvider()) ? "gps" : "network"));
                    }
                    @Override public void onStatusChanged(String p, int st, android.os.Bundle b) { }
                    @Override public void onProviderEnabled(String p) { }
                    @Override public void onProviderDisabled(String p) { }
                };
                boolean any = false;
                if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                    locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER,
                            1000L, 0f, listener[0]);
                    any = true;
                }
                if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                    locationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER,
                            1000L, 0f, listener[0]);
                    any = true;
                }
                if (!any) {
                    postLocation(errorJson("Kein Location-Provider aktiv"));
                }
            } catch (SecurityException e) {
                postLocation(errorJson(String.valueOf(e.getMessage())));
            }
        }

        @JavascriptInterface
        public void request(final String id, final String method, final String url,
                            final String headersJson, final String body) {
            httpExecutor.submit(() -> {
                String result;
                boolean ok = false;
                int status = -1;
                try {
                    HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
                    conn.setRequestMethod(method == null ? "GET" : method);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    if (headersJson != null && headersJson.length() > 0) {
                        JSONObject headers = new JSONObject(headersJson);
                        Iterator<String> it = headers.keys();
                        while (it.hasNext()) {
                            String k = it.next();
                            conn.setRequestProperty(k, headers.optString(k, ""));
                        }
                    }
                    if (body != null && body.length() > 0) {
                        conn.setDoOutput(true);
                        java.io.OutputStream os = conn.getOutputStream();
                        os.write(body.getBytes("UTF-8"));
                        os.close();
                    }
                    status = conn.getResponseCode();
                    ok = status >= 200 && status <= 399;
                    InputStream is = ok ? conn.getInputStream() : conn.getErrorStream();
                    StringBuilder sb = new StringBuilder();
                    if (is != null) {
                        BufferedReader r = new BufferedReader(
                                new InputStreamReader(is, "UTF-8"));
                        String line;
                        while ((line = r.readLine()) != null) sb.append(line).append('\n');
                        r.close();
                    }
                    result = sb.toString();
                } catch (final Exception e) {
                    ok = false;
                    status = -1;
                    result = "{\"error\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}";
                }
                final String res = result;
                final boolean okF = ok;
                final int stF = status;
                webView.post(new Runnable() {
                    @Override public void run() {
                        runBridgeCallback(id, okF, stF, res);
                    }
                });
            });
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            if (url == null || (!(url.startsWith("https://") || url.startsWith("http://")))) return;
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
            } catch (Exception e) {
                Toast.makeText(getApplicationContext(),
                        "Kein Browser verfügbar / No browser available", Toast.LENGTH_SHORT).show();
            }
        }

        @JavascriptInterface
        public String getAppVersion() {
            try {
                return getPackageManager().getPackageInfo(PKG, 0).versionName;
            } catch (PackageManager.NameNotFoundException e) {
                return "0";
            }
        }

        @JavascriptInterface
        public String getSystemPrefs() {
            try {
                JSONObject o = new JSONObject();
                o.put("language", java.util.Locale.getDefault().toLanguageTag());
                boolean dark = (getResources().getConfiguration().uiMode
                        & Configuration.UI_MODE_NIGHT_MASK)
                        == Configuration.UI_MODE_NIGHT_YES;
                o.put("dark", dark);
                return o.toString();
            } catch (Exception e) {
                return "{\"language\":\"\",\"dark\":false}";
            }
        }
    }

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)
                        == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
                        == PackageManager.PERMISSION_GRANTED;
    }

    private static Location pickBest(Location a, Location b) {
        if (a == null) return b;
        if (b == null) return a;
        return a.getTime() >= b.getTime() ? a : b;
    }

    private static String errorJson(String msg) {
        try {
            JSONObject o = new JSONObject();
            o.put("lat", JSONObject.NULL);
            o.put("lon", JSONObject.NULL);
            o.put("error", msg == null ? "unknown" : msg);
            return o.toString();
        } catch (Exception e) {
            return "{\"lat\":null,\"lon\":null,\"error\":\"internal\"}";
        }
    }

    private static String locationJson(Location loc, String source) {
        try {
            JSONObject o = new JSONObject();
            o.put("lat", loc.getLatitude());
            o.put("lon", loc.getLongitude());
            o.put("accuracy", loc.hasAccuracy() ? loc.getAccuracy() : JSONObject.NULL);
            o.put("source", source);
            return o.toString();
        } catch (Exception e) {
            return "{\"lat\":null,\"lon\":null,\"source\":\"none\"}";
        }
    }

    private void postLocation(final String json) {
        webView.post(new Runnable() {
            @Override public void run() {
                webView.evaluateJavascript(
                        "window.onLocation && window.onLocation(" + JSONObject.quote(json) + ");", null);
            }
        });
    }

    private void runBridgeCallback(final String id, final boolean ok,
                                    final int status, final String responseText) {
        webView.evaluateJavascript(
                "window.bridgeCallback && window.bridgeCallback("
                        + JSONObject.quote(id == null ? "" : id) + ","
                        + ok + "," + status + ","
                        + JSONObject.quote(responseText == null ? "" : responseText) + ");",
                null);
    }
}
