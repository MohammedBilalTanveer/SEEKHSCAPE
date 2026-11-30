"""Languages: normalisation, detection, the multilingual word lists the rules use, spoken numbers, and reply templates.

Everything here is fixed text and works without a network. The original transcript is never replaced: the normalised
form is used only for matching.

Honesty: no native speaker has reviewed the Hindi, Hinglish, Kannada, Tamil or Telugu text, and no microphone or voice
test has been done in any language (see LANGUAGE_STATUS).
"""
from __future__ import annotations

import re
import unicodedata

LANGUAGE_NAMES = {"en": "English", "hi": "Hindi", "hinglish": "Hinglish", "kn": "Kannada", "ta": "Tamil", "te": "Telugu"}

#: Per layer: supported | beta | unverified | none. "supported" needs evidence: here, the automated English tests only.
LANGUAGE_STATUS: dict[str, dict[str, str]] = {
    "en": {"input": "unverified", "intent": "supported", "reply": "supported", "content": "supported", "tts": "unverified"},
    "hi": {"input": "unverified", "intent": "beta", "reply": "beta", "content": "none", "tts": "unverified"},
    "hinglish": {"input": "unverified", "intent": "beta", "reply": "beta", "content": "none", "tts": "unverified"},
    "kn": {"input": "unverified", "intent": "beta", "reply": "beta", "content": "none", "tts": "unverified"},
    "ta": {"input": "unverified", "intent": "beta", "reply": "beta", "content": "none", "tts": "unverified"},
    "te": {"input": "unverified", "intent": "beta", "reply": "beta", "content": "none", "tts": "unverified"},
}
#: Reply templates and word lists that no native speaker has reviewed yet.
UNREVIEWED = ("hi", "hinglish", "kn", "ta", "te")

_PUNCT = re.compile(r"[^\w\s'ऀ-ॿ஀-௿ఀ-౿ಀ-೿-]")
_SPACE = re.compile(r"\s+")


def normalise(text: str) -> str:
    """Lower case, one spelling per sound where scripts allow several, ASCII digits, no punctuation, no vocative."""
    t = unicodedata.normalize("NFC", text).lower().replace("’", "'").replace("‘", "'")
    t = re.sub(r"[​-‍﻿]", "", t)
    t = t.replace("ँ", "ं").replace("़", "")  # chandrabindu = anusvara; nukta is often not typed
    t = re.sub(r"\+(ve\b)?", " plus ", t)
    t = re.sub(r"(?<!\w)-ve\b", " negative ", t).replace("−", "-")
    t = re.sub(r"[।॥]", " ", t)
    t = "".join(str(unicodedata.digit(c)) if c.isdigit() and not c.isascii() and unicodedata.digit(c, None) is not None else c for c in t)
    t = _SPACE.sub(" ", _PUNCT.sub(" ", t)).strip()
    # vocative: "chirag, ..." / "hey chirag ..."
    t = re.sub(r"^(hey |hi |ok |okay |arre |are )?chirag\b ?", "", t)
    return re.sub(r"^(चिराग|ಚಿರಾಗ್|சிராக்|చిరాగ్) ", "", t).strip()


_DEV, _TAM, _TEL, _KAN = "ऀ-ॿ", "஀-௿", "ఀ-౿", "ಀ-೿"
_ANY = f"\\w{_DEV}{_TAM}{_TEL}{_KAN}"


def phrase_pattern(phrase: str) -> str:
    """Whole words in Latin and Devanagari. Kannada, Tamil and Telugu add endings to a word, so a stem also matches."""
    body = re.escape(phrase)
    # a final virama disappears before a vowel ending ("பல்ப்" + "ஐ" = "பல்பை")
    if len(phrase) >= 5 and phrase[-1] in "\u0bcd\u0c4d\u0ccd":
        body = re.escape(phrase[:-1])
    agglutinative = re.search(f"[{_TAM}{_TEL}{_KAN}]", phrase) is not None
    return f"(?<![{_ANY}]){body}" if agglutinative else f"(?<![{_ANY}]){body}(?![{_ANY}])"


def contains(text: str, phrase: str) -> bool:
    return re.search(phrase_pattern(phrase), text) is not None


def words(*alternatives: str) -> re.Pattern:
    """One pattern for many phrases, written as "a|b|c". Longest first, so "turn off" wins over "turn"."""
    phrases = sorted({normalise(p) for a in alternatives for p in a.split("|") if p.strip()}, key=lambda p: -len(p))
    return re.compile("|".join(phrase_pattern(p) for p in phrases))


# ------------------------------------------------------------------------------------------- detection
_SCRIPTS = (("kn", _KAN), ("ta", _TAM), ("te", _TEL), ("hi", _DEV))
_HINGLISH = set("""mujhe mujhko hai hain kya kyun kyon kyu kaise kahan kahaan baare mein chalo le dikhao samjhao nadi batao bataiye karo kar andar
seekhna sikhna jaana hota hoti kaun kab nahi nahin haan aap ka ki ke ko se tak aur jodo hatao kholo band chalu rakho uthao pehla pehli doosra dusra
teesra wala wali agla pichla roko ruko phir dobara dheere theek mat banao dhakkan lagao jawab yeh ye woh isko isse iska hum hua raha rahi chahiye
chahta chahti sikhao padhao bolo suno dekhna dekho ghumao ghumna jaldi abhi thoda aage pichhe kisne kisko kitna kitni kitne tha thi bana banao banaye hata ooncha toh doon""".split())
_ROMAN = {
    "kn": set("nanage beku kaliyabeku torisu heli helu bagge karedukondu hogu haudu beda mundina hinde nilisu kannadadalli maadi madi yenu yake hege".split()),
    "ta": set("enakku venum vendum kathukanum katrukolla kaattu kaattunga sollu sollunga patri pathi pesu pesunga aama illai vendam adutha niruthu epdi yenna enna la".split()),
    "te": set("naaku naku kavali nerchukovali chupinchu cheppu cheppandi gurinchi teesukellu avunu vaddu tarvata matladu lo enti ela enduku".split()),
}


