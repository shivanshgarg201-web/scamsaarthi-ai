"""Static URL analysis. Nothing in this file makes a network request."""
import ipaddress
import re
from urllib.parse import parse_qs, unquote, urlsplit

from ..schemas import Entity, Indicator

BRANDS: dict[str, tuple[str, ...]] = {
    "sbi": ("sbi.co.in", "onlinesbi.sbi", "sbi.bank.in"),
    "hdfcbank": ("hdfcbank.com", "hdfc.bank.in"),
    "icicibank": ("icicibank.com", "icici.bank.in"),
    "axisbank": ("axisbank.com", "axis.bank.in"),
    "kotak": ("kotak.com", "kotak.bank.in"),
    "paytm": ("paytm.com",), "phonepe": ("phonepe.com",), "npci": ("npci.org.in",),
    "amazon": ("amazon.in", "amazon.com"), "flipkart": ("flipkart.com",),
    "google": ("google.com", "google.co.in"), "microsoft": ("microsoft.com",),
    "apple": ("apple.com",), "facebook": ("facebook.com",), "instagram": ("instagram.com",),
    "whatsapp": ("whatsapp.com",), "netflix": ("netflix.com",), "paypal": ("paypal.com",),
    "irctc": ("irctc.co.in",), "indiapost": ("indiapost.gov.in",), "uidai": ("uidai.gov.in",),
    "incometax": ("incometax.gov.in",), "linkedin": ("linkedin.com",), "internshala": ("internshala.com",),
}
SHORTENERS = {"bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "ow.ly", "cutt.ly", "rb.gy", "shorturl.at",
              "t.ly", "s.id", "rebrand.ly", "buff.ly", "tiny.cc", "v.gd", "lnkd.in"}
RISKY_TLDS = {"xyz", "top", "click", "icu", "tk", "ml", "ga", "cf", "gq", "buzz", "rest", "cam", "work", "zip", "mov", "live", "shop", "sbs", "cfd"}
TWO_PART = {"co.in", "gov.in", "org.in", "net.in", "ac.in", "nic.in", "bank.in", "fin.in", "edu.in", "res.in",
            "co.uk", "org.uk", "gov.uk", "ac.uk", "com.au", "co.jp", "com.br", "com.sg"}
_HOMOGLYPHS = str.maketrans({"0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s"})


class InvalidUrl(ValueError):
    pass


def registrable(host: str) -> str:
    parts = host.split(".")
    n = 3 if ".".join(parts[-2:]) in TWO_PART else 2
    return ".".join(parts[-n:])


def _distance(a: str, b: str) -> int:
    """Edit distance where swapping two neighbouring letters counts as one edit."""
    d = [[i + j if i * j == 0 else 0 for j in range(len(b) + 1)] for i in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] != b[j - 1]))
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                d[i][j] = min(d[i][j], d[i - 2][j - 2] + 1)
    return d[-1][-1]


def normalise(raw: str) -> str:
    raw = raw.strip()
    if not re.match(r"(?i)^[a-z][a-z0-9+.-]*://", raw):
        if re.match(r"(?i)^(javascript|data|file|vbscript|mailto):", raw):
            raise InvalidUrl("Only http and https web addresses can be scanned.")
        raw = "http://" + raw
    try:
        parts = urlsplit(raw)
        host = parts.hostname
        parts.port
    except ValueError:
        raise InvalidUrl("This does not look like a valid web address.")
    if parts.scheme.lower() not in ("http", "https"):
        raise InvalidUrl("Only http and https web addresses can be scanned.")
    if not host or re.search(r"\s", raw):
        raise InvalidUrl("This does not look like a valid web address.")
    try:
        ipaddress.ip_address(host)
    except ValueError:
        if "." not in host.strip("."):
            raise InvalidUrl("The address needs a domain name, for example example.com")
    return raw


