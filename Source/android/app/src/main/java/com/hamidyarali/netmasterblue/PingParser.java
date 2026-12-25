package com.hamidyarali.netmasterblue;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Parses the output of Android's /system/bin/ping for ONE echo request. Pure Java (unit-testable on a JVM). */
public final class PingParser {
    public static final class Result {
        public boolean ok;
        public double ms = -1;
        public int ttl = -1;
        public String from = "";
        /** reply | ttl_exceeded | unreachable | dns | denied | timeout | unknown */
        public String status = "unknown";
    }

    private static final Pattern TIME = Pattern.compile("time[=<]\\s*([0-9.]+)\\s*ms", Pattern.CASE_INSENSITIVE);
    private static final Pattern TTL = Pattern.compile("ttl[=:]\\s*(\\d+)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAREN_IP = Pattern.compile("\\(([0-9a-fA-F.:]+)\\)");
    private static final Pattern FROM = Pattern.compile("from\\s+([^\\s(]+)", Pattern.CASE_INSENSITIVE);

    private PingParser() {}

    public static Result parse(String out) {
        Result r = new Result();
        if (out == null) out = "";
        String low = out.toLowerCase();
        if (low.contains("unknown host") || low.contains("bad address") || low.contains("name or service not known")
                || low.contains("cannot resolve")) { r.status = "dns"; return r; }
        if (low.contains("not permitted") || low.contains("permission denied") || low.contains("not found")
                || low.contains("usage:")) { r.status = "denied"; return r; }
        // find the first line that mentions "from" (reply or ICMP error)
        String line = null;
        for (String l : out.split("\\r?\\n")) {
            if (FROM.matcher(l).find()) { line = l; break; }
        }
        if (line == null) { r.status = low.contains("100% packet loss") || low.trim().length() > 0 ? "timeout" : "timeout"; return r; }
        Matcher pm = PAREN_IP.matcher(line);
        Matcher fm = FROM.matcher(line);
        if (pm.find()) r.from = pm.group(1);
        else if (fm.find()) {
            String f = fm.group(1);
            if (f.endsWith(":")) f = f.substring(0, f.length() - 1);
            r.from = f;
        }
        String ll = line.toLowerCase();
        if (ll.contains("time to live exceeded") || ll.contains("hop limit exceeded")) {
            r.status = "ttl_exceeded";
        } else if (ll.contains("unreachable") || ll.contains("prohibited")) {
            r.status = "unreachable";
        } else if (ll.contains("bytes from") || ll.contains("icmp_seq")) {
            r.status = "reply"; r.ok = true;
        }
        Matcher tm = TIME.matcher(line);
        if (tm.find()) { try { r.ms = Double.parseDouble(tm.group(1)); } catch (NumberFormatException ignored) { } }
        Matcher ttl = TTL.matcher(line);
        if (ttl.find()) { try { r.ttl = Integer.parseInt(ttl.group(1)); } catch (NumberFormatException ignored) { } }
        return r;
    }
}