def detect_language(text: str) -> tuple[str, float]:
    """(language, confidence). Short or mixed text is low confidence; callers keep the learner's preference then."""
    counts = {lang: len(re.findall(f"[{rng}]", text)) for lang, rng in _SCRIPTS}
    best = max(counts, key=lambda k: counts[k])
    if counts[best]:
        latin = len(re.findall(r"[A-Za-z]", text))
        return best, 0.95 if counts[best] >= latin else 0.8
    toks = normalise(text).split()
    if not toks:
        return "en", 0.0
    english = len(set(toks) & {"the", "is", "are", "what", "how", "why", "me", "to", "of", "a", "i", "want", "and", "does"})
    roman = {lang: sum(1 for w in toks if w in vocab) for lang, vocab in _ROMAN.items()}
    top = max(roman, key=lambda k: roman[k])
    hits = sum(1 for w in toks if w in _HINGLISH) + (len(toks) > 1 and toks[-1] in ("do", "lo"))  # "hata do", "on kar do"
    if roman[top] >= 2 and roman[top] > hits and roman[top] > english:
        return top, min(0.8, 0.4 + 0.15 * roman[top])
    if hits > english and (hits >= 2 or len(toks) <= 3):
        return "hinglish", min(0.9, 0.5 + hits * 0.15)
    return "en", 0.6 if len(toks) >= 3 else 0.3


# ------------------------------------------------------------------------------------------- "reply in Tamil"
_LANG_WORDS = {
    "hinglish": words("hinglish|हिंग्लिश|ಹಿಂಗ್ಲಿಷ್|ஹிங்கிலிஷ்|హింగ్లీష్"),
    "en": words("english|angrezi|angreji|अंग्रेजी|अंग्रेज़ी|इंग्लिश|ಇಂಗ್ಲಿಷ್|ಇಂಗ್ಲೀಷ್|ஆங்கில|இங்கிலீஷ்|இங்கிலிஷ்|ఇంగ్లీష్|ఇంగ్లిష్|ఆంగ్ల"),
    "hi": words("hindi|हिंदी|हिन्दी|ಹಿಂದಿ|இந்தி|ஹிந்தி|హిందీ|హింది"),
    "kn": words("kannada|kannadadalli|कन्नड़|कन्नडा|ಕನ್ನಡ|கன்னட|కన్నడ"),
    "ta": words("tamil|tamizh|thamizh|tamilla|तमिल|ತಮಿಳು|ತಮಿಳಿ|தமிழ்|தமிழி|తమిళ"),
    "te": words("telugu|telugulo|तेलुगु|तेलुगू|ತೆಲುಗು|ತೆಲುಗಿ|தெலுங்கு|தெலுங்கி|తెలుగు"),
}
_LANG_NAME = r"(hinglish|english|angrezi|angreji|hindi|kannada|tamil|tamizh|thamizh|telugu)"
_LANG_CUE = re.compile(
    rf"\b(in|into|to) (simple |easy )?{_LANG_NAME}\b|\b{_LANG_NAME} (please|mein|me|main|mai|la|le|lo|alli|nalli|dalli|bolo|speak)\b|\b(speak|talk|reply|answer|use) {_LANG_NAME}\b")
_LANG_VERB = words(
    "speak|talk|reply|answer|respond|switch|change|bolo|boliye|baat karo|jawab do|sollunga|sollu|pesu|pesunga|matadu|maathaadi|matladu|cheppu|cheppandi|heli|helu",
    "बोलो|बोलिए|बात करो|बात कीजिए|बताओ|बताइए|समझाओ|समझाइए|जवाब दो|जवाब दीजिए|में|कर दो",
    "ಮಾತನಾಡ|ಮಾತಾಡ|ಹೇಳ|ಉತ್ತರಿಸ|ಉತ್ತರ ಕೊಡ|ವಿವರಿಸ|ತಿಳಿಸ|ಬದಲಾಯಿಸ", "பேசு|பேசுங்|சொல்|பதில்|விளக்க|மாற்று", "మాట్లాడ|చెప్ప|చెప్పు|సమాధానం|వివరించ|మార్చ|జవాబు")
_LANG_LOCATIVE = re.compile(r"(ದಲ್ಲಿ|ನಲ್ಲಿ|ಿನಲ್ಲಿ|ழில்|ியில்|த்தில்|ினில்|ங்கில்|ுలో|ీలో|ంలో|లో)$")
_STATE = re.compile(r"\b(tamil|telangana) ?(nadu)\b|தமிழ் ?நாடு|தமிழக|तमिल ?नाडु|ತಮಿಳು ?ನಾಡು|తమిళ ?నాడు")


def language_command(text: str) -> str | None:
    """The language asked for in "reply in Tamil", "हिंदी में बताओ", "தமிழில் பேசு". A question about a language is not a request."""
    t = normalise(text)
    if _STATE.search(t):
        return None
    found = [(m.end(), code) for code, pat in _LANG_WORDS.items() for m in pat.finditer(t)]
    if not found:
        return None
    toks = t.split()
    # two names ("from English to Hindi"): the last one is the target
    code = max(found)[1]
    if len(toks) <= 2 and (len(toks) == 1 or re.search(r"please|प्लीज|ದಯವಿಟ್ಟು|தயவு|దయచేసి", t) or _LANG_VERB.search(t)):
        return code
    if len(toks) <= 12 and (_LANG_CUE.search(t) or (_LANG_VERB.search(t) and any(_LANG_LOCATIVE.search(w) for w in toks)) or
                            (re.search(f"[{_DEV}]", t) and re.search(r"(हिंदी|हिन्दी|अंग्रेजी|इंग्लिश|कन्नड|कन्नडा|तमिल|तेलुगु|तेलुगू|हिंग्लिश) (में|बोलो|बोलिए)", t))):
        return code
    return code if len(toks) == 1 else None