def analyse(raw: str) -> tuple[list[Indicator], list[Entity]]:
    url = normalise(raw)
    parts = urlsplit(url)
    host = (parts.hostname or "").rstrip(".").lower()
    found: list[Indicator] = []

    def add(code: str, title: str, detail: str, weight: int, evidence: str = host) -> None:
        found.append(Indicator(code=code, title=title, detail=detail, evidence=evidence[:300], weight=weight, source="url"))

    had_scheme = raw.strip().lower().startswith(("http://", "https://"))
    if parts.scheme.lower() == "http" and had_scheme:
        add("no_https", "No HTTPS", "The connection would not be encrypted. (HTTPS alone does not make a site trustworthy.)", 25, url)
    if parts.username:
        add("userinfo", "Misleading '@' in address", "Text before '@' is ignored by browsers; the real destination is after it.", 65, url)
    is_ip = False
    try:
        ipaddress.ip_address(host)
        is_ip = True
        add("ip_host", "Raw IP address", "Legitimate consumer services almost never ask you to visit a numeric address.", 55)
    except ValueError:
        pass
    if parts.port and parts.port not in (80, 443):
        add("odd_port", "Unusual port", f"The link uses port {parts.port}.", 25)
    if re.search(r"(?i)\.(apk|exe|scr|bat|msi|vbs)$", unquote(parts.path)):
        add("executable", "Direct app/program download", "The link points to an installable file. Fake APKs are a common way to steal OTPs.", 75, url)
    query = parse_qs(parts.query)
    if any(v and v[0].lower().startswith(("http://", "https://")) for v in query.values()):
        add("open_redirect", "Embedded redirect", "Another web address is hidden in the link parameters.", 30, url)

    if not is_ip:
        domain = registrable(host)
        labels = host.split(".")
        official = any(domain in d for d in BRANDS.values())
        if domain in SHORTENERS:
            add("shortener", "URL shortener", "The real destination is hidden behind a shortening service.", 38)
        if "xn--" in host or not host.isascii():
            add("punycode", "Internationalised look-alike characters", "The domain uses non-Latin characters that can imitate familiar letters.", 55)
        if labels[-1] in RISKY_TLDS:
            add("risky_tld", f"Frequently abused extension .{labels[-1]}", "This domain ending is cheap and often used for throwaway scam sites.", 30)
        sub_count = len(labels) - len(domain.split("."))
        if sub_count >= 3:
            add("deep_subdomain", "Excessive subdomains", "Long chains of subdomains are used to push the real domain out of view.", 30)
        if not official:
            name = domain.split(".")[0]
            tokens = set(re.split(r"[-.]", host))
            for brand, domains in BRANDS.items():
                skeleton = name.translate(_HOMOGLYPHS).replace("rn", "m")
                limit = 0 if len(brand) < 6 else 1 if len(brand) < 9 else 2
                if name != brand and (skeleton == brand or (limit and _distance(name, brand) <= limit)):
                    add("typosquat", f"Possible imitation of {domains[0]}", f"'{domain}' is spelled very similarly to a well-known brand.", 75)
                    break
                if brand in tokens or (len(brand) >= 6 and brand in host):
                    add("brand_misuse", f"Brand name on an unrelated domain", f"The address mentions '{brand}' but is actually registered as '{domain}', not {domains[0]}.", 68)
                    break
            words = [w for w in ("kyc", "verify", "secure", "login", "update", "reward", "claim", "refund", "unblock") if w in (host + parts.path).lower()]
            if words:
                add("bait_words", "Bait words in the address", "Words commonly used on phishing pages: " + ", ".join(words), min(20 + 10 * len(words), 45), url)
        if host.count("-") >= 3:
            add("hyphens", "Many hyphens", "Scam domains often string several words together with hyphens.", 20)
    if len(url) > 200:
        add("long_url", "Unusually long link", f"The link is {len(url)} characters long.", 10, url)
    return found, [Entity(kind="domain", value=host if is_ip else registrable(host))]
