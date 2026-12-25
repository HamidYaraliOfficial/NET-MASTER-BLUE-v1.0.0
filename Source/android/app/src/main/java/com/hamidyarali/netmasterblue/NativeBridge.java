package com.hamidyarali.netmasterblue;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.DhcpInfo;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.RouteInfo;
import android.net.TrafficStats;
import android.net.Uri;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.ScanResult;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.location.LocationManager;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.security.MessageDigest;
import java.security.cert.Certificate;
import java.security.cert.X509Certificate;
import java.security.interfaces.RSAPublicKey;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLSession;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/**
 * JavaScript bridge (window.NMNative). Every operation uses official Android / Java APIs.
 * Nothing here disables TLS validation, guesses passwords or attacks hosts.
 * Results are JSON strings delivered to window.__ic.cb(id, json).
 */
public class NativeBridge {
    private final MainActivity act;
    private final WebView web;
    private final ExecutorService pool = Executors.newCachedThreadPool();

    public NativeBridge(MainActivity a, WebView w) { act = a; web = w; }

    @JavascriptInterface
    public void call(final String op, final String args, final String cb) {
        pool.execute(new Runnable() {
            @Override public void run() {
                String res;
                try { res = dispatch(op, new JSONObject(args == null ? "{}" : args)); }
                catch (Throwable t) { res = errJson(t); }
                deliver(cb, res);
            }
        });
    }

    @JavascriptInterface
    public String sync(String op, String args) {
        try { return dispatch(op, new JSONObject(args == null ? "{}" : args)); }
        catch (Throwable t) { return errJson(t); }
    }

    private void deliver(final String cb, String res) {
        final String js = "window.__ic&&window.__ic.cb(" + JSONObject.quote(cb) + ","
                + JSONObject.quote(res.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")) + ")";
        web.post(new Runnable() { @Override public void run() { web.evaluateJavascript(js, null); } });
    }

    private static String errJson(Throwable t) {
        try {
            return new JSONObject().put("error", t.getClass().getSimpleName()).put("message", String.valueOf(t.getMessage())).toString();
        } catch (Exception e) { return "{\"error\":\"unknown\"}"; }
    }

    private String dispatch(String op, JSONObject a) throws Exception {
        switch (op) {
            case "info": return info();
            case "wifi": return wifi();
            case "scan": return scan();
            case "ping": return ping(a.optString("host"), a.optInt("timeout", 2), a.optInt("ttl", 0));
            case "resolve": return resolve(a.optString("host"), a.optInt("timeout", 4000));
            case "rdns": return rdns(a.optString("ip"));
            case "tcp": return tcp(a.optString("host"), a.optInt("port"), a.optInt("timeout", 3000));
            case "tls": return tls(a.optString("host"), a.optInt("port", 443), a.optInt("timeout", 6000));
            case "traffic": return traffic();
            case "nsd": return nsd(a.optInt("duration", 4000), a.optJSONArray("types"));
            case "share": share(a.optString("title"), a.optString("text")); return "{\"ok\":true}";
            case "copy": copy(a.optString("text")); return "{\"ok\":true}";
            case "settings": settings(a.optString("kind")); return "{\"ok\":true}";
            case "device": return device();
            case "hasPerm": return new JSONObject().put("location", act.hasLocation()).put("locationOn", locationOn()).toString();
            case "reqPerm": act.requestLocation(); return "{\"ok\":true}";
            default: return "{\"error\":\"unknown-op\"}";
        }
    }