# ------------------------------------------------------------------------------------------- spoken numbers
_UNITS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
_NUM: dict[str, int] = {w: i for i, w in enumerate(_UNITS)}
_NUM |= {w: 10 * (i + 2) for i, w in enumerate("twenty thirty forty fifty sixty seventy eighty ninety".split())}
_NUM |= {normalise(w): n for n, group in {
    0: "shunya शून्य ಸೊನ್ನೆ பூஜ்ஜியம் சுழியம் సున్నా", 5: "paanch पांच ಐದು ஐந்து ఐదు", 10: "das दस ಹತ್ತು பத்து పది", 15: "pandrah पंद्रह", 20: "bees बीस ಇಪ್ಪತ್ತು இருபது ఇరవై",
    25: "pachees पच्चीस", 30: "tees तीस ಮೂವತ್ತು முப்பது ముప్పై", 35: "paintees पैंतीस", 40: "chalis chaalis चालीस ನಲವತ್ತು ನಲ್ವತ್ತು நாற்பது నలభై", 45: "paintalis पैंतालीस",
    50: "pachas pachaas पचास ಐವತ್ತು ஐம்பது యాభై", 55: "pachpan पचपन", 60: "saath साठ ಅರವತ್ತು அறுபது అరవై", 65: "painsath पैंसठ", 70: "sattar सत्तर ಎಪ್ಪತ್ತು எழுபது డెబ్బై",
    75: "pachhattar पचहत्तर", 80: "assi अस्सी ಎಂಬತ್ತು எண்பது ఎనభై", 90: "nabbe नब्बे ತೊಂಬತ್ತು தொண்ணூறு తొంభై",
    100: "सौ ನೂರು ನೂರಕ್ಕೆ நூறு வంద వంద", 200: "ಇನ್ನೂರು இருநூறு", 300: "ಮುನ್ನೂರು முந்நூறு", 400: "ನಾನೂರು நானூறு", 500: "ಐನೂರು ஐநூறு",
}.items() for w in group.split()}
_SMALL = {"ek": 1, "do": 2, "teen": 3, "char": 4, "chaar": 4, "paanch": 5, "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "పది": 10, "రెండు": 2, "మూడు": 3, "నాలుగు": 4}
_HUNDRED = {"hundred", "sau", "सौ", "వందలు", "వందల", "వంద"}
_MINUS = re.compile(r"(?:\b(?:minus|negative)|माइनस|ऋण|ಮೈನಸ್|மைனஸ்|మైనస్) ?$")


def parse_numbers(text: str) -> list[float]:
    """Every number said, as digits or words ("fifty", "one hundred and twenty", "पचास"), in order."""
    raw = unicodedata.normalize("NFC", text).lower().replace("−", "-")
    raw = "".join(str(unicodedata.digit(c)) if c.isdigit() and not c.isascii() and unicodedata.digit(c, None) is not None else c for c in raw)
    out: list[float] = []
    for m in re.finditer(r"(?<![\w.])-?\d+(?:\.\d+)?", raw):
        v = float(m.group())
        out.append(-v if v > 0 and _MINUS.search(raw[: m.start()]) else v)
    if out:
        return out
    toks = normalise(text).replace("-", " ").split()
    total: float | None = None
    start = 0
    for i, w in enumerate([*toks, ""]):
        n = _NUM.get(w)
        if n is None:  # case endings: "ಐವತ್ತಕ್ಕೆ", "ஐம்பதுக்கு", "యాభైకి"
            n = next((v for k, v in _NUM.items() if len(k) >= 3 and re.match(f"[{_KAN}{_TAM}{_TEL}]", k) and w.startswith(k[:-1])), None)
        nxt = toks[i + 1] if i + 1 < len(toks) else ""
        if w in _HUNDRED and total is not None and 0 < total < 10:
            total *= 100
        elif w in _SMALL and nxt in _HUNDRED:
            start, total = i, float(_SMALL[w])
        elif w in _HUNDRED and total is None:
            start, total = i, 100.0
        elif n is not None:
            if total is None:
                start, total = i, 0.0
            elif total % 10 != 0 or (total % 100 and n >= 10):  # "fifty sixty": two numbers
                out.append(total)
                start, total = i, 0.0
            total += n
        elif total is not None and w in ("and", "point"):
            continue
        elif total is not None:
            out.append(-total if _MINUS.search(" ".join(toks[:start])) else total)
            total = None
    return out


# ------------------------------------------------------------------------------------------- replies
# English, then short draft translations. Control results are never claimed here: the world reports them.
def _t(en: str, hi: str, hinglish: str, kn: str, ta: str, te: str) -> dict[str, str]:
    return {"en": en, "hi": hi, "hinglish": hinglish, "kn": kn, "ta": ta, "te": te}


T: dict[str, dict[str, str]] = {
    "open": _t("Let's go to {title}.", "चलिए, {title} चलते हैं।", "Chalo, {title} chalte hain.", "ಬನ್ನಿ, {title} ನೋಡೋಣ.", "வாங்க, {title} பார்க்கலாம்.", "రండి, {title} చూద్దాం."),
    "tour": _t("Let's explore {title} together. I'll guide you.", "चलिए, साथ में {title} घूमते हैं। मैं रास्ता दिखाऊँगा।", "Chalo, saath mein {title} explore karte hain. Main raasta dikhaunga.",
               "ಬನ್ನಿ, ಒಟ್ಟಿಗೆ {title} ನೋಡೋಣ. ನಾನು ದಾರಿ ತೋರಿಸುತ್ತೇನೆ.", "வாங்க, சேர்ந்து {title} சுற்றிப் பார்க்கலாம். நான் வழி காட்டுகிறேன்.", "రండి, కలిసి {title} చూద్దాం. నేను దారి చూపిస్తాను."),
    "here_tour": _t("We're already in {title}. Starting the guided walk.", "हम {title} में ही हैं। सैर शुरू करते हैं।", "Hum {title} mein hi hain. Guided walk shuru karte hain.",
                    "ನಾವು ಈಗಾಗಲೇ ಇಲ್ಲಿದ್ದೇವೆ: {title}. ಸುತ್ತಾಟ ಶುರು ಮಾಡೋಣ.", "நாம் ஏற்கனவே இங்கேதான் இருக்கிறோம்: {title}. சுற்றுப்பயணத்தைத் தொடங்கலாம்.", "మనం ఇప్పటికే ఇక్కడే ఉన్నాం: {title}. పర్యటన మొదలుపెడదాం."),
    "confirm_topic": _t("Did you mean {title}?", "क्या आपका मतलब {title} है?", "Kya aapka matlab {title} hai?", "ನೀವು ಹೇಳಿದ್ದು {title} ಅಂತಾನಾ?", "நீங்கள் சொன்னது {title} தானா?", "మీరు అన్నది {title} గురించేనా?"),
    "which": _t("Which one: {options}?", "कौन सा: {options}?", "Kaun sa: {options}?", "ಯಾವುದು: {options}?", "எது: {options}?", "ఏది: {options}?"),
    "unavailable": _t("{title} isn't built yet.", "{title} अभी तैयार नहीं है।", "{title} abhi taiyaar nahi hai.", "{title} ಇನ್ನೂ ಸಿದ್ಧವಾಗಿಲ್ಲ.", "{title} இன்னும் தயாராகவில்லை.", "{title} ఇంకా సిద్ధం కాలేదు."),
    "offer": _t("Would you like to explore {title}?", "क्या आप {title} में घूमना चाहेंगे?", "Kya aap {title} explore karna chahenge?", "{title} ನೋಡಲು ಹೋಗೋಣವೇ?", "{title} பார்க்கப் போகலாமா?", "{title} చూడటానికి వెళ్దామా?"),
    "lang": _t("Okay, I'll answer in English.", "ठीक है, अब मैं हिंदी में जवाब दूँगा।", "Theek hai, ab main Hinglish mein jawab dunga.", "ಸರಿ, ಇನ್ನು ಮುಂದೆ ಕನ್ನಡದಲ್ಲಿ ಉತ್ತರಿಸುತ್ತೇನೆ.",
               "சரி, இனி தமிழில் பதில் சொல்கிறேன்.", "సరే, ఇకపై తెలుగులో సమాధానం చెబుతాను."),
    "follow": _t("Follow me to the {label}.", "मेरे पीछे आइए, {label} की ओर।", "Mere peeche aao, {label} ki taraf.", "ನನ್ನ ಜೊತೆ ಬನ್ನಿ: {label}.", "என் பின்னால் வாங்க: {label}.", "నా వెంట రండి: {label}."),
    "taking": _t("Taking you to the {label}.", "आपको {label} ले चलता हूँ।", "Aapko {label} le chalta hoon.", "ನಿಮ್ಮನ್ನು ಅಲ್ಲಿಗೆ ಕರೆದೊಯ್ಯುತ್ತೇನೆ: {label}.", "உங்களை அங்கே அழைத்துச் செல்கிறேன்: {label}.", "మిమ్మల్ని అక్కడికి తీసుకెళ్తాను: {label}."),
    "no_waypoint": _t("I can't find that place here. Try one of: {labels}.", "वह जगह यहाँ नहीं मिली। इनमें से कोई चुनिए: {labels}।", "Woh jagah yahan nahi mili. Inmein se koi chuno: {labels}.",
                      "ಆ ಜಾಗ ಇಲ್ಲಿ ಸಿಗಲಿಲ್ಲ. ಇವುಗಳಲ್ಲಿ ಒಂದನ್ನು ಹೇಳಿ: {labels}.", "அந்த இடம் இங்கே இல்லை. இவற்றில் ஒன்றைச் சொல்லுங்கள்: {labels}.", "ఆ చోటు ఇక్కడ కనిపించలేదు. వీటిలో ఒకటి చెప్పండి: {labels}."),
    "paused": _t("Tour paused. Say \"continue\" when you're ready.", "सैर रुकी है। तैयार हों तो \"आगे चलो\" बोलिए।", "Tour ruka hai. Ready ho to \"aage chalo\" bolo.", "ಸುತ್ತಾಟ ನಿಂತಿದೆ. ಸಿದ್ಧವಾದಾಗ \"ಮುಂದುವರಿಸಿ\" ಎನ್ನಿ.",
                 "பயணம் நிறுத்தி வைக்கப்பட்டது. தயாரானதும் \"தொடரவும்\" என்று சொல்லுங்கள்.", "పర్యటన ఆగింది. సిద్ధమైనప్పుడు \"కొనసాగించు\" అనండి."),
    "free": _t("Explore on your own. Ask me anything, or say \"continue the tour\".", "खुद घूमिए। कुछ भी पूछिए, या \"आगे चलो\" बोलिए।", "Khud ghoomo. Kuch bhi poochho, ya \"aage chalo\" bolo.",
               "ನೀವೇ ಸುತ್ತಾಡಿ ನೋಡಿ. ಏನು ಬೇಕಾದರೂ ಕೇಳಿ, ಅಥವಾ \"ಮುಂದುವರಿಸಿ\" ಎನ್ನಿ.", "நீங்களே சுற்றிப் பாருங்கள். எதுவும் கேட்கலாம், அல்லது \"தொடரவும்\" என்று சொல்லுங்கள்.", "మీరే తిరిగి చూడండి. ఏదైనా అడగండి, లేదా \"కొనసాగించు\" అనండి."),
    "no_tour": _t("There's no guided tour here yet. Ask me about anything you see.", "यहाँ अभी कोई गाइडेड सैर नहीं है। जो दिखे उसके बारे में पूछिए।", "Yahan abhi koi guided tour nahi hai. Jo dikhe uske baare mein poochho.",
                  "ಇಲ್ಲಿ ಸದ್ಯಕ್ಕೆ ಮಾರ್ಗದರ್ಶಿ ಸುತ್ತಾಟ ಇಲ್ಲ. ಕಾಣುವುದರ ಬಗ್ಗೆ ಕೇಳಿ.", "இங்கே இன்னும் வழிகாட்டிப் பயணம் இல்லை. நீங்கள் பார்ப்பதைப் பற்றிக் கேளுங்கள்.", "ఇక్కడ ఇంకా గైడెడ్ టూర్ లేదు. కనిపించే దేని గురించైనా అడగండి."),
    "tour_not_running": _t("No tour is running. Say \"start the tour\" if you'd like one.", "अभी कोई सैर नहीं चल रही। चाहें तो \"टूर शुरू करो\" बोलिए।", "Abhi koi tour nahi chal raha. Chaho to \"tour shuru karo\" bolo.",
                           "ಈಗ ಯಾವ ಸುತ್ತಾಟವೂ ನಡೆಯುತ್ತಿಲ್ಲ. ಬೇಕಿದ್ದರೆ \"ಟೂರ್ ಶುರು ಮಾಡಿ\" ಎನ್ನಿ.", "இப்போது பயணம் எதுவும் நடக்கவில்லை. வேண்டுமென்றால் \"டூரைத் தொடங்கு\" என்று சொல்லுங்கள்.", "ఇప్పుడు పర్యటన ఏదీ జరగడం లేదు. కావాలంటే \"టూర్ మొదలుపెట్టు\" అనండి."),
    "control_confirm": _t("{label}? This clears what you have done so far. Say yes to continue.", "{label}? इससे अब तक का काम मिट जाएगा। आगे बढ़ने के लिए हाँ बोलिए।", "{label}? Isse ab tak ka kaam mit jayega. Aage badhne ke liye haan bolo.",
                          "{label}? ಇದುವರೆಗೆ ಮಾಡಿದ್ದು ಅಳಿಸಿಹೋಗುತ್ತದೆ. ಮುಂದುವರಿಯಲು ಹೌದು ಎನ್ನಿ.", "{label}? இதுவரை செய்தது அழிந்துவிடும். தொடர ஆம் என்று சொல்லுங்கள்.", "{label}? ఇప్పటివరకు చేసినది పోతుంది. కొనసాగడానికి అవును అనండి."),
    "confirm_action": _t("Did you want this: {what}? Say yes or no.", "क्या आप यह चाहते हैं: {what}? हाँ या नहीं बोलिए।", "Kya aap yeh chahte hain: {what}? Haan ya nahi bolo.", "ನಿಮಗೆ ಬೇಕಿರುವುದು ಇದೇನಾ: {what}? ಹೌದು ಅಥವಾ ಬೇಡ ಎನ್ನಿ.",
                         "இதைத்தான் கேட்டீர்களா: {what}? ஆம் அல்லது வேண்டாம் என்று சொல்லுங்கள்.", "మీకు కావలసింది ఇదేనా: {what}? అవును లేదా వద్దు అనండి."),
    "no_control": _t("I can't do that here.", "यह यहाँ नहीं हो सकता।", "Yeh yahan nahi ho sakta.", "ಅದನ್ನು ಇಲ್ಲಿ ಮಾಡಲು ಆಗುವುದಿಲ್ಲ.", "அதை இங்கே செய்ய முடியாது.", "అది ఇక్కడ చేయలేను."),
    "other_world": _t("I can't do that here. It belongs to {title}.", "यह यहाँ नहीं हो सकता। यह {title} में होता है।", "Yeh yahan nahi ho sakta. Yeh {title} mein hota hai.", "ಅದನ್ನು ಇಲ್ಲಿ ಮಾಡಲು ಆಗುವುದಿಲ್ಲ. ಅದು ಇರುವುದು: {title}.",
                      "அதை இங்கே செய்ய முடியாது. அது இருக்கும் இடம்: {title}.", "అది ఇక్కడ చేయలేను. అది ఉండేది: {title}."),
    "not_done": _t("Okay, I won't do that.", "ठीक है, मैं यह नहीं करूँगा।", "Theek hai, main yeh nahi karunga.", "ಸರಿ, ಅದನ್ನು ಮಾಡುವುದಿಲ್ಲ.", "சரி, அதைச் செய்ய மாட்டேன்.", "సరే, అది చేయను."),
    "cancelled": _t("Okay, cancelled.", "ठीक है, रद्द कर दिया।", "Theek hai, cancel kar diya.", "ಸರಿ, ರದ್ದು ಮಾಡಿದೆ.", "சரி, ரத்து செய்துவிட்டேன்.", "సరే, రద్దు చేశాను."),
    "hint": _t("Here's your next step: {objective}", "अगला कदम: {objective}", "Agla step: {objective}", "ಮುಂದಿನ ಹೆಜ್ಜೆ: {objective}", "அடுத்த படி: {objective}", "తర్వాతి అడుగు: {objective}"),
    "hint_none": _t("Look around and walk up to something interesting, then press E or tap it to inspect it.", "आसपास देखिए, किसी चीज़ के पास जाइए और उसे देखने के लिए E दबाइए या टैप कीजिए।",
                    "Aas-paas dekho, kisi cheez ke paas jao aur use dekhne ke liye E dabao ya tap karo.", "ಸುತ್ತ ನೋಡಿ, ಯಾವುದಾದರೂ ವಸ್ತುವಿನ ಹತ್ತಿರ ಹೋಗಿ, E ಒತ್ತಿ ಅಥವಾ ಅದನ್ನು ಮುಟ್ಟಿ ನೋಡಿ.",
                    "சுற்றிப் பாருங்கள், ஒரு பொருளின் அருகே சென்று E அழுத்துங்கள் அல்லது அதைத் தொடுங்கள்.", "చుట్టూ చూడండి, ఏదైనా వస్తువు దగ్గరకు వెళ్లి E నొక్కండి లేదా దాన్ని తాకండి."),
    "inspect_none": _t("Walk up to an object and press E (or tap it) to inspect it, then ask me about it.", "किसी चीज़ के पास जाकर E दबाइए (या टैप कीजिए), फिर मुझसे पूछिए।", "Kisi cheez ke paas jaakar E dabao (ya tap karo), phir mujhse poochho.",
                       "ಒಂದು ವಸ್ತುವಿನ ಹತ್ತಿರ ಹೋಗಿ E ಒತ್ತಿ (ಅಥವಾ ಮುಟ್ಟಿ), ನಂತರ ನನ್ನನ್ನು ಕೇಳಿ.", "ஒரு பொருளின் அருகே சென்று E அழுத்துங்கள் (அல்லது தொடுங்கள்), பிறகு என்னிடம் கேளுங்கள்.", "ఒక వస్తువు దగ్గరకు వెళ్లి E నొక్కండి (లేదా తాకండి), తర్వాత నన్ను అడగండి."),
    "decline": _t("No problem. Ask me anything, or keep exploring.", "कोई बात नहीं। कुछ भी पूछिए, या घूमते रहिए।", "Koi baat nahi. Kuch bhi poochho, ya ghoomte raho.", "ಪರವಾಗಿಲ್ಲ. ಏನು ಬೇಕಾದರೂ ಕೇಳಿ, ಅಥವಾ ಸುತ್ತಾಡುತ್ತಿರಿ.",
                  "பரவாயில்லை. எதுவும் கேளுங்கள், அல்லது சுற்றிப் பாருங்கள்.", "పర్వాలేదు. ఏదైనా అడగండి, లేదా చూస్తూ ఉండండి."),
    "yes_nothing": _t("Okay.", "ठीक है।", "Theek hai.", "ಸರಿ.", "சரி.", "సరే."),
    "repeat_please": _t("Sorry, I didn't hear that clearly. Please say it again.", "माफ़ कीजिए, साफ़ सुनाई नहीं दिया। एक बार फिर बोलिए।", "Sorry, saaf sunai nahi diya. Ek baar phir bolo.", "ಕ್ಷಮಿಸಿ, ಸರಿಯಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ.",
                        "மன்னிக்கவும், தெளிவாகக் கேட்கவில்லை. மீண்டும் ஒருமுறை சொல்லுங்கள்.", "క్షమించండి, సరిగా వినిపించలేదు. దయచేసి మళ్లీ చెప్పండి."),
    "unclear": _t("Sorry, I didn't catch that. You can ask a question, or say \"I want to learn about Mohenjo-daro\".", "माफ़ कीजिए, समझ नहीं आया। कोई सवाल पूछिए, या बोलिए \"मुझे मोहनजोदड़ो के बारे में सीखना है\"।",
                  "Sorry, samajh nahi aaya. Koi sawaal poochho, ya bolo \"mujhe Mohenjo-daro ke baare mein seekhna hai\".", "ಕ್ಷಮಿಸಿ, ಅರ್ಥವಾಗಲಿಲ್ಲ. ಪ್ರಶ್ನೆ ಕೇಳಿ, ಅಥವಾ \"ನನಗೆ ಮೊಹೆಂಜೊದಾರೊ ಬಗ್ಗೆ ಕಲಿಯಬೇಕು\" ಎನ್ನಿ.",
                  "மன்னிக்கவும், புரியவில்லை. கேள்வி கேளுங்கள், அல்லது \"எனக்கு மொஹெஞ்சதாரோ பற்றிக் கற்றுக்கொள்ள வேண்டும்\" என்று சொல்லுங்கள்.", "క్షమించండి, అర్థం కాలేదు. ప్రశ్న అడగండి, లేదా \"నాకు మొహెంజోదారో గురించి నేర్చుకోవాలి\" అనండి."),
    "offline_qa": _t("I don't have a checked answer to that in my lessons, and the AI answer service isn't switched on here, so I won't guess.",
                     "इसका जाँचा हुआ जवाब मेरे पाठों में नहीं है, और यहाँ AI सेवा चालू नहीं है, इसलिए मैं अंदाज़ा नहीं लगाऊँगा।", "Iska check kiya hua jawab mere lessons mein nahi hai, aur yahan AI service chalu nahi hai, isliye main andaza nahi lagaunga.",
                     "ಇದಕ್ಕೆ ಪರಿಶೀಲಿಸಿದ ಉತ್ತರ ನನ್ನ ಪಾಠಗಳಲ್ಲಿ ಇಲ್ಲ, AI ಸೇವೆಯೂ ಇಲ್ಲಿ ಚಾಲೂ ಇಲ್ಲ. ಹಾಗಾಗಿ ಊಹಿಸಿ ಹೇಳುವುದಿಲ್ಲ.", "இதற்குச் சரிபார்க்கப்பட்ட பதில் என் பாடங்களில் இல்லை, AI சேவையும் இங்கே இயங்கவில்லை. அதனால் ஊகிக்க மாட்டேன்.",
                     "దీనికి సరిచూసిన సమాధానం నా పాఠాల్లో లేదు, AI సేవ కూడా ఇక్కడ ఆన్‌లో లేదు. అందుకే ఊహించి చెప్పను."),
    "hello": _t("Hi! I'm Chirag. Ask me a question, or tell me what you'd like to explore, like \"take me inside the Great Pyramid\".", "नमस्ते! मैं चिराग हूँ। कोई सवाल पूछिए, या बताइए कि आप क्या देखना चाहते हैं।",
                "Hi! Main Chirag hoon. Koi sawaal poochho, ya batao kya explore karna hai.", "ನಮಸ್ಕಾರ! ನಾನು ಚಿರಾಗ್. ಪ್ರಶ್ನೆ ಕೇಳಿ, ಅಥವಾ ಏನು ನೋಡಬೇಕು ಎಂದು ಹೇಳಿ.", "வணக்கம்! நான் சிராக். கேள்வி கேளுங்கள், அல்லது எதைப் பார்க்க வேண்டும் என்று சொல்லுங்கள்.",
                "నమస్కారం! నేను చిరాగ్. ప్రశ్న అడగండి, లేదా ఏం చూడాలనుకుంటున్నారో చెప్పండి."),
    "find_out": _t("I don't have a checked explanation of that offline, but you can find out for yourself. {summary}", "इसकी जाँची हुई व्याख्या अभी मेरे पास नहीं है, पर आप खुद पता लगा सकते हैं। {summary}",
                   "Iski check ki hui explanation abhi mere paas nahi hai, par aap khud pata laga sakte hain. {summary}", "ಇದಕ್ಕೆ ಪರಿಶೀಲಿಸಿದ ವಿವರಣೆ ಸದ್ಯ ನನ್ನ ಬಳಿ ಇಲ್ಲ, ಆದರೆ ನೀವೇ ಕಂಡುಹಿಡಿಯಬಹುದು. {summary}",
                   "இதற்குச் சரிபார்க்கப்பட்ட விளக்கம் இப்போது என்னிடம் இல்லை, ஆனால் நீங்களே கண்டுபிடிக்கலாம். {summary}", "దీనికి సరిచూసిన వివరణ ప్రస్తుతం నా దగ్గర లేదు, కానీ మీరే కనుక్కోవచ్చు. {summary}"),
    "lesson_lead": _t("From my lessons: ", "मेरे पाठ के अनुसार (पूरा पाठ अभी अंग्रेज़ी में है): ", "Mere lesson ke hisaab se (detail abhi English mein hai): ", "ನನ್ನ ಪಾಠದ ಪ್ರಕಾರ (ವಿವರವಾದ ಪಾಠ ಸದ್ಯ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿದೆ): ",
                      "என் பாடத்தின்படி (விரிவான பாடம் இப்போது ஆங்கிலத்தில்தான் உள்ளது): ", "నా పాఠం ప్రకారం (వివరమైన పాఠం ప్రస్తుతం ఇంగ్లీషులోనే ఉంది): "),
    "unsafe": _t("Let's keep to learning. Ask me about science, history or geography.", "चलिए पढ़ाई की बात करते हैं। विज्ञान, इतिहास या भूगोल के बारे में पूछिए।", "Chalo padhai ki baat karte hain. Science, history ya geography ke baare mein poochho.",
                 "ಕಲಿಕೆಯ ಬಗ್ಗೆ ಮಾತನಾಡೋಣ. ವಿಜ್ಞಾನ, ಇತಿಹಾಸ ಅಥವಾ ಭೂಗೋಳದ ಬಗ್ಗೆ ಕೇಳಿ.", "கற்றலைப் பற்றிப் பேசலாம். அறிவியல், வரலாறு அல்லது புவியியல் பற்றிக் கேளுங்கள்.", "చదువు గురించి మాట్లాడుకుందాం. సైన్స్, చరిత్ర లేదా భూగోళం గురించి అడగండి."),
    # ------------------------------------------------------------- one missing detail
    "missing_from": _t("Which terminal should the wire start from? Say a part and its end, like \"battery positive\" or \"left end of the switch\".", "तार कहाँ से शुरू हो? हिस्सा और उसका सिरा बताइए, जैसे \"बैटरी का प्लस\" या \"स्विच का बायाँ सिरा\"।",
                       "Wire kahan se shuru ho? Part aur uska sira batao, jaise \"battery ka plus\" ya \"switch ka left\".", "ತಂತಿ ಎಲ್ಲಿಂದ ಶುರುವಾಗಬೇಕು? ಭಾಗ ಮತ್ತು ತುದಿ ಹೇಳಿ, ಉದಾಹರಣೆಗೆ \"ಬ್ಯಾಟರಿಯ ಪ್ಲಸ್\" ಅಥವಾ \"ಸ್ವಿಚ್‌ನ ಎಡ ತುದಿ\".",
                       "கம்பி எங்கிருந்து தொடங்க வேண்டும்? பாகத்தையும் முனையையும் சொல்லுங்கள், உதாரணமாக \"பேட்டரியின் பிளஸ்\" அல்லது \"சுவிட்சின் இடது முனை\".", "తీగ ఎక్కడ మొదలవ్వాలి? భాగం, దాని కొన చెప్పండి, ఉదాహరణకు \"బ్యాటరీ ప్లస్\" లేదా \"స్విచ్ ఎడమ కొన\"."),
    "missing_to": _t("And where should the other end go?", "और दूसरा सिरा कहाँ जोड़ना है?", "Aur doosra sira kahan jodna hai?", "ಇನ್ನೊಂದು ತುದಿ ಎಲ್ಲಿಗೆ ಸೇರಬೇಕು?", "மறு முனையை எங்கே இணைக்க வேண்டும்?", "రెండో కొన ఎక్కడ కలపాలి?"),
    "which_end": _t("Which end of the {part}: {a} or {b}?", "{part} का कौन सा सिरा: {a} या {b}?", "{part} ka kaun sa sira: {a} ya {b}?", "{part}: ಯಾವ ತುದಿ, {a} ಅಥವಾ {b}?", "{part}: எந்த முனை, {a} அல்லது {b}?", "{part}: ఏ కొన, {a} లేదా {b}?"),
    "same_terminal": _t("A wire needs two different terminals. Where should the other end go?", "तार को दो अलग सिरे चाहिए। दूसरा सिरा कहाँ जोड़ना है?", "Wire ko do alag sire chahiye. Doosra sira kahan jodna hai?",
                        "ತಂತಿಗೆ ಎರಡು ಬೇರೆ ತುದಿಗಳು ಬೇಕು. ಇನ್ನೊಂದು ತುದಿ ಎಲ್ಲಿಗೆ?", "கம்பிக்கு இரண்டு வெவ்வேறு முனைகள் தேவை. மறு முனை எங்கே?", "తీగకు రెండు వేర్వేరు కొనలు కావాలి. రెండో కొన ఎక్కడ?"),
    "unknown_terminal": _t("I don't know that terminal. The parts here are the battery, the switch and the bulb.", "यह सिरा मुझे नहीं मिला। यहाँ बैटरी, स्विच और बल्ब हैं।", "Yeh terminal mujhe nahi mila. Yahan battery, switch aur bulb hain.",
                           "ಆ ತುದಿ ನನಗೆ ಸಿಗಲಿಲ್ಲ. ಇಲ್ಲಿರುವುದು ಬ್ಯಾಟರಿ, ಸ್ವಿಚ್ ಮತ್ತು ಬಲ್ಬ್.", "அந்த முனை எனக்குத் தெரியவில்லை. இங்கே பேட்டரி, சுவிட்ச், பல்ப் உள்ளன.", "ఆ కొన నాకు దొరకలేదు. ఇక్కడ బ్యాటరీ, స్విచ్, బల్బు ఉన్నాయి."),
    "missing_number": _t("What value should I set for {label}? Choose from {low} to {high} {unit}.", "{label} कितना रखूँ? {low} से {high} {unit} के बीच बताइए।", "{label} kitna rakhun? {low} se {high} {unit} ke beech batao.", "{label} ಎಷ್ಟಿರಬೇಕು? {low} ರಿಂದ {high} {unit} ಒಳಗೆ ಹೇಳಿ.",
                         "{label} எவ்வளவு வேண்டும்? {low} முதல் {high} {unit} வரை சொல்லுங்கள்.", "{label} ఎంత ఉండాలి? {low} నుంచి {high} {unit} మధ్య చెప్పండి."),
    "out_of_range": _t("I can't set {label} to {value}. It goes from {low} to {high} {unit}. Which value would you like?", "{label} को {value} नहीं कर सकता। यह {low} से {high} {unit} तक होता है। कितना रखूँ?",
                       "{label} ko {value} nahi kar sakta. Yeh {low} se {high} {unit} tak hota hai. Kitna rakhun?", "{label} {value} ಮಾಡಲು ಆಗುವುದಿಲ್ಲ. ಅದು {low} ರಿಂದ {high} {unit} ವರೆಗೆ ಮಾತ್ರ. ಎಷ್ಟಿರಲಿ?",
                       "{label} {value} ஆக வைக்க முடியாது. {low} முதல் {high} {unit} வரை மட்டுமே. எவ்வளவு வேண்டும்?", "{label} {value}కి మార్చలేను. ఇది {low} నుంచి {high} {unit} వరకే. ఎంత ఉండాలి?"),
    "missing_choice": _t("{label}: which one, {choices}?", "{label}: कौन सा, {choices}?", "{label}: kaun sa, {choices}?", "{label}: ಯಾವುದು, {choices}?", "{label}: எது, {choices}?", "{label}: ఏది, {choices}?"),
    # ------------------------------------------------------------- quiz
    "quiz_start": _t("Let's try a short quiz on {title}.", "चलिए, {title} पर एक छोटी क्विज़ करते हैं।", "Chalo, {title} par ek chhota quiz karte hain.", "ಬನ್ನಿ, ಒಂದು ಚಿಕ್ಕ ರಸಪ್ರಶ್ನೆ ಮಾಡೋಣ: {title}.", "வாங்க, ஒரு சின்ன வினாடி வினா: {title}.", "రండి, ఒక చిన్న క్విజ్ చేద్దాం: {title}."),
    "quiz_topic": _t("What should the quiz be about?", "क्विज़ किस विषय पर हो?", "Quiz kis topic par ho?", "ರಸಪ್ರಶ್ನೆ ಯಾವ ವಿಷಯದ ಬಗ್ಗೆ ಬೇಕು?", "வினாடி வினா எதைப் பற்றி வேண்டும்?", "క్విజ్ దేని గురించి కావాలి?"),
    "quiz_which": _t("Which option do you choose? Say a letter: {letters}.", "आप कौन सा विकल्प चुनते हैं? अक्षर बोलिए: {letters}।", "Aap kaun sa option chunte hain? Letter bolo: {letters}.", "ಯಾವ ಆಯ್ಕೆ? ಅಕ್ಷರ ಹೇಳಿ: {letters}.", "எந்த விருப்பம்? எழுத்தைச் சொல்லுங்கள்: {letters}.", "ఏ ఎంపిక? అక్షరం చెప్పండి: {letters}."),
    "quiz_confirm": _t("Is {letter} your answer? Say yes or no.", "क्या {letter} आपका जवाब है? हाँ या नहीं बोलिए।", "Kya {letter} aapka jawab hai? Haan ya nahi bolo.", "{letter} ನಿಮ್ಮ ಉತ್ತರವೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎನ್ನಿ.", "{letter} உங்கள் பதிலா? ஆம் அல்லது இல்லை என்று சொல்லுங்கள்.", "{letter} మీ సమాధానమా? అవును లేదా కాదు అనండి."),
    "quiz_none": _t("There's no quiz open. Say \"quiz me\" to start one.", "अभी कोई क्विज़ नहीं चल रही। शुरू करने के लिए \"क्विज़ शुरू करो\" बोलिए।", "Abhi koi quiz nahi chal raha. Shuru karne ke liye \"quiz shuru karo\" bolo.", "ಈಗ ಯಾವ ರಸಪ್ರಶ್ನೆಯೂ ನಡೆಯುತ್ತಿಲ್ಲ. ಶುರು ಮಾಡಲು \"ಕ್ವಿಜ್ ಶುರು ಮಾಡಿ\" ಎನ್ನಿ.",
                    "இப்போது வினாடி வினா எதுவும் இல்லை. தொடங்க \"க்விஸ் தொடங்கு\" என்று சொல்லுங்கள்.", "ఇప్పుడు క్విజ్ ఏదీ లేదు. మొదలుపెట్టడానికి \"క్విజ్ మొదలుపెట్టు\" అనండి."),
}

#: Words used inside the questions above.
PART = {"battery": _t("battery", "बैटरी", "battery", "ಬ್ಯಾಟರಿ", "பேட்டரி", "బ్యాటరీ"), "bulb": _t("bulb", "बल्ब", "bulb", "ಬಲ್ಬ್", "பல்ப்", "బల్బు"),
        "switch": _t("switch", "स्विच", "switch", "ಸ್ವಿಚ್", "சுவிட்ச்", "స్విచ్")}
SIDE = {"pos": _t("positive", "प्लस", "plus", "ಪ್ಲಸ್", "பிளஸ்", "ప్లస్"), "neg": _t("negative", "माइनस", "minus", "ಮೈನಸ್", "மைனஸ்", "మైనస్"),
        "a": _t("left", "बायाँ", "left", "ಎಡ", "இடது", "ఎడమ"), "b": _t("right", "दायाँ", "right", "ಬಲ", "வலது", "కుడి")}
_OR = {"en": " or ", "hi": " या ", "hinglish": " ya ", "kn": " ಅಥವಾ ", "ta": " அல்லது ", "te": " లేదా "}
CONTROL_LABELS = {"lab.reset": _t("Reset the experiment", "प्रयोग फिर से शुरू करूँ", "Experiment reset karun", "ಪ್ರಯೋಗವನ್ನು ಮೊದಲಿಂದ ಶುರು ಮಾಡಲೇ", "சோதனையை மீண்டும் தொடங்கட்டுமா", "ప్రయోగాన్ని మళ్లీ మొదలుపెట్టనా")}


def say(key: str, lang: str, **kw: str) -> str:
    table = T[key]
    return table.get(lang, table["en"]).format(**kw)


def join_or(items: list[str], lang: str) -> str:
    return ", ".join(items[:-1]) + _OR[lang] + items[-1] if len(items) > 1 else "".join(items)


def reply_language(preferred: str) -> str:
    """The learner's explicit choice decides. Nothing detected in a transcript changes it."""
    return preferred if preferred in T["open"] else "en"


_BULB_ON = re.compile(r"bulb (glows|is glowing|is lit|lights up|is on|jal raha|jal gaya|jal gya)|बल्ब (जल रहा|जल गया|जलता है)|ಬಲ್ಬ್ (ಉರಿಯುತ್ತಿದೆ|ಹೊತ್ತಿದೆ|ಬೆಳಗುತ್ತಿದೆ)|பல்ப் (எரிகிறது|ஒளிர்கிறது)|బల్బు? (వెలుగుతోంది|వెలుగుతుంది|వెలిగింది)")


def claims_bulb_on(text: str) -> bool:
    """A model may never say the bulb glows while the circuit engine says it is off, in any language."""
    return _BULB_ON.search(text.lower()) is not None


# ------------------------------------------------------------------------------------------- glossary for finding lesson facts
GLOSSARY: tuple[tuple[re.Pattern, str], ...] = tuple((words(p), en) for p, en in (
    ("प्रकाश संश्लेषण|ದ್ಯುತಿಸಂಶ್ಲೇಷಣೆ|ஒளிச்சேர்க்கை|కిరణజన్య సంయోగక్రియ|photosynthesis", "photosynthesis chloroplast"),
    ("हरित लवक|क्लोरोप्लास्ट|ಕ್ಲೋರೋಪ್ಲಾಸ್ಟ್|ಹರಿದ್ರೇಣು|பசுங்கணிகம்|குளோரோபிளாஸ்ட்|క్లోరోప్లాస్ట్|హరితరేణువు", "chloroplast"),
    ("डेल्टा|ಮುಖಜ|ಡೆಲ್ಟಾ|டெல்டா|కழిముఖ|டெல்டா|డెల్టా", "delta"), ("नाली|नालियां|nali|naali|ಚರಂಡಿ|வடிகால்|కాలువ|మురుగు", "drain covered"),
    ("महान स्नानागार|विशाल स्नानागार|ಮಹಾ ಸ್ನಾನಗೃಹ|பெரும் குளியல்|గొప్ప స్నాన", "great bath"), ("अशोक|ಅಶೋಕ|அசோக|అశోక", "ashoka"),
    ("तोरण|ತೋರಣ|தோரண|తోరణ", "gateways"), ("जलाशय|ಜಲಾಶಯ|நீர்த்தேக்க|జలాశయ", "reservoirs"), ("बाढ़|baadh|ಪ್ರವಾಹ|வெள்ள|వరద", "flood"),
    ("वर्षा छाया|ಮಳೆ ನೆರಳು|மழை மறைவு|వర్షచ్ఛాయ", "rain shadow"), ("लोलक|ಲೋಲಕ|ஊசல்|లోలకం", "pendulum"),
    ("स्फिंक्स|ಸ್ಫಿಂಕ್ಸ್|ஸ்பிங்க்ஸ்|స్ఫింక్స్", "sphinx"), ("मुहर|मुहरें|ಮುದ್ರೆ|முத்திரை|ముద్ర", "seals"), ("लिपि|ಲಿಪಿ|எழுத்து முறை|లిపి", "script"),
))


def english_terms(text: str) -> str:
    """English search words for native-script terms, so reviewed facts can be found. Never shown to the learner."""
    t = normalise(text)
    return " ".join(en for pat, en in GLOSSARY if pat.search(t))
