# NCC Blocklist

One merged ad, tracker and malware blocklist for Pi-hole (v6), AdGuard Home and other DNS blockers. It's the list the
[Network Command Center](https://github.com/ollietech02/network-command-center) author's own Pi-hole uses, and the
default list for Pi-hole installs made by the Network Command Center installer.

**Add it to your blocker:**

```
https://raw.githubusercontent.com/ollietech02/ncc-blocklist/main/ncc-blocklist.txt
```

Pi-hole: Settings → Lists → paste the address → Add → then Tools → Update Gravity.

## What's in it

- [StevenBlack hosts](https://github.com/StevenBlack/hosts) (MIT)
- [HaGeZi Multi PRO](https://github.com/hagezi/dns-blocklists) (GPL-3.0)
- Ads that slipped past those two and were caught by Network Command Center installs (see below)
- Minus domains that were unblocked on purpose (shopping and affiliate links that broke)

Updated automatically once a day. `||example.com^` blocks the domain and everything under it; a bare `example.com`
blocks just that name.

## Slipped ads

Network Command Center notices ads that get past the list (domains your devices looked up that well-known ad lists
call ads) and adds them. Installs that choose to join send in only those domain names: no addresses, no device names,
no browsing history. Each install is a random number, and the collector only keeps a hash of it.

A domain from those reports is added only when at least 3 different installs sent it in the last 30 days **and** a
well-known ad list (OISD, AdGuard DNS or HaGeZi Ultimate) agrees it's an ad. Payment, login, captcha and big services
are never added this way. The collector is a small Cloudflare Worker: its code is in [`collector/`](collector/).

Something blocked that shouldn't be? Open an issue with the domain name.

## Credits and license

Huge thanks to Steven Black and HaGeZi, whose lists make up nearly all of this one. Because HaGeZi's list is GPL-3.0,
this merged list is GPL-3.0 too (see LICENSE). StevenBlack's hosts are MIT-licensed, © Steven Black.