    // ---------- connectivity / link properties ----------
    private String info() throws Exception {
        Context c = act.getApplicationContext();
        ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
        JSONObject o = new JSONObject();
        Network n = cm.getActiveNetwork();
        if (n == null) { o.put("connected", false); return o.toString(); }
        o.put("connected", true);
        NetworkCapabilities nc = cm.getNetworkCapabilities(n);
        if (nc != null) {
            JSONArray tr = new JSONArray();
            if (nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) tr.put("wifi");
            if (nc.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) tr.put("cellular");
            if (nc.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) tr.put("ethernet");
            if (nc.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) tr.put("vpn");
            if (nc.hasTransport(NetworkCapabilities.TRANSPORT_BLUETOOTH)) tr.put("bluetooth");
            o.put("transports", tr);
            o.put("internet", nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET));
            o.put("validated", nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED));
            o.put("captive", nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_CAPTIVE_PORTAL));
            o.put("metered", !nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED));
            try { o.put("roaming", !nc.hasCapability(18)); } catch (Throwable ignored) { } // 18 = NET_CAPABILITY_NOT_ROAMING
            o.put("downKbps", nc.getLinkDownstreamBandwidthKbps());
            o.put("upKbps", nc.getLinkUpstreamBandwidthKbps());
        }
        LinkProperties lp = cm.getLinkProperties(n);
        if (lp != null) {
            o.put("iface", lp.getInterfaceName());
            JSONArray addrs = new JSONArray();
            for (LinkAddress la : lp.getLinkAddresses()) {
                addrs.put(new JSONObject().put("ip", la.getAddress().getHostAddress()).put("prefix", la.getPrefixLength()));
            }
            o.put("addresses", addrs);
            JSONArray gws = new JSONArray();
            for (RouteInfo ri : lp.getRoutes()) {
                if (ri.isDefaultRoute() && ri.getGateway() != null) gws.put(ri.getGateway().getHostAddress());
            }
            o.put("gateways", gws);
            JSONArray dns = new JSONArray();
            for (InetAddress d : lp.getDnsServers()) dns.put(d.getHostAddress());
            o.put("dns", dns);
            o.put("domains", lp.getDomains() == null ? "" : lp.getDomains());
            o.put("proxy", lp.getHttpProxy() == null ? "" : lp.getHttpProxy().toString());
            try { o.put("mtu", LinkProperties.class.getMethod("getMtu").invoke(lp)); } catch (Throwable ignored) { }
            try { o.put("privateDns", LinkProperties.class.getMethod("isPrivateDnsActive").invoke(lp)); } catch (Throwable ignored) { }
            try { o.put("privateDnsName", LinkProperties.class.getMethod("getPrivateDnsServerName").invoke(lp)); } catch (Throwable ignored) { }
        }
        return o.toString();
    }

    private static String ipInt(int v) {
        return (v & 0xff) + "." + ((v >> 8) & 0xff) + "." + ((v >> 16) & 0xff) + "." + ((v >> 24) & 0xff);
    }

    private String wifi() throws Exception {
        WifiManager wm = (WifiManager) act.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        JSONObject o = new JSONObject();
        o.put("enabled", wm.isWifiEnabled());
        o.put("hasLocation", act.hasLocation());
        WifiInfo wi = wm.getConnectionInfo();
        if (wi != null && wi.getNetworkId() != -1) {
            String ssid = wi.getSSID();
            if (ssid != null && ssid.length() > 1 && ssid.startsWith("\"") && ssid.endsWith("\"")) ssid = ssid.substring(1, ssid.length() - 1);
            boolean hidden = ssid == null || "<unknown ssid>".equals(ssid);
            o.put("ssid", hidden ? JSONObject.NULL : ssid);
            String bssid = wi.getBSSID();
            o.put("bssid", bssid == null || "02:00:00:00:00:00".equals(bssid) ? JSONObject.NULL : bssid);
            o.put("rssi", wi.getRssi());
            o.put("linkSpeed", wi.getLinkSpeed());
            o.put("frequency", wi.getFrequency());
            o.put("ip", ipInt(wi.getIpAddress()));
            try { o.put("txSpeed", WifiInfo.class.getMethod("getTxLinkSpeedMbps").invoke(wi)); } catch (Throwable ignored) { }
            try { o.put("rxSpeed", WifiInfo.class.getMethod("getRxLinkSpeedMbps").invoke(wi)); } catch (Throwable ignored) { }
            o.put("connected", true);
        } else o.put("connected", false);
        DhcpInfo di = wm.getDhcpInfo();
        if (di != null && di.ipAddress != 0) {
            o.put("dhcp", new JSONObject().put("ip", ipInt(di.ipAddress)).put("gateway", ipInt(di.gateway))
                    .put("netmask", ipInt(di.netmask)).put("dns1", ipInt(di.dns1)).put("dns2", ipInt(di.dns2))
                    .put("server", ipInt(di.serverAddress)).put("lease", di.leaseDuration));
        }
        return o.toString();
    }

    private boolean locationOn() {
        try {
            LocationManager lm = (LocationManager) act.getSystemService(Context.LOCATION_SERVICE);
            return lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
        } catch (Throwable t) { return false; }
    }

    private String scan() throws Exception {
        JSONObject o = new JSONObject();
        if (!act.hasLocation()) return o.put("error", "perm").toString();
        WifiManager wm = (WifiManager) act.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (!wm.isWifiEnabled()) return o.put("error", "wifi-off").toString();
        long before = newest(wm.getScanResults());
        boolean started = false;
        try { started = wm.startScan(); } catch (Throwable ignored) { }
        boolean fresh = false;
        if (started) {
            for (int i = 0; i < 12; i++) {
                Thread.sleep(300);
                if (newest(wm.getScanResults()) != before) { fresh = true; break; }
            }
        }
        JSONArray arr = new JSONArray();
        List<ScanResult> list = wm.getScanResults();
        if (list != null) for (ScanResult r : list) {
            JSONObject s = new JSONObject();
            s.put("ssid", r.SSID == null ? "" : r.SSID).put("bssid", r.BSSID).put("level", r.level)
             .put("freq", r.frequency).put("caps", r.capabilities == null ? "" : r.capabilities)
             .put("width", r.channelWidth).put("c0", r.centerFreq0).put("c1", r.centerFreq1);
            arr.put(s);
        }
        o.put("results", arr).put("started", started).put("fresh", fresh).put("locationOn", locationOn());
        return o.toString();
    }

    private static long newest(List<ScanResult> l) {
        long m = 0;
        if (l != null) for (ScanResult r : l) if (r.timestamp > m) m = r.timestamp;
        return m;
    }

    // ---------- ping / resolve / tcp / tls ----------
    private static boolean safeHost(String h) { return h != null && h.length() > 0 && h.length() < 254 && h.matches("[A-Za-z0-9.:_\\-]+"); }

    private String ping(String host, int timeoutSec, int ttl) throws Exception {
        JSONObject o = new JSONObject();
        if (!safeHost(host)) return o.put("status", "badhost").put("ok", false).toString();
        List<String> cmd = new ArrayList<String>();
        boolean v6 = host.indexOf(':') >= 0;
        String bin = v6 && new File("/system/bin/ping6").exists() ? "/system/bin/ping6" : "/system/bin/ping";
        cmd.add(bin); cmd.add("-c"); cmd.add("1"); cmd.add("-W"); cmd.add(String.valueOf(Math.max(1, timeoutSec)));
        if (ttl > 0) { cmd.add("-t"); cmd.add(String.valueOf(ttl)); }
        cmd.add(host);
        long t0 = System.nanoTime();
        String out = "";
        try {
            Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
            long deadline = System.currentTimeMillis() + (timeoutSec + 2) * 1000L;
            boolean done = false;
            while (System.currentTimeMillis() < deadline) {
                try { p.exitValue(); done = true; break; } catch (IllegalThreadStateException e) { Thread.sleep(40); }
            }
            if (!done) p.destroy();
            InputStream is = p.getInputStream();
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[1024]; int r;
            while (is.available() > 0 && (r = is.read(buf)) > 0) bo.write(buf, 0, r);
            out = bo.toString("UTF-8");
        } catch (Throwable t) { out = "ping: Operation not permitted"; }
        double wall = (System.nanoTime() - t0) / 1e6;
        PingParser.Result r = PingParser.parse(out);
        if (r.status.equals("denied")) { // ICMP unavailable on this device -> TCP connect timing (clearly labelled)
            JSONObject t = new JSONObject(tcp(host, 443, timeoutSec * 1000));
            if (!t.optBoolean("open")) t = new JSONObject(tcp(host, 80, timeoutSec * 1000));
            o.put("ok", t.optBoolean("open") || "closed".equals(t.optString("status")));
            o.put("ms", t.optDouble("ms", -1)).put("status", o.optBoolean("ok") ? "reply" : t.optString("status")).put("method", "tcp").put("from", host);
            return o.toString();
        }
        boolean approx = r.ms < 0 && (r.ok || r.status.equals("ttl_exceeded"));
        o.put("ok", r.ok).put("ms", r.ms >= 0 ? r.ms : (approx ? wall : -1)).put("approx", approx).put("ttl", r.ttl)
         .put("from", r.from).put("status", r.status).put("method", "icmp");
        return o.toString();
    }

    private <T> T withTimeout(Callable<T> c, long ms) throws Exception {
        FutureTask<T> ft = new FutureTask<T>(c);
        Thread th = new Thread(ft); th.setDaemon(true); th.start();
        try { return ft.get(ms, TimeUnit.MILLISECONDS); }
        catch (TimeoutException e) { ft.cancel(true); throw e; }
        catch (java.util.concurrent.ExecutionException e) { throw e.getCause() instanceof Exception ? (Exception) e.getCause() : e; }
    }

    private String resolve(final String host, int timeout) throws Exception {
        JSONObject o = new JSONObject();
        long t0 = System.nanoTime();
        try {
            InetAddress[] all = withTimeout(new Callable<InetAddress[]>() {
                @Override public InetAddress[] call() throws Exception { return InetAddress.getAllByName(host); }
            }, timeout);
            JSONArray v4 = new JSONArray(), v6 = new JSONArray();
            for (InetAddress a : all) (a.getAddress().length == 4 ? v4 : v6).put(a.getHostAddress());
            o.put("ok", true).put("v4", v4).put("v6", v6);
        } catch (TimeoutException e) { o.put("ok", false).put("status", "timeout"); }
        catch (java.net.UnknownHostException e) { o.put("ok", false).put("status", "nxdomain"); }
        o.put("ms", (System.nanoTime() - t0) / 1e6);
        return o.toString();
    }

    private String rdns(final String ip) throws Exception {
        JSONObject o = new JSONObject();
        try {
            String n = withTimeout(new Callable<String>() {
                @Override public String call() throws Exception { return InetAddress.getByName(ip).getCanonicalHostName(); }
            }, 2500);
            o.put("name", n == null || n.equals(ip) ? JSONObject.NULL : n);
        } catch (Throwable t) { o.put("name", JSONObject.NULL); }
        return o.toString();
    }

    private String tcp(String host, int port, int timeout) throws Exception {
        JSONObject o = new JSONObject();
        if (!safeHost(host) || port < 1 || port > 65535) return o.put("open", false).put("status", "badinput").toString();
        long t0 = System.nanoTime();
        Socket s = new Socket();
        try {
            InetSocketAddress addr = new InetSocketAddress(host, port);
            if (addr.isUnresolved()) return o.put("open", false).put("status", "dns").toString();
            s.connect(addr, timeout);
            o.put("open", true).put("status", "open");
        } catch (SocketTimeoutException e) { o.put("open", false).put("status", "timeout");
        } catch (java.io.IOException e) {
            String m = String.valueOf(e.getMessage()).toLowerCase();
            o.put("open", false).put("status", m.contains("refused") ? "closed" : (m.contains("unreachable") ? "unreachable" : (m.contains("timed out") ? "timeout" : "error")));
            o.put("message", String.valueOf(e.getMessage()));
        } finally { try { s.close(); } catch (Throwable ignored) { } }
        o.put("ms", (System.nanoTime() - t0) / 1e6);
        return o.toString();
    }

    private static String hex(byte[] b) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < b.length; i++) { if (i > 0) sb.append(':'); sb.append(String.format("%02X", b[i] & 0xff)); }
        return sb.toString();
    }

    /** Full TLS handshake with the platform trust store + hostname verification. Validation is never disabled. */
    private String tls(String host, int port, int timeout) throws Exception {
        JSONObject o = new JSONObject();
        if (!safeHost(host)) return o.put("ok", false).put("error", "badhost").toString();
        Socket raw = new Socket();
        SSLSocket ss = null;
        try {
            long t0 = System.nanoTime();
            raw.connect(new InetSocketAddress(host, port), timeout);
            long t1 = System.nanoTime();
            raw.setSoTimeout(timeout);
            SSLSocketFactory f = (SSLSocketFactory) SSLSocketFactory.getDefault();
            ss = (SSLSocket) f.createSocket(raw, host, port, true); // layered => SNI is sent
            ss.startHandshake();
            long t2 = System.nanoTime();
            SSLSession ses = ss.getSession();
            o.put("ok", true).put("protocol", ses.getProtocol()).put("cipher", ses.getCipherSuite())
             .put("tcpMs", (t1 - t0) / 1e6).put("tlsMs", (t2 - t1) / 1e6)
             .put("hostnameOk", HttpsURLConnection.getDefaultHostnameVerifier().verify(host, ses));
            JSONArray chain = new JSONArray();
            for (Certificate ce : ses.getPeerCertificates()) {
                if (!(ce instanceof X509Certificate)) continue;
                X509Certificate x = (X509Certificate) ce;
                JSONObject j = new JSONObject();
                j.put("subject", x.getSubjectX500Principal().getName()).put("issuer", x.getIssuerX500Principal().getName())
                 .put("from", x.getNotBefore().getTime()).put("to", x.getNotAfter().getTime())
                 .put("serial", x.getSerialNumber().toString(16)).put("sigAlg", x.getSigAlgName())
                 .put("keyAlg", x.getPublicKey().getAlgorithm());
                if (x.getPublicKey() instanceof RSAPublicKey) j.put("keyBits", ((RSAPublicKey) x.getPublicKey()).getModulus().bitLength());
                j.put("sha256", hex(MessageDigest.getInstance("SHA-256").digest(x.getEncoded())));
                JSONArray sans = new JSONArray();
                Collection<List<?>> sa = x.getSubjectAlternativeNames();
                if (sa != null) for (List<?> e : sa) { if (e.size() > 1 && ((Integer) e.get(0)) == 2 && sans.length() < 20) sans.put(String.valueOf(e.get(1))); }
                j.put("sans", sans);
                chain.put(j);
            }
            o.put("chain", chain);
        } catch (javax.net.ssl.SSLException e) {
            Throwable c = e; String kind = "tls";
            while (c != null) {
                String n = c.getClass().getName();
                if (n.contains("CertificateExpired")) { kind = "expired"; break; }
                if (n.contains("CertificateNotYetValid")) { kind = "notyet"; break; }
                if (n.contains("CertPathValidator") || n.contains("CertPathBuilder")) { kind = "trust"; }
                c = c.getCause();
            }
            o.put("ok", false).put("error", kind).put("message", String.valueOf(e.getMessage()));
        } catch (SocketTimeoutException e) { o.put("ok", false).put("error", "timeout");
        } catch (java.io.IOException e) { o.put("ok", false).put("error", "connect").put("message", String.valueOf(e.getMessage()));
        } finally {
            try { if (ss != null) ss.close(); } catch (Throwable ignored) { }
            try { raw.close(); } catch (Throwable ignored) { }
        }
        return o.toString();
    }

    private String traffic() throws Exception {
        return new JSONObject().put("rx", TrafficStats.getTotalRxBytes()).put("tx", TrafficStats.getTotalTxBytes())
                .put("mrx", TrafficStats.getMobileRxBytes()).put("mtx", TrafficStats.getMobileTxBytes())
                .put("t", System.currentTimeMillis()).toString();
    }

    // ---------- NSD / mDNS (discovery only, passive) ----------
    private String nsd(int duration, JSONArray types) throws Exception {
        final NsdManager nm = (NsdManager) act.getSystemService(Context.NSD_SERVICE);
        final JSONArray found = new JSONArray();
        final List<NsdManager.DiscoveryListener> ls = new ArrayList<NsdManager.DiscoveryListener>();
        int n = types == null ? 0 : Math.min(types.length(), 12);
        for (int i = 0; i < n; i++) {
            NsdManager.DiscoveryListener l = new NsdManager.DiscoveryListener() {
                @Override public void onStartDiscoveryFailed(String t, int c) { }
                @Override public void onStopDiscoveryFailed(String t, int c) { }
                @Override public void onDiscoveryStarted(String t) { }
                @Override public void onDiscoveryStopped(String t) { }
                @Override public void onServiceLost(NsdServiceInfo i) { }
                @Override public void onServiceFound(NsdServiceInfo i) {
                    try { synchronized (found) { found.put(new JSONObject().put("name", i.getServiceName()).put("type", i.getServiceType())); } } catch (Exception ignored) { }
                }
            };
            try { nm.discoverServices(types.getString(i), NsdManager.PROTOCOL_DNS_SD, l); ls.add(l); } catch (Throwable ignored) { }
        }
        Thread.sleep(Math.max(1500, Math.min(duration, 10000)));
        for (NsdManager.DiscoveryListener l : ls) { try { nm.stopServiceDiscovery(l); } catch (Throwable ignored) { } }
        synchronized (found) { return new JSONObject().put("services", found).toString(); }
    }

    // ---------- UI helpers ----------
    private void share(final String title, final String text) {
        act.runOnUiThread(new Runnable() {
            @Override public void run() {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain"); i.putExtra(Intent.EXTRA_SUBJECT, title); i.putExtra(Intent.EXTRA_TEXT, text);
                act.startActivity(Intent.createChooser(i, title));
            }
        });
    }

    private void copy(final String text) {
        act.runOnUiThread(new Runnable() {
            @Override public void run() {
                ClipboardManager cm = (ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE);
                cm.setPrimaryClip(ClipData.newPlainText("NET MASTER BLUE", text));
            }
        });
    }

    private void settings(String kind) {
        String action = Settings.ACTION_WIRELESS_SETTINGS;
        if ("wifi".equals(kind)) action = Settings.ACTION_WIFI_SETTINGS;
        else if ("location".equals(kind)) action = Settings.ACTION_LOCATION_SOURCE_SETTINGS;
        final Intent i = new Intent(action);
        if ("app".equals(kind)) { i.setAction(Settings.ACTION_APPLICATION_DETAILS_SETTINGS); i.setData(Uri.parse("package:" + act.getPackageName())); }
        act.runOnUiThread(new Runnable() { @Override public void run() { try { act.startActivity(i); } catch (Throwable ignored) { } } });
    }

    private String device() throws Exception {
        return new JSONObject().put("brand", Build.MANUFACTURER).put("model", Build.MODEL)
                .put("android", Build.VERSION.RELEASE).put("sdk", Build.VERSION.SDK_INT).toString();
    }
}
