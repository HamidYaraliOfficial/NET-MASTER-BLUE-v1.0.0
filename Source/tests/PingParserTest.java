import com.hamidyarali.netmasterblue.PingParser;

public class PingParserTest {
    static int n = 0;
    static void check(boolean c, String m) { if (!c) throw new AssertionError(m); n++; System.out.println("ok - " + m); }
    public static void main(String[] a) {
        PingParser.Result r = PingParser.parse("PING 1.1.1.1 (1.1.1.1) 56(84) bytes of data.\n64 bytes from 1.1.1.1: icmp_seq=1 ttl=57 time=12.4 ms\n\n--- 1.1.1.1 ping statistics ---\n1 packets transmitted, 1 received, 0% packet loss, time 0ms");
        check(r.ok && r.ms == 12.4 && r.ttl == 57 && r.from.equals("1.1.1.1") && r.status.equals("reply"), "plain reply");
        r = PingParser.parse("64 bytes from one.one.one.one (1.1.1.1): icmp_seq=1 ttl=58 time=9.81 ms");
        check(r.ok && r.from.equals("1.1.1.1") && r.ms == 9.81, "hostname + (ip) reply");
        r = PingParser.parse("From 192.168.1.1 icmp_seq=1 Time to live exceeded");
        check(!r.ok && r.status.equals("ttl_exceeded") && r.from.equals("192.168.1.1") && r.ms < 0, "ttl exceeded (hop)");
        r = PingParser.parse("From 10.0.0.1: icmp_seq=1 Time to live exceeded");
        check(r.status.equals("ttl_exceeded") && r.from.equals("10.0.0.1"), "ttl exceeded with colon");
        r = PingParser.parse("From 192.168.1.20 icmp_seq=1 Destination Host Unreachable");
        check(r.status.equals("unreachable") && !r.ok, "host unreachable");
        r = PingParser.parse("ping: unknown host nope.invalid");
        check(r.status.equals("dns"), "unknown host");
        r = PingParser.parse("PING 10.255.255.1 (10.255.255.1) 56(84) bytes of data.\n\n--- 10.255.255.1 ping statistics ---\n1 packets transmitted, 0 received, 100% packet loss, time 0ms");
        check(r.status.equals("timeout") && !r.ok, "timeout");
        r = PingParser.parse("64 bytes from 2606:4700:4700::1111: icmp_seq=1 ttl=57 time=15.2 ms");
        check(r.ok && r.from.equals("2606:4700:4700::1111"), "ipv6 reply");
        r = PingParser.parse("ping: socket: Operation not permitted");
        check(r.status.equals("denied"), "denied");
        System.out.println(n + " java checks passed");
    }
}
